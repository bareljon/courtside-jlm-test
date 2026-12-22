const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('public/index.html','utf8');
const data=html.match(/<script id="league-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const presentation=html.match(/<script id="presentation-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const els=new Map(),ls=new Map();
function el(id){if(!els.has(id))els.set(id,{id,innerHTML:'',textContent:id==='league-data'?data:id==='presentation-data'?presentation:'',dataset:{},open:false,classList:{add(){},remove(){}},showModal(){this.open=true},close(){this.open=false},addEventListener(){}});return els.get(id)}
const doc={getElementById:el,documentElement:{dataset:{}},addEventListener(){},title:''};
const ctx={document:doc,window:{addEventListener(){},scrollTo(){},open(){},matchMedia(){return {matches:false}}},navigator:{},location:{hash:'',protocol:'file:'},localStorage:{getItem:k=>ls.get(k)??null,setItem:(k,v)=>ls.set(k,v)},Date,Intl,URL,URLSearchParams,TextEncoder,setTimeout:()=>0,clearTimeout(){},console};
vm.createContext(ctx);vm.runInContext(code,ctx);
const run=s=>vm.runInContext(s,ctx);const main=()=>el('main').innerHTML,modal=()=>el('modal12').innerHTML;
assert(main().includes('משרד החוץ'));assert(main().includes('class="hero-actions"')||main().includes('אין משחק עתידי'));
const d=JSON.parse(data),pending=d.games.filter(g=>[g.home,g.away].includes('משרד החוץ')&&g.status==='pending');
run('openCalendar(favorite,next(favorite))');run("calendarState.scope='future';drawModal()");assert(modal().includes('הורדת '+pending.length+' משחקים ליומן'));
const ics=run('makeICS()');assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,pending.length);assert.equal((ics.match(/BEGIN:VALARM/g)||[]).length,pending.length);assert(ics.split('\r\n').every(l=>Buffer.byteLength(l)<=75));if(pending.length)assert(ics.includes('TRIGGER:-PT90M'));
run("calendarState.mode='subscribe';drawModal()");assert(modal().includes('calendar/mfa.ics'));assert(!modal().includes('https://…'));
run("openModal('settings')");assert(modal().includes('id="settingsTheme"'));run("extraChange({target:{id:'settingsTheme',value:'light'}})");assert.equal(doc.documentElement.dataset.theme,'light');assert.equal(ls.get('court-test-theme'),'light');run("extraChange({target:{id:'settingsTheme',value:'dark'}})");assert(!modal().includes('מקורות הדגמה'));assert(modal().includes('אפליקציית ניווט מועדפת'));run("extraChange({target:{id:'settingsNav',value:'google'}})");assert.equal(ls.get('court-test-nav'),'google');run("extraChange({target:{id:'prefReminder',value:'60'}});openCalendar(favorite,null)");assert.equal(run('calendarState.reminder'),60);
if(pending.length){run("openNav(next(favorite))");assert(modal().includes('Google Maps'));assert(modal().includes('Waze'));assert(modal().includes('Apple Maps'))}
const meetings=d.games.filter(g=>[g.home,g.away].includes('משרד החוץ')&&[g.home,g.away].includes('בנק מרכנתיל'));
for(const g of meetings){ctx.location.hash='#compare?'+new URLSearchParams({a:'משרד החוץ',b:'בנק מרכנתיל',match:g.id});run('readRoute();render()');assert(main().includes('<h1>הכנה למשחק</h1>'));assert(main().includes('<strong>מחזור '+g.round+' ·'))}
for(const pg of ['home','games','standings','team','compare']){ctx.location.hash='#'+pg;run('readRoute();render()');assert(main().length>1000,pg)}
ctx.location.hash='#standings';run("readRoute();standMode='pro';render();theme='light';render()");assert.equal(doc.documentElement.dataset.theme,'light');
console.log('PASS calendar, preferences, navigation, exact fixture IDs, all five screens.');
// Every fixture and both perspectives resolve through the shortened deep links.
for(const g of d.games)for(const n of [g.home,g.away]){
 ctx.fixture=g;ctx.firstTeam=n;
 const u=new URL(run('matchURL(fixture,firstTeam)'));
 assert(u.hash.startsWith('#g/'));assert(!u.hash.includes('%'));assert(u.href.length<125);
 ctx.location.hash=u.hash;run('readRoute();render()');
 assert.equal(run('matchFocus'),g.id);assert.equal(run('A'),n);
}
const ramot=d.games.find(g=>g.venue.includes('רמות')),pisgat=d.games.find(g=>g.venue.includes('פסגת')&&g.round===11&&[g.home,g.away].includes('משרד החוץ'));
ctx.fixture=ramot;for(const app of ['waze','google','apple']){
 ctx.app=app;assert(decodeURIComponent(run('mapURL(fixture,app)')).includes('31.814139,35.194675'));
 assert(run('shortNavURL(fixture,app)').includes('/n/ramot-'));
}
ctx.fixture=pisgat;ctx.firstTeam='משרד החוץ';
const shortURL=run('matchURL(fixture,firstTeam)');
ctx.location.hash=new URL(shortURL).hash;run('readRoute();render()');
assert(main().includes('מרכז פיס קהילתי – תיכון טדי קולק'));
let shareURL;ctx.window.open=(u)=>{shareURL=u};
run("navPref='waze';share12(fixture,firstTeam)");
const shareText=new URL(shareURL).searchParams.get('text');
assert(shareText.includes('📊 הכנה למשחק: '+shortURL+'\n\n🧭 ניווט: https://waze.com/ul?'));assert(shareText.includes('תיכון טדי קולק'));
 const directWaze=new URL(shareText.split('ניווט: ')[1]);
 assert.equal(directWaze.hostname,'waze.com');assert.equal(directWaze.searchParams.get('q'),'שדרות סיירת דוכיפת 4 ירושלים');assert.equal(directWaze.searchParams.get('navigate'),'yes');
 assert(!shareText.includes('/n/pisgat-w.html'));
 const gilo=d.games.find(g=>g.venue.includes('גילה')&&g.status==='pending');
 ctx.fixture=gilo;ctx.firstTeam=gilo.home;run("share12(fixture,firstTeam)");
 assert.equal(new URL(new URL(shareURL).searchParams.get('text').split('ניווט: ')[1]).searchParams.get('q'),'ורדינון 14 ירושלים');
assert.equal((shareText.match(/https:\/\//g)||[]).length,2);
assert(run("crest('מ. המשפטים')").includes('scale(1.2)'));assert(run('crest(\'מ. רוה"מ א\')').includes('scale(2.25)'));
ctx.location.hash='#games';run('readRoute();render()');assert(main().includes('מרכז פיס קהילתי – תיכון טדי קולק'));
console.log('PASS short links for all fixtures, shortened shared message, navigation coordinates, venue display and expanded logos.');


ctx.window.scrollY=180;run('syncHeaderC1()');assert.equal(doc.documentElement.dataset.headerMode,'compact');
ctx.window.scrollY=65;run('syncHeaderC1()');assert.equal(doc.documentElement.dataset.headerMode,'compact');
ctx.window.scrollY=0;run('syncHeaderC1()');assert.equal(doc.documentElement.dataset.headerMode,'full');
console.log('PASS C1 header scroll thresholds and theme preferences.');


// v1.2.1: all calendar scopes contain timed one-hour events and a structured venue + street LOCATION.
const assertCalendar=(text,expected)=>{
 const events=text.replace(/\r\n /g,'').match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g)||[];
 assert.equal(events.length,expected.length);
 const parseStamp=v=>Date.parse(v.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,'$1-$2-$3T$4:$5:$6Z'));
 for(const e of events){
  const value=k=>e.match(new RegExp('(?:^|\r\n)'+k+':([^\r\n]+)'))?.[1];
  const id=decodeURIComponent(value('UID').split('@')[0]),g=expected.find(v=>v.id===id);
  assert(g);assert.equal(parseStamp(value('DTSTART')),Date.parse(g.datetime));
  assert.equal(parseStamp(value('DTEND'))-parseStamp(value('DTSTART')),3600000);
  ctx.fixture=g;
  assert.equal(value('LOCATION'),run('iEsc(calendarLocation(fixture))'));
  assert(value('DESCRIPTION').includes('ניווט'));
 }
};
run('openCalendar("משרד החוץ",null)');
for(const scope of ['future','season']){
 run('calendarState.scope="'+scope+'"');
 assertCalendar(run('makeICS()'),d.games.filter(g=>[g.home,g.away].includes('משרד החוץ')&&(scope==='future'?g.status==='pending':['played','pending'].includes(g.status))));
}
ctx.fixture=pisgat;run('openCalendar("משרד החוץ",fixture)');assertCalendar(run('makeICS()'),[pisgat]);
assert(modal().includes('20:30–21:30')||modal().includes(run('tm(fixture)+"–"+timeF.format(gameEnd(fixture))')));
assert(shareText.includes('📊 הכנה למשחק: ')&&shareText.includes('\n\n🧭 ניווט: '));

// Synthetic repeat encounters are used only in tests, never in public league data.
const a='משרד החוץ', b='ל. לסטטיסטיקה', o='משרד האוצר', o2='גשר אלנבי';
const mock=(id,home,away,round,home_score,away_score,status='played')=>({id,home,away,round,home_score,away_score,status,datetime:'2027-01-'+String(round).padStart(2,'0')+'T20:30:00+02:00'});
ctx.mockGames=[
 mock('x1',o,a,1,35,28),mock('x2',a,o,2,46,32),mock('x3',a,o,6,20,0,'technical'),
 mock('y1',b,o,3,42,29),mock('y2',o,b,4,43,30),
 mock('x4',a,o2,5,0,20,'technical'),mock('y3',b,o2,7,20,0,'technical'),
 mock('future',a,o,8,null,null,'pending')
];ctx.aa=a;ctx.bb=b;ctx.oo=o;
const rows=JSON.parse(run('JSON.stringify(commonRows(aa,bb,"recent",mockGames))'));
assert.equal(rows[0].opp,o);assert.equal(rows[1].opp,o2);assert.equal(rows[0].x.main.id,'x2');assert.deepEqual(rows[0].x.extra.map(g=>g.id),['x3','x1']);
assert.equal(rows[0].y.main.id,'y2');assert.deepEqual(rows[0].y.extra.map(g=>g.id),['y1']);
const ranks=JSON.parse(run('JSON.stringify(commonRows(aa,bb,"rank",mockGames).map(r=>byName[r.opp].official.rank))'));
assert.deepEqual(ranks,[...ranks].sort((x,y)=>x-y));
const commonHtml=run('commonResults(aa,bb,"rank",mockGames)');
for(const g of ctx.mockGames){const hits=commonHtml.split('data-fixture="'+g.id+'"').length-1;assert.equal(hits,g.status==='pending'?0:1,g.id+' appears exactly once')}
assert(commonHtml.includes('ניצחון טכני'));assert(commonHtml.includes('הפסד טכני'));assert(commonHtml.includes('class="common-extra"'));assert(commonHtml.includes('hidden'));assert(commonHtml.includes('aria-expanded="false"'));
assert(!commonHtml.includes('winner-score'));
assert.equal(run('commonRows(aa,bb,"recent",[])').length,0);
console.log('PASS v1.2.1 one-hour calendars, location, WhatsApp, common results sorting, technical fixtures, and no duplicates.');
