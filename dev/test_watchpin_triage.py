import json,runpy,unittest
from pathlib import Path
run=runpy.run_path(str(Path(__file__).resolve().parent.parent/'docs/assets/watchpin-triage-v1.py.txt'))['summarize']
e=dict(kind='tools_changed',endpoint='https://example.org/',id=1,previousFingerprint='a'*64,fingerprint='b'*64,previousRulesVersion='r',rulesVersion='r',drift={'ruleVersion':'2.3','severity':'high'})
def check(*rows):
    return run([json.dumps({'events':rows})])
class Tests(unittest.TestCase):
    def test_pairs(self):
        r=check(e,e,dict(e,id=2,endpoint='https://second.example.org/',rulesVersion='s'))
        self.assertEqual(r['priority_v23'],dict(events=2,mixed=1,endpoints=2,distinct_ordered_pairs=1))
        self.assertEqual(r['duplicate_rows'],1)
        self.assertNotIn('example',json.dumps(r))
    def test_evidence(self):
        row=dict(e,kind='verdict_changed',cause='server',previousFingerprint=e['fingerprint'])
        self.assertEqual(check(row,dict(row,id=2,rulesVersion='s'),dict(e,id=3,backfilled=True),dict(e,id=4,rulesVersion=None))['evidence'],dict(unresolved=2,rules_associated=1,historical=1))
    def test_bad(self):
        for args in [(e,dict(e,kind='new')),(dict(e,id=2),e),()]:
            with self.assertRaises(ValueError):check(*args)
    def test_old(self):
        self.assertEqual(check(dict(e,drift={'ruleVersion':'1.0','severity':'high'}))['priority_v23']['events'],0)
if __name__=='__main__':unittest.main()
