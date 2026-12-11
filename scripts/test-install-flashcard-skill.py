"""Exercise installation in temporary homes, never in the user's config."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import tomllib
import unittest


class InstallTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.project = self.root / "project"
        (self.project / "scripts").mkdir(parents=True)
        self.script = self.project / "scripts/install-flashcard-skill.py"
        shutil.copyfile(Path(__file__).with_name("install-flashcard-skill.py"), self.script)
        (self.project / "skills/meu-anki-flashcards").mkdir(parents=True)
        self.home = self.root / "codex"
        self.config = self.project / ".codex/config.toml"
        self.config.parent.mkdir()
        self.original = '[mcp_servers.existing]\ncommand = "preserve-me"\n'
        self.config.write_text(self.original)
        self.target = self.home / "skills/meu-anki-flashcards"

    def install(self):
        return subprocess.run(["python3", str(self.script)], env={**os.environ, "CODEX_HOME": str(self.home)}, capture_output=True, text=True, check=False)

    def test_preserves_config_and_second_run_is_idempotent(self):
        self.assertEqual(self.install().returncode, 0)
        saved = self.config.read_text()
        config = tomllib.loads(saved)
        self.assertEqual(config["mcp_servers"]["existing"]["command"], "preserve-me")
        self.assertEqual(config["mcp_servers"]["meu-anki"]["args"][-1], "serve")
        self.assertTrue(self.target.is_symlink())
        self.assertEqual(self.target.resolve(), self.project / "skills/meu-anki-flashcards")
        self.assertEqual(self.install().returncode, 0)
        self.assertEqual(self.config.read_text(), saved)

    def test_conflicting_mcp_does_not_change_anything(self):
        saved = self.original + '\n[mcp_servers.meu-anki]\ncommand = "different"\n'
        self.config.write_text(saved)
        self.assertNotEqual(self.install().returncode, 0)
        self.assertEqual(self.config.read_text(), saved)
        self.assertFalse(self.target.exists())

    def test_unrelated_skill_is_not_overwritten(self):
        self.target.mkdir(parents=True)
        marker = self.target / "SKILL.md"
        marker.write_text("user content")
        self.assertNotEqual(self.install().returncode, 0)
        self.assertEqual(marker.read_text(), "user content")
        self.assertEqual(self.config.read_text(), self.original)


if __name__ == "__main__":
    unittest.main()
