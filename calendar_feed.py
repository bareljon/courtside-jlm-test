"""Stable, team-specific iCalendar feeds for the public schedule."""
from datetime import datetime,timezone
from urllib.parse import quote,urlencode
import hashlib
SAFES="!'()*-._~"
def slug_for(team):
    return 'team-'+hashlib.sha256(team.encode()).hexdigest()[:12]
def stamp(dt):
    return datetime.fromisoformat(dt).astimezone(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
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
        dest=quote(v.get('query',g['venue']+' ירושלים'),safe='')
        links=base_url+'#compare?'+urlencode({'a':team,'b':other(g,team),'match':g['id']})
        desc='הכנה למשחק: '+links+'\nניווט ב-Waze: https://waze.com/ul?q='+dest+'&navigate=yes\nGoogle Maps: https://www.google.com/maps/dir/?api=1&destination='+dest+'\nמקור: '+snapshot['source_url']
        if not v.get('verifiedAddress'):desc+='\nכתובת מדויקת של הכניסה לאולם טרם אומתה.'
        title='[בדיקה] מחזור #'+str(g['round'])+' - '+('משה"ח' if team=='משרד החוץ' else team)+' נגד '+other(g,team)
        lines.extend(['BEGIN:VEVENT','UID:'+quote(g['id'],safe=SAFES)+'@courtside-jlm-test','DTSTAMP:'+stamp(snapshot['captured_at']),'DTSTART:'+stamp(g['datetime']),'SUMMARY:'+escape(title),'LOCATION:'+escape(g['venue']+' · '+v.get('address',g['venue']+', ירושלים')),'DESCRIPTION:'+escape(desc),'URL:'+links,'STATUS:CONFIRMED'])
        if g['status']=='pending':
            lines.extend(['BEGIN:VALARM','TRIGGER:-PT90M','ACTION:DISPLAY','DESCRIPTION:'+escape(title),'END:VALARM'])
        lines.append('END:VEVENT')
    lines.extend(['END:VCALENDAR',''])
    return '\r\n'.join(map(fold,lines)).encode('utf-8')
