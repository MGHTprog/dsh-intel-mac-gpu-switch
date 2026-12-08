"""Exercise launcher logic without touching the installed app or profile.

Run from the repository: python3 -B -m unittest discover -s tests
"""

import os
from pathlib import Path
import shlex
import shutil
import subprocess
import tempfile
import unittest


LAUNCHER = Path(__file__).resolve().parents[1] / "DSH GPU Launcher.command"
MODE_PATH = "plugin-data/dsh-intel-mac-gpu-switch/mode"

STUBS = {
    "/usr/bin/uname": '''
case $1 in -s) echo "${FAKE_KERNEL:-Darwin}";; -m) echo "${FAKE_MACHINE:-x86_64}";; *) exit 2;; esac
''',
    "/usr/sbin/sysctl": '''
case $2 in
  hw.optional.arm64) [[ -n ${FAKE_ARM64:-} ]] && echo "$FAKE_ARM64";;
  sysctl.proc_translated) [[ -n ${FAKE_TRANSLATED:-} ]] && echo "$FAKE_TRANSLATED";;
  *) exit 2;;
esac
''',
    "/usr/bin/pmset": '''
[[ $* == '-g custom' ]] || exit 2
case ${FAKE_GPU:-dual} in
  dual) printf 'AC Power:\\n gpuswitch 2\\n';;
  single) printf 'AC Power:\\n fake-gpuswitch 2\\n';;
  error) exit 2;;
esac
''',
    "/usr/libexec/PlistBuddy": '''
[[ $1 == -c ]] || exit 2
case $2 in
  'Print :CFBundleIdentifier') printf '%s\\n' "${FAKE_BUNDLE_ID:-com.deepseek.harness}";;
  'Print :CFBundleExecutable') printf '%s\\n' "${FAKE_EXECUTABLE:-DeepSeek Harness}";;
  *) exit 2;;
esac
''',
    "/usr/bin/osascript": '''
[[ $1 == -l && $2 == JavaScript && $3 == -e ]] || exit 2
[[ $4 == *'runningApplicationsWithBundleIdentifier(argv[0])'* && $5 == "${FAKE_BUNDLE_ID:-com.deepseek.harness}" ]] || exit 2
printf '%s\\n' "${FAKE_RUNNING-0}"
exit "${FAKE_QUERY_EXIT:-0}"
''',
    "/usr/bin/open": '''
printf '%s\\0' "$@" >> "$OPEN_LOG"
exit "${FAKE_LAUNCH_EXIT:-0}"
''',
}


class LauncherTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory(prefix="dsh-gpu-launcher-")
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        self.open_log = root / "open.log"
        self.home = root / "a home directory"
        self.custom_home = root / "custom profile"
        self.mode = self.home / ".dsh" / MODE_PATH
        self.mode.parent.mkdir(parents=True)
        self.app = root / "DeepSeek Harness.app"
        self.second_app = root / "second stock.app"
        self.binary = self.make_stock_app(self.app)

        # Rebind macOS commands and stock app location in the isolated copy only.
        # Actual code intentionally has no override for any system executable.
        source = LAUNCHER.read_text(encoding="utf-8")
        for original, body in STUBS.items():
            self.assertIn(original, source)
            stub = root / Path(original).name
            stub.write_text(f"#!/bin/bash\n{body}", encoding="utf-8")
            stub.chmod(0o755)
            source = source.replace(original, shlex.quote(str(stub)))
        source = source.replace("'/Applications/DeepSeek Harness.app'", shlex.quote(str(self.app)))
        source = source.replace("'/Applications/DeepSeekHarness.app'", shlex.quote(str(self.second_app)))
        source = source.replace("'/Applications/DeepSeekHarnessIntel.app'", shlex.quote(str(root / "third stock.app")))
        self.script = root / LAUNCHER.name
        self.script.write_text(source, encoding="utf-8")
        self.script.chmod(0o755)

    def make_stock_app(self, path, asar=True):
        binary = path / "Contents/MacOS/DeepSeek Harness"
        binary.parent.mkdir(parents=True)
        binary.touch(mode=0o755)
        if asar:
            resources = path / "Contents/Resources"
            resources.mkdir(parents=True, exist_ok=True)
            (resources / "app.asar").touch()
        return binary

    def run_launcher(self, **env):
        if self.open_log.exists():
            self.open_log.unlink()
        return subprocess.run(
            [str(self.script)], text=True, capture_output=True, check=False,
            env={"HOME": str(self.home), "OPEN_LOG": str(self.open_log), **env},
        )

    def assert_launch_args(self, *extras, **env):
        result = self.run_launcher(**env)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.open_log.read_bytes(), b"\0".join(
            os.fsencode(arg) for arg in ("-a", self.app, *extras, "")))

    def assert_launch_to(self, app, *extras, **env):
        result = self.run_launcher(**env)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.open_log.read_bytes(), b"\0".join(
            os.fsencode(arg) for arg in ("-a", app, *extras, "")))

    def assert_refuses(self, diagnostic, **env):
        result = self.run_launcher(**env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(diagnostic, result.stderr)
        self.assertFalse(self.open_log.exists(), "launcher called open despite refusal")

    def test_executable(self):
        self.assertTrue(os.access(LAUNCHER, os.X_OK))

    def test_missing_mode_uses_automatic(self):
        self.assert_launch_args()

    def test_modes_map_only_to_fixed_launch_arguments(self):
        for mode, args in ((b"automatic", ()),
                           (b"integrated", ("--args", "--force_low_power_gpu")),
                           (b"discrete", ("--args", "--force_high_performance_gpu"))):
            for end in (b"", b"\n"):
                with self.subTest(mode=mode, end=end):
                    self.mode.write_bytes(mode + end)
                    self.assert_launch_args(*args)

    def test_custom_profile_and_empty_variable_fallback(self):
        self.mode.write_bytes(b"automatic\n")
        path = self.custom_home / MODE_PATH
        path.parent.mkdir(parents=True)
        path.write_bytes(b"discrete\n")
        self.assert_launch_args("--args", "--force_high_performance_gpu", DSH_HOME=str(self.custom_home))
        self.assert_launch_args(DSH_HOME="")

    def test_malformed_mode_never_launches(self):
        for mode in (b"", b"Automatic", b" integrated", b"discrete ", b"discrete\r\n",
                     b"automatic\n\n", b"automatic\ndiscrete\n", b"automatic\0", b"\xff",
                     b"discrete; open -n", b"integrated\n" + b" " * 4096):
            with self.subTest(mode=mode[:20]):
                self.mode.write_bytes(mode)
                self.assert_refuses("Invalid saved GPU mode")

    def test_non_regular_mode_does_not_fall_back(self):
        self.mode.mkdir()
        self.assert_refuses("Cannot read the saved GPU mode")
        self.mode.rmdir()
        self.mode.symlink_to(self.mode.with_name("missing"))
        self.assert_refuses("Cannot read the saved GPU mode")

    def test_platform_and_hardware_guards(self):
        for env, diagnostic in (({"FAKE_KERNEL": "Linux"}, "requires a dual-GPU Intel Mac"),
                                ({"FAKE_MACHINE": "arm64"}, "requires a dual-GPU Intel Mac"),
                                ({"FAKE_ARM64": "1"}, "Apple silicon or Rosetta"),
                                ({"FAKE_TRANSLATED": "1"}, "Apple silicon or Rosetta"),
                                ({"FAKE_GPU": "single"}, "did not report switchable GPUs"),
                                ({"FAKE_GPU": "error"}, "did not report switchable GPUs")):
            with self.subTest(env=env):
                self.assert_refuses(diagnostic, **env)

    def test_running_and_unknown_process_status_never_launch(self):
        self.assert_refuses("Cmd+Q", FAKE_RUNNING="1")
        self.assert_refuses("Cmd+Q", FAKE_RUNNING="10")
        for env in ({"FAKE_QUERY_EXIT": "2"}, {"FAKE_RUNNING": ""}, {"FAKE_RUNNING": "unknown"}):
            with self.subTest(env=env):
                self.assert_refuses("Could not check", **env)

    def test_missing_or_mismatched_bundle_never_launches(self):
        self.assert_refuses("Unexpected bundle identifier", FAKE_BUNDLE_ID="com.example.other")
        self.binary.chmod(0o644)
        self.assert_refuses("No stock DeepSeek Harness app")

    def test_stock_app_candidates_fall_back_in_order(self):
        self.make_stock_app(self.second_app)
        self.assert_launch_to(self.app)
        shutil.rmtree(self.app)
        self.assert_launch_to(self.second_app)
        shutil.rmtree(self.second_app)
        self.make_stock_app(self.second_app, asar=False)
        self.assert_refuses("No stock DeepSeek Harness app")

    def test_launch_error_is_reported(self):
        result = self.run_launcher(FAKE_LAUNCH_EXIT="1")
        self.assertEqual(result.returncode, 1)
        self.assertIn("macOS could not open", result.stderr)
        self.assertTrue(self.open_log.exists())


if __name__ == "__main__":
    unittest.main()
