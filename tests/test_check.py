import re
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import check


class CheckTest(unittest.TestCase):
    def copy(self):
        tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, tmp)
        for name in (".claude-plugin", "plugins", "docs", ".agents"):
            shutil.copytree(ROOT / name, tmp / name)
        for name in ("README.md", ".release-please-manifest.json"):
            shutil.copy(ROOT / name, tmp / name)
        return tmp

    def test_repo_passes(self):
        self.assertEqual(check.check(ROOT), [])

    def test_personal_path_fails(self):
        root = self.copy()
        skill = root / "plugins/repokit/skills/config/SKILL.md"
        skill.write_text(skill.read_text() + "\nThe font is in ~/Library/Fonts.\n")
        self.assertTrue(any("personal path" in e for e in check.check(root)))

    def test_foreign_skill_fails(self):
        root = self.copy()
        skill = root / "plugins/repokit/skills/update/SKILL.md"
        skill.write_text(skill.read_text() + "\nThen run instructions-setup.\n")
        self.assertTrue(any("outside the plugin" in e for e in check.check(root)))

    def test_migration_gap_fails(self):
        root = self.copy()
        path = root / "plugins/repokit/skills/update/MIGRATIONS.md"
        path.write_text(path.read_text().replace("## 4: ", "## 7: "))
        self.assertTrue(any("without gaps" in e for e in check.check(root)))

    def test_stamp_source_mismatch_fails(self):
        root = self.copy()
        stamp = root / ".agents/repokit.toml"
        other = 'source = "https://github.com/someone/else"'
        stamp.write_text(re.sub(r"^source = .*$", other, stamp.read_text(), flags=re.MULTILINE))
        self.assertTrue(any("isn't MIGRATIONS.md's" in e for e in check.check(root)))

    def test_former_source_passes_in_own_stamp_only(self):
        root = self.copy()
        migrations = root / "plugins/repokit/skills/update/MIGRATIONS.md"
        front = migrations.read_text().split("\n---", 1)[0]
        source = re.search(r"^source: (.+)$", front, re.MULTILINE).group(1)
        former = re.search(r"^former_sources: \[([^],]+)", front, re.MULTILINE).group(1)
        own = root / ".agents/repokit.toml"
        template = root / "plugins/repokit/skills/setup/templates/repokit.toml"
        for address in (source, former):
            own.write_text(re.sub(r'^source = ".*"$', f'source = "{address}"', own.read_text(), flags=re.MULTILINE))
            self.assertEqual(check.check(root), [])
        template.write_text(template.read_text().replace(source, former))
        self.assertTrue(any("isn't MIGRATIONS.md's" in e for e in check.check(root)))

    def test_ci_job_without_reason_fails(self):
        root = self.copy()
        stamp = root / ".agents/repokit.toml"
        stamp.write_text(
            stamp.read_text()
            + '\n[[repokit.ci.job]]\nname = "check"\nsystem = "macos"\nversions = ["3.12"]\nwhere = "github"\nreason = ""\n'
        )
        self.assertTrue(any("needs a reason" in e for e in check.check(root)))

    def test_ci_unknown_system_fails(self):
        root = self.copy()
        stamp = root / ".agents/repokit.toml"
        stamp.write_text(stamp.read_text().replace('system = "linux"', 'system = "solaris"'))
        self.assertTrue(any("isn't one of" in e for e in check.check(root)))

    def test_band_level_behind_fails(self):
        root = self.copy()
        band = root / "plugins/repokit-band/hooks/register.tsx"
        band.write_text(
            re.sub(r"^const REPOKIT_LEVEL = \d+$", "const REPOKIT_LEVEL = 1", band.read_text(), flags=re.MULTILINE)
        )
        self.assertTrue(any("REPOKIT_LEVEL is 1" in e for e in check.check(root)))

    def test_band_missing_fails(self):
        root = self.copy()
        shutil.rmtree(root / "plugins/repokit-band")
        self.assertTrue(any("repokit-band" in e for e in check.check(root)))

    def test_stale_example_fails(self):
        root = self.copy()
        (root / "docs/logo-dark.svg").write_text("<svg/>")
        self.assertTrue(any("isn't a copy" in e for e in check.check(root)))


if __name__ == "__main__":
    unittest.main()
