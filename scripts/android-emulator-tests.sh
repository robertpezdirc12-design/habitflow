#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../android"
log="${RUNNER_TEMP:-/tmp}/habitflow-emulator.log"
if ! ./gradlew --no-daemon --console=plain :app:connectedDebugAndroidTest > "$log" 2>&1; then
  grep -E -A 8 'FAILED|Exception|Error:|What went wrong:|AssertionError' "$log" | head -n 8 | sed 's/^/::error::/' || true
  tail -n 30 "$log"
  exit 1
fi
cat "$log"
