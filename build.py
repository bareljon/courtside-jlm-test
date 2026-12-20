"""Build the validated public league snapshot, calendar feeds, and installable web app."""
import argparse,base64,copy,json,re
from pathlib import Path
from calendar_feed import make_feed,slug_for
ROOT=Path(__file__).resolve().parent
PRODUCTION='https://bareljon.github.io/courtside-jlm-test/'
def encode(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('>','\\u003e').replace('&','\\u0026')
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
        if entry.get('logo'):public['teams'][n].update(logo=entry['logo'],darkLogo=bool(entry.get('darkLogo')))
    for venue in {g['venue'] for g in data['games']}:
        if venue in config['venues']:
            v=config['venues'][venue];public['venues'][venue]={k:v[k] for k in ('address','query','verifiedAddress') if k in v}
    template=(ROOT/'template.html').read_text(encoding='utf-8')
    for marker,content in [('__LEAGUE_JSON__',encode(data)),('__PRESENTATION_JSON__',encode(public)),('__UX_CSS__',(ROOT/'ux.css').read_text(encoding='utf-8')),('__UX_JS__',(ROOT/'ux.js').read_text(encoding='utf-8'))]:
        if template.count(marker)!=1:raise ValueError('Invalid template marker '+marker)
        template=template.replace(marker,content)
    out.parent.mkdir(parents=True,exist_ok=True);out.write_text(template,encoding='utf-8')
    calendar=out.parent/'calendar';calendar.mkdir(exist_ok=True)
    for n,entry in public['teams'].items():
        (calendar/(entry['slug']+'.ics')).write_bytes(make_feed(data,public,n,base))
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
