"""Build the validated public league snapshot, calendar feeds, and installable web app."""
import argparse,base64,copy,json,re,html
from pathlib import Path
from urllib.parse import quote
from calendar_feed import make_feed,slug_for,map_url,nav_url,NAV_CODES
ROOT=Path(__file__).resolve().parent
PRODUCTION='https://bareljon.github.io/courtside-jlm-test/'
def encode(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('>','\\u003e').replace('&','\\u0026')
def waze_page(venue,v,base):
    """Require a tap instead of an automatic web redirect to the app store."""
    esc=lambda value:html.escape(str(value),quote=True)
    label=esc(v.get('label',venue))
    address=esc(v.get('address',venue+', ירושלים'))
    note=('<p class="note">'+esc(v['navNote'])+'</p>') if v.get('navNote') else ''
    web=map_url(venue,v,'waze')
    params=web.split('?',1)[1]
    native='waze://?'+params
    # Android Chrome may accept an explicit app intent when an ordinary scheme
    # is blocked. If it cannot open the app, return here, not to the Play Store.
    fallback=nav_url(venue,v,'waze',base)+'#fallback'
    intent='intent://?'+params+'#Intent;scheme=waze;package=com.waze;S.browser_fallback_url='+quote(fallback,safe='')+';end'
    return """<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="theme-color" content="#101820"><title>ניווט – """+label+"""</title>
<style>
:root{color-scheme:dark;font-family:Arial,sans-serif;background:#0c141c;color:#eff5f8}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px}main{width:min(100%,440px);background:#131f2a;border:1px solid #293b49;border-radius:22px;padding:24px;box-shadow:0 12px 36px #0003}header{font-size:13px;font-weight:bold;color:#ffae59;letter-spacing:.08em}h1{margin:18px 0 6px;font-size:24px;line-height:1.35}p{line-height:1.55;margin:8px 0}.address,.note{color:#a1b3c2;font-size:14px}.actions{display:grid;gap:10px;margin-top:24px}a.btn{display:flex;align-items:center;justify-content:center;text-align:center;min-height:48px;border-radius:12px;border:1px solid #384e60;text-decoration:none;color:#eff5f8;padding:11px 12px;font-weight:bold;background:#1a2a37}a.primary{background:#ffae59;color:#13202a;border-color:#ffae59;font-size:17px}a.btn:focus-visible{outline:3px solid #6dcde9;outline-offset:2px}.divider{height:1px;background:#293b49;margin:19px 0 12px}.secondary{display:grid;grid-template-columns:1fr 1fr;gap:8px}.web{display:block;margin-top:13px;text-align:center;color:#6dcde9;font-size:14px}.help{font-size:13px;color:#a1b3c2;margin-top:16px}.home{display:block;text-align:center;margin-top:20px;font-size:13px;color:#a1b3c2}#fallback{display:none;color:#ffae59;font-size:14px}#fallback:target{display:block}[hidden]{display:none!important}@media(prefers-color-scheme:light){:root{color-scheme:light;background:#f3f6f9;color:#192733}main{background:#fff;border-color:#d2dde4}.address,.note,.help,.home{color:#526471}.divider{background:#d2dde4}a.btn{background:#edf3f7;color:#182936;border-color:#cddbe5}a.primary{background:#ffae59;color:#172532}.web{color:#006e88}#fallback{color:#9a5412}}
</style></head><body><main>
<header>COURTSIDE JLM · ניווט למשחק</header><h1>"""+label+"""</h1><p class="address">"""+address+"""</p>"""+note+"""
<p id="fallback">לא הצלחנו לפתוח את האפליקציה. נסו לפתוח את הדף בדפדפן חיצוני או לבחור אפליקציה אחרת.</p>
<div class="actions"><a class="btn primary" id="waze-native" href='"""+esc(native)+"""'>פתיחה באפליקציית Waze</a>
<a class="btn" id="waze-android" href='"""+esc(intent)+"""' hidden>ניסיון נוסף ל-Android</a></div>
<p class="help">אם Waze מותקנת ולא נפתחת מתוך וואטסאפ, פתחו דף זה בדפדפן Chrome או Safari דרך תפריט הדפדפן ונסו שוב.</p>
<div class="divider"></div><p class="note">לחלופין, בחרו אפליקציית ניווט אחרת:</p>
<div class="secondary"><a class="btn" id="google-maps" href='"""+esc(map_url(venue,v,'google'))+"""'>Google Maps</a><a class="btn" id="apple-maps" href='"""+esc(map_url(venue,v,'apple'))+"""'>Apple Maps</a></div>
<a class="web" id="waze-web" href='"""+esc(web)+"""'>פתיחה דרך אתר Waze</a><a class="home" href="../">חזרה ל-Courtside JLM</a>
</main><script>if(/Android/i.test(navigator.userAgent))document.getElementById('waze-android').hidden=false;</script></body></html>"""
def build(out=ROOT/'public'/'index.html',base=PRODUCTION):
    out=Path(out)
    if not base.endswith('/'):base+='/'
    data=json.loads((ROOT/'data/league.json').read_text(encoding='utf-8'))
    if data['validation']!='matched_official_standings':raise ValueError('Unvalidated snapshot')
    config=json.loads((ROOT/'config/presentation.json').read_text(encoding='utf-8'))
    # Only expose display fields needed by the UI. No admin notes are copied.
    public={'baseUrl':base,'teams':{},'venues':{}}
    seen=set()
    for team in data['teams']:
        n=team['name']; entry=config['teams'].get(n,{})
        slug=entry.get('slug',slug_for(n))
        if not re.fullmatch(r'[a-z0-9][a-z0-9-]*',slug) or slug in seen:raise ValueError('Invalid or duplicate team slug')
        seen.add(slug)
        public['teams'][n]={'slug':slug}
        if entry.get('logo'):public['teams'][n].update(logo=entry['logo'],darkLogo=bool(entry.get('darkLogo')),logoZoom=max(1,min(3,float(entry.get('logoZoom',1)))))
    nav_seen=set()
    for venue,v in config['venues'].items():
        if v.get('slug'):
            if not re.fullmatch(r'[a-z0-9][a-z0-9-]*',v['slug']) or v['slug'] in nav_seen:raise ValueError('Invalid or duplicate venue slug')
            nav_seen.add(v['slug'])
        if v.get('coords'):
            lat,lon=map(float,v['coords'].split(','))
            if not (-90<=lat<=90 and -180<=lon<=180):raise ValueError('Invalid venue coordinates')
        public['venues'][venue]={k:v[k] for k in ('address','query','verifiedAddress','label','slug','coords','navNote') if k in v}
    template=(ROOT/'template.html').read_text(encoding='utf-8')
    for marker,content in [('__LEAGUE_JSON__',encode(data)),('__PRESENTATION_JSON__',encode(public)),('__UX_CSS__',(ROOT/'ux.css').read_text(encoding='utf-8')),('__UX_JS__',(ROOT/'ux.js').read_text(encoding='utf-8'))]:
        if template.count(marker)!=1:raise ValueError('Invalid template marker '+marker)
        template=template.replace(marker,content)
    out.parent.mkdir(parents=True,exist_ok=True);out.write_text(template,encoding='utf-8')
    calendar=out.parent/'calendar';calendar.mkdir(exist_ok=True)
    for n,entry in public['teams'].items():
        (calendar/(entry['slug']+'.ics')).write_bytes(make_feed(data,public,n,base))
    # Stable short navigation URLs: Waze uses an explicit user-gesture page
    # so in-app browsers do not automatically route to installation.
    # Other map providers retain their previous configured redirects.
    navdir=out.parent/'n';navdir.mkdir(exist_ok=True)
    for venue,v in public['venues'].items():
        if not v.get('slug'):continue
        for app,code in NAV_CODES.items():
            dest=html.escape(map_url(venue,v,app),quote=True)
            label=html.escape(v.get('label',venue))
            if app=='waze':
                (navdir/(v['slug']+'-'+code+'.html')).write_text(waze_page(venue,v,base),encoding='utf-8')
                continue
            (navdir/(v['slug']+'-'+code+'.html')).write_text('<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>ניווט – '+label+'</title><meta http-equiv="refresh" content="0; url='+dest+'"><body><p>פותח ניווט אל '+label+'…</p><a href="'+dest+'">אם הניווט לא נפתח, לחצו כאן</a></body></html>',encoding='utf-8')
    manifest={'id':'./','name':'Courtside JLM TEST','short_name':'Courtside TEST','description':'ליגת הכדורסל למקומות עבודה בירושלים','lang':'he','dir':'rtl','start_url':'./#home','scope':'./','display':'standalone','background_color':'#0c141c','theme_color':'#101820','icons':[{'src':'icon-192.png','sizes':'192x192','type':'image/png','purpose':'any'},{'src':'icon-512.png','sizes':'512x512','type':'image/png','purpose':'any maskable'}]}
    (out.parent/'manifest.webmanifest').write_text(json.dumps(manifest,ensure_ascii=False),encoding='utf-8')
    icons=json.loads((ROOT/'pwa/icons.json').read_text())
    for name,payload in icons.items():
        if name not in ('icon-192.png','icon-512.png'):raise ValueError('Invalid icon name')
        (out.parent/name).write_bytes(base64.b64decode(payload,validate=True))
    (out.parent/'sw.js').write_text((ROOT/'sw.js').read_text(),encoding='utf-8')
    print('Built',out,'and',len(public['teams']),'calendar feeds')
    return public
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,default=ROOT/'public'/'index.html');p.add_argument('--base-url',default=PRODUCTION);a=p.parse_args();build(a.out,a.base_url)
