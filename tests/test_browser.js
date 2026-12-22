/* Real Chromium integration test, no deployment or external navigation. */
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path'),http=require('http');
const root=path.resolve(process.env.TEST_PUBLIC||'public'), d=JSON.parse(fs.readFileSync('data/league.json','utf8'));
const team='משרד החוץ',pending=d.games.filter(g=>g.status==='pending'&&[g.home,g.away].includes(team)).length;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.ics':'text/calendar; charset=utf-8'};
const server=http.createServer((req,res)=>{
  const rel=new URL(req.url,'http://localhost').pathname.replace(/^\/+/,''),f=path.resolve(root,rel||'index.html');
  if(!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
  try{const bytes=fs.readFileSync(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(bytes)}catch{res.writeHead(404);res.end('Not found')}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [1440,390,360]){
   const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
   const pg=await context.newPage(),errors=[];pg.on('pageerror',e=>errors.push(e.message));
   await pg.goto(url);await pg.waitForSelector('main h1');
   assert((await pg.locator('main h1').innerText()).includes(team));
   const fits=()=>pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
   assert(await fits(),'home overflow '+width);
   const brand=pg.locator('.brand-logo');await brand.waitFor();
   await pg.waitForFunction(()=>document.querySelector('.brand-logo')?.naturalWidth===192);
   assert.equal(await brand.getAttribute('src'),'./icon-d1-192.png');
   assert.equal(Math.round((await brand.boundingBox()).width),width<=760?96:108);
   assert.equal(await pg.locator('html').getAttribute('data-header-mode'),'full');
   const fullHeight=await pg.locator('#siteHeader').evaluate(e=>e.offsetHeight);
   const spacerHeight=await pg.locator('.header-spacer').evaluate(e=>e.offsetHeight);
   assert.equal(fullHeight,spacerHeight);
   // Ensure a scrollable document at every test viewport without changing the page layout.
   await pg.evaluate(()=>{document.body.style.minHeight='1600px';window.scrollTo(0,250)});
   await pg.waitForFunction(()=>document.documentElement.dataset.headerMode==='compact');
   await pg.waitForFunction(()=>document.querySelector('#siteHeader').offsetHeight<=115);
   assert.equal(Math.round((await brand.boundingBox()).width),40);
   assert.equal(await pg.locator('.header-spacer').evaluate(e=>e.offsetHeight),spacerHeight);
   assert(Math.abs(await pg.evaluate(()=>window.scrollY)-250)<=2,'header shrink shifted scroll position');
   assert(await fits(),'compact header overflow '+width);
   assert(await pg.locator('#favorite').isVisible());assert(await pg.locator('.header .gear').isVisible());
   assert.equal(await pg.locator('#siteHeader').evaluate(e=>Math.round(e.getBoundingClientRect().top)),0);
   if(process.env.SCREENSHOTS)await pg.screenshot({path:path.join(process.env.SCREENSHOTS,'compact-'+width+'.png')});
   await pg.evaluate(()=>window.scrollTo(0,65));await pg.waitForTimeout(100);
   assert.equal(await pg.locator('html').getAttribute('data-header-mode'),'compact');
   await pg.evaluate(()=>window.scrollTo(0,0));await pg.waitForFunction(()=>document.documentElement.dataset.headerMode==='full');
   await pg.waitForFunction(h=>document.querySelector('#siteHeader').offsetHeight===h,fullHeight);
   assert.equal(Math.round((await brand.boundingBox()).width),width<=760?96:108);
   await pg.evaluate(()=>document.body.style.minHeight='');
   if(process.env.SCREENSHOTS){fs.mkdirSync(process.env.SCREENSHOTS,{recursive:true});await pg.screenshot({path:path.join(process.env.SCREENSHOTS,'home-'+width+'.png')})}
   if(pending){
    await pg.locator('.hero [data-calendar]').click();await pg.waitForSelector('dialog[open]');
    await pg.locator('input[value=future]').check();assert((await pg.locator('#downloadIcs').innerText()).includes(String(pending)));
    if(process.env.SCREENSHOTS)await pg.screenshot({path:path.join(process.env.SCREENSHOTS,'cal-'+width+'.png')});
    let [download]=await Promise.all([pg.waitForEvent('download'),pg.locator('#downloadIcs').click()]);let bytes=fs.readFileSync(await download.path(),'utf8');
    assert.equal((bytes.match(/BEGIN:VEVENT/g)||[]).length,pending);assert(bytes.includes('TRIGGER:-PT90M'));
    await pg.locator('[data-cal-mode=subscribe]').click();assert((await pg.locator('#feedURL').inputValue()).includes('calendar/mfa.ics'));
    await pg.locator('#closeModal').click();await pg.locator('.hero [data-nav]').click();assert(await pg.locator('.map-link').count()===3);
    await pg.locator('#navSelect').selectOption('google');assert((await pg.locator('.map-link').first().innerText()).includes('Google Maps'));
    await pg.locator('#closeModal').click();
    await pg.locator('.hero [data-match]').click();await pg.waitForFunction(()=>location.hash.includes('match=')&&document.querySelector('main h1')?.textContent.includes('הכנה למשחק'));
    assert((await pg.locator('main h1').innerText()).includes('הכנה למשחק'));
    const common=pg.locator('#common-results');
    assert(await common.count()===1);
    assert(await pg.locator('#common-order').count()===1);
    await pg.locator('#common-order').selectOption('rank');
    assert(await fits(),'common table overflow '+width);
    // Restore actual HTML after exercising only synthetic repeat encounters.
    const previousHTML=await common.innerHTML();
    const synthetic=await pg.evaluate(()=>{
      const a=A,b=B,o=teamNames.find(n=>![a,b].includes(n));
      const mock=(id,home,away,round,home_score,away_score,status='played')=>({id,home,away,round,home_score,away_score,status,datetime:'2027-01-0'+round+'T20:30:00+02:00'});
      return commonResults(a,b,'recent',[mock('a1',a,o,1,34,43),mock('a2',a,o,2,45,33),mock('a3',a,o,3,0,20,'technical'),mock('b1',b,o,1,30,40),mock('b2',b,o,2,20,0,'technical')]);
    });
    await common.evaluate((e,html)=>e.innerHTML=html,synthetic);
    const toggle=common.locator('[data-common-toggle]');
    assert.equal(await toggle.count(),1);
    assert.equal(await common.locator('tbody.common-main [data-fixture]').count(),2);
    assert.equal(await common.locator('tbody.common-extra').isVisible(),false);
    await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert(await common.locator('tbody.common-extra').isVisible());
    assert.equal(await common.locator('[data-fixture="a2"]').count(),1);
    assert.equal(await common.locator('[data-fixture="b1"]').count(),1);
    assert.equal(await common.locator('tbody.common-extra [data-fixture]').count(),3);
    assert(await common.getByText('הפסד טכני',{exact:false}).isVisible());
    assert(await common.getByText('ניצחון טכני',{exact:false}).isVisible());
    assert(await fits(),'expanded common table overflow '+width);
    if(process.env.SCREENSHOTS)await common.screenshot({path:path.join(process.env.SCREENSHOTS,'common-expanded-'+width+'.png')});
    await toggle.click();assert(!await common.locator('tbody.common-extra').isVisible());
    await common.evaluate((e,html)=>e.innerHTML=html,previousHTML);

   }
   const example=d.games.find(g=>g.round===11&&[g.home,g.away].includes(team)&&g.venue.includes('פסגת'));
   if(example){
    const short=await pg.evaluate(g=>matchURL(g,'משרד החוץ'),example);
    await pg.goto(url+new URL(short).hash);
    await pg.waitForFunction(g=>matchFocus===g.id&&document.querySelector('main h1')?.textContent==='הכנה למשחק',example);
    assert((await pg.locator('main').innerText()).includes('מרכז פיס קהילתי – תיכון טדי קולק'));
    const img=pg.locator('.crest img[alt*="המשפטים"]').first();assert(await img.count());assert((await img.getAttribute('style')).includes('scale(1.2)'));
    if(process.env.SCREENSHOTS)await pg.screenshot({path:path.join(process.env.SCREENSHOTS,'compare-justice-'+width+'.png')});
    const pmo=d.games.find(g=>g.round===11&&[g.home,g.away].includes('מ. רוה"מ א'));
    if(pmo){
      const pmoShort=await pg.evaluate(g=>matchURL(g,g.home),pmo);
      await pg.goto(url+new URL(pmoShort).hash);
      await pg.waitForFunction(g=>matchFocus===g.id&&document.querySelector('.crest img[alt*="רוה"]'),pmo);
      if(process.env.SCREENSHOTS)await pg.screenshot({path:path.join(process.env.SCREENSHOTS,'compare-pmo-'+width+'.png')});
    }
   }
   await pg.locator('[aria-label="העדפות משתמש"]').click();
   assert.equal(await pg.locator('dialog .app-icon img').getAttribute('src'),'./icon-d1-192.png');assert.equal(await pg.locator('#theme').count(),0);await pg.locator('#prefReminder').selectOption('60');if(process.env.SCREENSHOTS)await pg.screenshot({path:path.join(process.env.SCREENSHOTS,'settings-'+width+'.png')});
   await pg.locator('#closeModal').click();
   await pg.locator('[data-page=games]').first().click();await pg.waitForSelector('#filter-team');
   await pg.locator('#filter-team').selectOption(team);await pg.locator('#filter-status').selectOption('pending');
   assert.equal(await pg.locator('.game').count(),pending);
   await pg.locator('[data-page=standings]').first().click();await pg.waitForSelector('table');await pg.locator('[data-mode=pro]').click();
   assert.equal(await pg.locator('tbody tr').count(),d.teams.length);assert(await fits(),'standings overflow '+width);
   await pg.locator('[data-page=team]').first().click();await pg.waitForSelector('#select-team');
   await pg.locator('.header [data-open-settings]').click();await pg.waitForSelector('dialog[open]');
   assert.equal(await pg.locator('#settingsTheme').inputValue(),'dark');await pg.locator('#settingsTheme').selectOption('light');
   assert.equal(await pg.locator('html').getAttribute('data-theme'),'light');
   await pg.locator('#closeModal').click();assert(await fits(),'team overflow '+width);assert(await brand.evaluate(el=>el.naturalWidth===192));
   await pg.locator('[data-page=home]').first().click();await pg.waitForSelector('main h1');
   if(process.env.SCREENSHOTS)await pg.screenshot({path:path.join(process.env.SCREENSHOTS,'light-'+width+'.png')});
   assert(!errors.length,errors.join('\n'));
   const launcher=await context.newPage();
   const launcherResponse=await launcher.goto(url+'n/gilo-w.html?v=2');
   assert(launcherResponse.ok());assert((await launcher.locator('h1').innerText()).includes('גילה'));
   assert((await launcher.locator('#waze-native').getAttribute('href')).startsWith('waze://?q='));
   assert.equal(await launcher.locator('#waze-android').count(),0);
   assert((await launcher.locator('#google-maps').getAttribute('href')).startsWith('https://www.google.com/maps/dir/'));
   assert.equal(await launcher.locator('meta[http-equiv="refresh"]').count(),0);
   assert.equal(await launcher.url(),url+'n/gilo-w.html?v=2');
   assert(await launcher.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'launcher overflow '+width);
   await launcher.close();
   const feed=await pg.request.get(url+'calendar/mfa.ics');assert(feed.ok());assert((await feed.text()).includes('BEGIN:VCALENDAR'));
   const manifest=await (await pg.request.get(url+'manifest.webmanifest')).json();assert.equal(manifest.display,'standalone');
   await pg.evaluate(()=>navigator.serviceWorker.ready);
   await pg.reload();await pg.waitForFunction(()=>navigator.serviceWorker.controller!==null);
   await context.setOffline(true);await pg.reload();await pg.waitForSelector('main h1');assert((await pg.locator('main h1').innerText()).includes(team));await pg.waitForFunction(()=>document.querySelector('.brand-logo')?.naturalWidth===192);await context.setOffline(false);
   await context.close();console.log('PASS real browser '+width+'px, calendar, navigation, responsive screens, manifest, service worker, offline');
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
