# Release readiness — current working branch

## Web features implemented

- Existing habit logging, quantity/timer/avoidance habits, diary, calendar and statistics.
- Seven Today surfaces, including a current-month heat map; a three-habit shortlist
  limits only the focused selection, not the habit collection.
- Standalone Pomodoro with 25/5 and 50/10 presets, explicit phase starts, pause,
  resume, reset confirmation and deadline-based reconciliation after reopening.
- Pomodoro never credits habit logs. No sound, push notification or automatic
  background phase cycling is promised. Wall-clock adjustments can change timing.
- Runtime persists locally. Portable JSON export pauses the focus session; import
  also pauses any incoming running session. Merge retains the local session.
- Offline PWA shell, install guidance and four navigation-only launch shortcuts.

## Automated checks

Run `npm run test:all`: Node/jsdom tests and Chromium interaction/accessibility
checks. The browser suite checks focus timer resume, phase transitions, no habit
credit, narrow viewports and offline shortcut launch. These checks are not Safari,
physical-device, background execution or app-store certification.

Run `npm run android:sync` to refresh bundled assets. This is NOT an APK build.

## Before production web release

- Review the branch diff and release scope; merge/deploy is a separate operation.
- Manually test on iPhone Safari and Android Chrome, including installed PWA use,
  backup replacement/merge and resuming after prolonged device suspension.
- Confirm old data and custom schedules remain correct using a real backup copy.
- Check offline refresh after a deployment and preserve a backup before migration.

## Native release blockers

- JVM tests, lint and debug/instrumentation APK compilation passed in GitHub
  Actions run 50651406215 for commit `9da9a56` (Java 21 / Android SDK 36).
- API 35 emulator host/WebView/activity-recreation tests passed in run
  50653599058 for commit `88354df`. Physical-device testing is still outstanding.
- Real JSON document-picker cancellation and retry passed on API 35 in run
  50655592705 (`b5dfc08`).
- Local Downloads JSON/CSV/PNG byte verification and JSON replacement-import
  roundtrip passed on API 35 for `ba45c5f` in runs 50657591092 and 50657595945.
- Force-stop/cold-restart habit persistence and running Pomodoro deadline passed
  on API 35 for `ed234bf` in run 50661622776 (separate seed and verify invocations).
- Exercise external storage providers, native merge-import, storage-full errors,
  Back navigation outside the picker, safe areas, process death during file operations and API 24
  compatibility; the smoke suite does not cover these.
- Native system widgets require a shared persistent data layer and explicit,
  tested update/action handling; current web localStorage is not that bridge.
- iOS native host/widgets, Live Activities, Watch/health integrations, geofencing,
  system alarms and cross-device sync are not implemented.
- Do not advertise screenshots of web cards as native system widgets.

The web work is useful independently of those native milestones; neither branch
commits nor Capacitor sync change production by themselves.

Manual phone steps: [Slovenian checklist](android-phone-checklist.sl.md).
