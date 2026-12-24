import unittest
from scene_service import draft
class DraftTests(unittest.TestCase):
    def test_pen(self):
        result=draft("Create a pen")
        self.assertEqual(result["schemaVersion"],1)
        self.assertEqual(len(result["parts"]),9)
        self.assertTrue(all("material" in p and "explode" in p for p in result["parts"]))
    def test_reject_unsupported(self):
        for prompt in [None,"","house","x"*1001]:
            with self.assertRaises(ValueError): draft(prompt)
if __name__=="__main__": unittest.main()
