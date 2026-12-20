#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../android"
log="${RUNNER_TEMP:-/tmp}/habitflow-emulator.log"
if ! ./gradlew --no-daemon --console=plain :app:connectedDebugAndroidTest > "$log" 2>&1; then
  python3 - <<'REPORT'
from pathlib import Path
import xml.etree.ElementTree as ET
for path in Path('app/build/outputs/androidTest-results').rglob('*.xml'):
    try:
        root = ET.parse(path).getroot()
    except ET.ParseError:
        continue
    for failure in root.iter('failure'):
        lines = [failure.get('message') or (failure.text or 'Instrumentation test failed').splitlines()[0]]
        lines += [line.strip() for line in (failure.text or '').splitlines() if 'app.habitflow.mobile.' in line]
        for line in lines[:4]:
            print('::error::' + line.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A'))
REPORT
  grep -E -A 8 'FAILED|Exception|Error:|What went wrong:|AssertionError' "$log" | head -n 8 | sed 's/^/::error::/' || true
  tail -n 30 "$log"
  exit 1
fi
cat "$log"

# These invocations use an explicitly named test and disposable emulator state.
# am instrument may exit zero even when JUnit fails, so also require its OK summary.
run_restart_phase() {
  local phase="$1"
  local phase_log="${RUNNER_TEMP:-/tmp}/habitflow-restart-${phase}.log"
  if ! adb shell am instrument -w -r \
      -e class app.habitflow.mobile.ProcessRestartTest \
      -e habitflowPhase "$phase" \
      app.habitflow.mobile.test/androidx.test.runner.AndroidJUnitRunner > "$phase_log" 2>&1; then
    head -n 8 "$phase_log" | sed 's/^/::error::/'
    exit 1
  fi
  cat "$phase_log" >> "$log"
  if ! grep -Eq '^OK \(1 test\)' "$phase_log"; then
    echo "::error::Restart ${phase} phase did not pass its JUnit assertion."
    grep -E 'Exception|AssertionError|expected:|but was:' "$phase_log" | head -n 4 | sed 's/^/::error::/' || true
    tail -n 4 "$phase_log" | sed 's/^/::error::/'
    exit 1
  fi
}
# Gradle/UTP may uninstall instrumentation packages after the connected suite.
# Reinstall the same just-built APKs before invoking the runner directly.
adb install -r -t app/build/outputs/apk/debug/app-debug.apk >> "$log"
adb install -r -t app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk >> "$log"
run_restart_phase seed
adb shell am start -W -n app.habitflow.mobile/.MainActivity >> "$log"
before_pid="$(adb shell pidof app.habitflow.mobile | tr -d '\r')"
if [ -z "$before_pid" ]; then
  echo '::error::HabitFlow was not running before the force-stop test.'
  exit 1
fi
adb shell am force-stop app.habitflow.mobile
after_pid="$(adb shell pidof app.habitflow.mobile | tr -d '\r' || true)"
if [ -n "$after_pid" ]; then
  echo '::error::HabitFlow still has a process after force-stop.'
  exit 1
fi
printf '\nVerified force-stop: running PID %s -> no process\n' "$before_pid" | tee -a "$log"
run_restart_phase verify
printf 'Restart verification passed: saved habit and running Pomodoro deadline restored.\n' | tee -a "$log"
