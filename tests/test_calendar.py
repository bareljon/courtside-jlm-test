import copy,json,re,tempfile,unittest
from pathlib import Path
from urllib.parse import unquote
from html import unescape
from calendar_feed import make_feed,map_url,match_url
from build import build,PRODUCTION
ROOT=Path(__file__).resolve().parents[1]
D=json.loads((ROOT/'data/league.json').read_text())
C=json.loads((ROOT/'config/presentation.json').read_text())
TEAM='משרד החוץ'
def unfold(b):
    return b.decode().replace('\r\n ','').split('\r\n')
class CalendarTests(unittest.TestCase):
    def test_ics(self):
        b=make_feed(D,C,TEAM,PRODUCTION); lines=unfold(b)
        expected=[g for g in D['games'] if TEAM in (g['home'],g['away']) and g['status'] in ('played','pending')]
        self.assertEqual(lines.count('BEGIN:VEVENT'),len(expected))
        self.assertEqual(lines.count('BEGIN:VALARM'),sum(g['status']=='pending' for g in expected))
        self.assertTrue(all(len(row)<=75 for row in b.split(b'\r\n')))
        self.assertTrue(all('#g/' in x for x in lines if x.startswith('URL:')))
        self.assertTrue(all('מקור:' in x and '/n/' in x for x in lines if x.startswith('DESCRIPTION:') and 'הכנה למשחק' in x))
        ids=[unquote(x.split(':',1)[1]).split('@courtside-jlm-test')[0] for x in lines if x.startswith('UID:')]
        self.assertEqual(set(ids),{g['id'] for g in expected})
    def test_stable_uid_when_time_changes(self):
        old=unfold(make_feed(D,C,TEAM,PRODUCTION)); changed=copy.deepcopy(D)
        g=next(g for g in changed['games'] if TEAM in (g['home'],g['away']) and g['status']=='pending')
        g['datetime']='2028-01-02T21:30:00+02:00'
        new=unfold(make_feed(changed,C,TEAM,PRODUCTION))
        get_uid=lambda seq:sorted(x for x in seq if x.startswith('UID:'))
        self.assertEqual(get_uid(old),get_uid(new))
        self.assertIn('DTSTART:20280102T193000Z',new)
    def test_public_build(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);cfg=build(root/'index.html','http://localhost:8765/')
            html=(root/'index.html').read_text()
            self.assertNotIn('__LEAGUE_JSON__',html);self.assertNotIn('__UX_JS__',html)
            self.assertNotIn('מקורות הדגמה',html)
            self.assertEqual(len(list((root/'calendar').glob('*.ics'))),len(D['teams']))
            for file in ['manifest.webmanifest','sw.js','icon-192.png','icon-512.png']:self.assertTrue((root/file).exists())
            self.assertEqual(cfg['baseUrl'],'http://localhost:8765/')
            self.assertFalse((root/'config').exists())
            self.assertTrue((root/'calendar'/'mfa.ics').exists())
            self.assertEqual(len(list((root/'n').glob('*.html'))),9)
            for app,code in [('waze','w'),('google','g'),('apple','a')]:
                nav=unescape((root/'n'/('ramot-'+code+'.html')).read_text())
                self.assertIn(map_url('מתנ"ס רמות',C['venues']['מתנ"ס רמות'],app),nav)
                self.assertIn('31.814139,35.194675',unquote(nav))
            g=next(g for g in D['games'] if g['round']==11 and TEAM in (g['home'],g['away']))
            feed=unfold((root/'calendar'/'mfa.ics').read_bytes())
            self.assertIn('URL:'+match_url(D,C,g,TEAM,'http://localhost:8765/'),feed)
            self.assertTrue(any(x.startswith('LOCATION:מרכז פיס קהילתי – תיכון טדי קולק') for x in feed))

if __name__=='__main__':unittest.main()
