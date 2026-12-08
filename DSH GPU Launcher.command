#!/bin/bash
# Launch the unmodified stock app through LaunchServices. Never quit it or open
# a second instance: the user must quit normally before changing launch flags.
set -u
export LC_ALL=C

fail() {
  printf 'DSH-Intel Mac GPU Switch: %s\n' "$1" >&2
  exit 1
}

[[ $(/usr/bin/uname -s) == Darwin && $(/usr/bin/uname -m) == x86_64 ]] ||
  fail 'This launcher requires a dual-GPU Intel Mac.'
arm64=$(/usr/sbin/sysctl -n hw.optional.arm64 2>/dev/null) || arm64=0
translated=$(/usr/sbin/sysctl -n sysctl.proc_translated 2>/dev/null) || translated=0
[[ $arm64 == 0 && $translated == 0 ]] ||
  fail 'This launcher does not support Apple silicon or Rosetta.'
# A built-in switchable GPU pair exposes the gpuswitch power-management setting.
if ! power_settings=$(/usr/bin/pmset -g custom) ||
  ! /usr/bin/awk '$1 == "gpuswitch" { found = 1 } END { exit !found }' <<< "$power_settings"; then
  fail 'macOS did not report switchable GPUs on this Intel Mac.'
fi

mode_file="${DSH_HOME:-$HOME/.dsh}/plugin-data/dsh-intel-mac-gpu-switch/mode"
mode=automatic
if [[ -e $mode_file || -L $mode_file ]]; then
  [[ -f $mode_file && -r $mode_file ]] ||
    fail "Cannot read the saved GPU mode at $mode_file. Save a mode in the plugin first."
  # At most 11 bytes are valid (integrated + LF). Successful read means either a
  # NUL delimiter or the 12-byte limit was reached; both are invalid.
  mode=
  if IFS= read -r -d '' -n 12 mode < "$mode_file"; then
    fail 'Invalid saved GPU mode. Save it again in the plugin.'
  fi
fi
case $mode in
  automatic|$'automatic\n') flag= ;;
  integrated|$'integrated\n') flag=--force_low_power_gpu ;;
  discrete|$'discrete\n') flag=--force_high_performance_gpu ;;
  *) fail 'Invalid saved GPU mode. Save it again in the plugin.' ;;
esac

# Prefer the current stock app and fall back to older installs. A candidate must
# contain the packaged runtime so a user-made shortcut is never launched.
apps=(
  '/Applications/DeepSeek Harness.app'
  '/Applications/DeepSeekHarness.app'
  '/Applications/DeepSeekHarnessIntel.app'
)
app=
bundle_id=
for candidate in "${apps[@]}"; do
  [[ -f "$candidate/Contents/Resources/app.asar" ]] || continue
  id=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$candidate/Contents/Info.plist" 2>/dev/null) || continue
  exe=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$candidate/Contents/Info.plist" 2>/dev/null) || continue
  [[ -n $id && -n $exe && -x "$candidate/Contents/MacOS/$exe" ]] || continue
  app=$candidate
  bundle_id=$id
  break
done
[[ -n $app ]] ||
  fail 'No stock DeepSeek Harness app was found in /Applications.'
case $bundle_id in
  com.deepseek.harness|com.deepseek.dsh|local.deepseek.harness.intel) ;;
  *) fail "Unexpected bundle identifier at $app." ;;
esac

# A read-only AppKit query matches by bundle ID without targeting an app with
# Apple Events (which can launch that app). Refuse to proceed if the check fails.
running=$(/usr/bin/osascript -l JavaScript -e '
  ObjC.import("AppKit");
  function run(argv) {
    return $.NSRunningApplication.runningApplicationsWithBundleIdentifier(argv[0]).count;
  }
' "$bundle_id") || fail 'Could not check whether DeepSeek Harness is running. Nothing was launched.'
case $running in
  0) ;;
  ''|*[!0-9]*) fail 'Could not check whether DeepSeek Harness is running. Nothing was launched.' ;;
  *) fail 'DeepSeek Harness is already running. Quit it with Cmd+Q, then run this launcher again.' ;;
esac

if [[ -n $flag ]]; then
  /usr/bin/open -a "$app" --args "$flag" || fail 'macOS could not open DeepSeek Harness.'
else
  /usr/bin/open -a "$app" || fail 'macOS could not open DeepSeek Harness.'
fi
