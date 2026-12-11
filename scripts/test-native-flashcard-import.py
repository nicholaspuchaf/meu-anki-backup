"""Test the real CLI, v2 migration, additive import and history preservation in a temporary DB."""
import json
from pathlib import Path
import sqlite3
import subprocess
import tempfile
import unittest
from datetime import datetime

ROOT = Path(__file__).resolve().parents[1]
BINARY = ROOT / 'backend/target/debug/meu-anki-library'


class NativeImportTest(unittest.TestCase):
    def test_import_migration_reimport_and_conflict(self):
        with tempfile.TemporaryDirectory() as directory:
            db = Path(directory) / 'library.sqlite3'
            fixture = json.loads((ROOT / 'fixtures/library.json').read_text())
            with sqlite3.connect(db) as connection:
                for migration in ['001_initial.sql', '002_tags.sql']:
                    connection.executescript((ROOT / 'backend/core/migrations' / migration).read_text())
                for note in fixture['notes']:
                    connection.execute('INSERT INTO notes VALUES(?,?,?,?)', (note['id'], note['title'], note['collection'], json.dumps(note)))
                for card in fixture['cards']:
                    connection.execute('INSERT INTO cards VALUES(?,?,?,?,?)', (card['id'],card['noteId'],card['schedule']['due'],card['suspended'],json.dumps(card)))
                for review in fixture['reviews']:
                    connection.execute('INSERT INTO reviews VALUES(?,?,?,?)', (review['id'],review['cardId'],review['reviewedAt'],json.dumps(review)))
            files = sorted((ROOT / 'study-material/aws-cloud-practioner/dominio-2').glob('[0-9][0-9].json'))
            command = ['node', str(ROOT / 'frontend/scripts/import-native-flashcards.mjs'), str(db), *map(str, files)]
            result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True)
            self.assertEqual(result.returncode,0,result.stderr + result.stdout)
            first = json.loads(result.stdout)
            self.assertEqual((first['addedNotes'],first['addedCards'],first['reviews']), (114,116,1))
            with sqlite3.connect(first['backup']) as backup:
                self.assertEqual(backup.execute('PRAGMA user_version').fetchone()[0], 2)
                self.assertEqual(backup.execute('SELECT COUNT(*) FROM notes').fetchone()[0], 1)
            second = json.loads(subprocess.run(command, cwd=ROOT, capture_output=True, text=True, check=True).stdout)
            self.assertEqual((second['addedNotes'],second['addedCards'],second['reviews']), (0,0,1))
            self.assertEqual(second['totalNotes'], 115)
            saved = json.loads(subprocess.run([str(BINARY),'load',str(db)], capture_output=True, text=True, check=True).stdout)
            schedule = next(c for c in saved['cards'] if c['id']==fixture['cards'][0]['id'])['schedule']
            expected = fixture['cards'][0]['schedule']
            for key,value in expected.items():
                if key in ('due','last_review'):
                    self.assertEqual(datetime.fromisoformat(schedule[key]),datetime.fromisoformat(value))
                else:
                    self.assertEqual(schedule[key],value)
            self.assertEqual(saved['reviews'][0]['id'],fixture['reviews'][0]['id'])
            request = {'expectedRevision':saved['revision']-1,'library':saved}
            stale = subprocess.run([str(BINARY),'save',str(db)], input=json.dumps(request), capture_output=True, text=True)
            self.assertNotEqual(stale.returncode,0)
            with sqlite3.connect(db) as connection:
                self.assertEqual(connection.execute('PRAGMA user_version').fetchone()[0], 4)
                self.assertEqual(connection.execute('SELECT COUNT(*) FROM cards').fetchone()[0],117)
                self.assertEqual(connection.execute('SELECT revision FROM metadata').fetchone()[0],saved['revision'])
            missing = Path(directory) / 'must-not-create.sqlite3'
            malformed = subprocess.run([str(BINARY),'save',str(missing)],input='bad JSON',capture_output=True,text=True)
            self.assertNotEqual(malformed.returncode,0)
            self.assertFalse(missing.exists())


if __name__ == '__main__':
    unittest.main()
