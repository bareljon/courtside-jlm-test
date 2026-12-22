"""Stable, team-specific iCalendar feeds for the public schedule."""
from datetime import datetime,timezone,timedelta
from urllib.parse import quote,urlencode
import hashlib
SAFES="!'()*-._~"
NAV_CODES={'waze':'w','google':'g','apple':'a'}
def map_url(venue,v,app):
    dest=quote(v.get('coords') or (v.get('wazeQuery') if app=='waze' else None) or v.get('query') or venue+' ירושלים',safe='')
    if app=='google':return 'https://www.google.com/maps/dir/?api=1&destination='+dest
    if app=='apple':return 'https://maps.apple.com/?daddr='+dest
    return 'https://waze.com/ul?'+('ll=' if v.get('coords') else 'q=')+dest+'&navigate=yes'
def nav_url(venue,v,app,base_url):
    return base_url+'n/'+v['slug']+'-'+NAV_CODES[app]+'.html'+('?v=2' if app=='waze' else '') if v.get('slug') else map_url(venue,v,app)
def match_url(snapshot,config,g,team,base_url):
    def slug(n):return config['teams'].get(n,{}).get('slug',slug_for(n))
    return base_url+'#g/'+snapshot['season'].split('-')[0]+'/'+str(g['round'])+'/'+slug(team)+'/'+slug(other(g,team))
def slug_for(team):
    return 'team-'+hashlib.sha256(team.encode()).hexdigest()[:12]
def stamp(dt):
    return datetime.fromisoformat(dt).astimezone(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
def location(venue,v):
    return v.get('label',venue)+', '+v.get('address',venue+', ירושלים')
def end_stamp(dt):
    return stamp((datetime.fromisoformat(dt).astimezone(timezone.utc)+timedelta(hours=1)).isoformat())
def escape(value):
    return str(value).replace('\\','\\\\').replace('\r\n','\n').replace('\r','\n').replace('\n','\\n').replace(',','\\,').replace(';','\\;')
def fold(line):
    lines=[]; part=''; size=0
    for c in line:
        length=len(c.encode())
        if size+length>75:
            lines.append(part); part=' '; size=1
        part+=c; size+=length
    lines.append(part)
    return '\r\n'.join(lines)
def other(g,n):
    return g['away'] if g['home']==n else g['home']
def make_feed(snapshot,config,team,base_url):
    games=sorted((g for g in snapshot['games'] if team in (g['home'],g['away']) and g['status'] in ('played','pending')),key=lambda g:g['datetime'])
    lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Courtside JLM//League//HE','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:'+escape(team+' · Courtside JLM TEST'),'X-WR-TIMEZONE:Asia/Jerusalem']
    for g in games:
        v=config['venues'].get(g['venue'],{})
        links=match_url(snapshot,config,g,team,base_url)
        desc='הכנה למשחק: '+links+'\nניווט ב-Waze: '+nav_url(g['venue'],v,'waze',base_url)+'\nGoogle Maps: '+nav_url(g['venue'],v,'google',base_url)+'\nApple Maps: '+nav_url(g['venue'],v,'apple',base_url)+'\nמקור: '+snapshot['source_url']
        if v.get('navNote'):desc+='\n'+v['navNote']
        if not v.get('verifiedAddress'):desc+='\nכתובת מדויקת של הכניסה לאולם טרם אומתה.'
        title='[בדיקה] מחזור #'+str(g['round'])+' - '+('משה"ח' if team=='משרד החוץ' else team)+' נגד '+other(g,team)
        lines.extend(['BEGIN:VEVENT','UID:'+quote(g['id'],safe=SAFES)+'@courtside-jlm-test','DTSTAMP:'+stamp(snapshot['captured_at']),'DTSTART:'+stamp(g['datetime']),'DTEND:'+end_stamp(g['datetime']),'SUMMARY:'+escape(title),'LOCATION:'+escape(location(g['venue'],v)),'DESCRIPTION:'+escape(desc),'URL:'+links,'STATUS:CONFIRMED'])
        if g['status']=='pending':
            lines.extend(['BEGIN:VALARM','TRIGGER:-PT90M','ACTION:DISPLAY','DESCRIPTION:'+escape(title),'END:VALARM'])
        lines.append('END:VEVENT')
    lines.extend(['END:VCALENDAR',''])
    return '\r\n'.join(map(fold,lines)).encode('utf-8')
