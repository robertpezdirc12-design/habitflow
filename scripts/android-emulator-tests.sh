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
        lines = [failure.get('message', 'Instrumentation test failed')]
        lines += [line.strip() for line in (failure.text or '').splitlines() if 'app.habitflow.mobile.' in line]
        for line in lines[:4]:
            print('::error::' + line.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A'))
REPORT
  grep -E -A 8 'FAILED|Exception|Error:|What went wrong:|AssertionError' "$log" | head -n 8 | sed 's/^/::error::/' || true
  tail -n 30 "$log"
  exit 1
fi
cat "$log"
