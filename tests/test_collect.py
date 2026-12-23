from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from collect import titles


class ImportTests(unittest.TestCase):
    def test_source_rows(self):
        raw = (b"Intro\nProduction Title" + b",Production Company" * 4
               + b'\n"Title, part 1",A,B,,\n')
        item = dict(header=2, count=1)
        self.assertEqual(titles(raw, item), [[3, "Title, part 1", ["A", "B"]]])
        with self.assertRaises(ValueError):
            titles(raw.replace(b",A,B", b",,B"), item)
        with self.assertRaises(ValueError):
            titles(raw, dict(header=2, count=2))
