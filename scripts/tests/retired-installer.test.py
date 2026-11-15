import pathlib
import subprocess
import unittest


class RetiredInstaller(unittest.TestCase):
    def test_retired_script_exits_without_system_changes(self):
        result = subprocess.run(['bash', 'scripts/setup-ipfs-api-login.sh'], capture_output=True, text=True)
        self.assertEqual(result.returncode, 1)
        self.assertIn('Nothing was changed', result.stdout)


if __name__ == '__main__':
    unittest.main()