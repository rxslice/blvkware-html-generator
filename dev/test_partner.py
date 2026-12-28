import unittest,json,runpy
from pathlib import Path
p=runpy.run_path(str(Path(__file__).resolve().parent.parent/'docs/assets/watchpin-partner-v1.py.txt'))
names,report=p['names'],p['report']
class Partner(unittest.TestCase):
    def test_change(self):
        result=report('https://mcp.stripe.com',{'read','new'},{'read','old'})
        self.assertEqual((result['added_count'],result['removed_count']),(1,1))
        self.assertEqual(set(result['comparisons']),{'Docker','ToolHive'})
        for word in ['stripe','read','new','old','https://']:
            self.assertNotIn(word,json.dumps(result))
    def test_pages(self):
        self.assertEqual(names([{'result':{'tools':[{'name':'x','description':'sensitive'}],'nextCursor':'a'}},{'tools':[{'name':'y'}]}]),{'x','y'})
    def test_bad(self):
        for x in [[],{'error':{},'tools':[]},{'tools':[],'nextCursor':'again'},{'tools':[{'name':'x'}]*2},{'tools':[{}]},[{'tools':[]},{'tools':[]}]]:
            with self.assertRaises(ValueError):names(x)
    def test_unknown(self):
        r=report('https://example.org/mcp',set())
        self.assertIsNone(r['added_count'])
        self.assertEqual(r['comparisons'],{})
    def test_private(self):
        for x in ['https://secret@example.com/mcp','https://example.org/mcp?token=x','https://localhost','http://example.com']:
            with self.assertRaises(ValueError):report(x,set())
if __name__=='__main__':unittest.main()
