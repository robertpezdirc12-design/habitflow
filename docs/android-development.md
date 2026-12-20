# Android development host — not a released APK

## Current status

This repository now contains a Capacitor 8 Android project that bundles the existing
HabitFlow web app. It is a development foundation, not a verified native release.
The PWA remains independently deployable to Vercel; no Capacitor runtime is loaded
in the normal website. Capacitor 8.7.1 is pinned consistently across CLI/core/Android
and supports this project's Node 22 environment.

Implemented source:
- Android host in `android/`, app ID `app.habitflow.mobile`, current source minimum
  SDK 24, target/compile SDK 36, Java 21;
- local bundled `dist/` assets, no remote development URL or navigation allowlist;
- no mixed cleartext content or WebView debugging, automatic Android cloud backup
  disabled, no broad storage/health/notification permissions requested;
- branded launcher/adaptive icons derived from the existing HabitFlow PNG;
- native `HabitFiles` plugin for JSON/CSV/PNG export using Android's
  `ACTION_CREATE_DOCUMENT` chooser, explicit cancellation, 10 MB file limit;
- shared web export helper selects the native plugin only inside Android;
- native host skips service-worker registration (assets are already bundled), and
  shows appropriate installation/offline help;
- JVM export-rule tests passed in GitHub Actions. Host configuration and WebView
  lifecycle instrumentation tests also passed on the API 35 emulator.

No AppWidget/Glance widget, native shared habit database, background service,
notification actions, Health Connect or native timer alarm exists yet. The existing
read-only surface contract is not silently exposed to Android components.

## Tooling and reproducible steps

Install Android Studio with Android SDK Platform 36, platform tools and compatible
build tools, plus JDK 21. Set `ANDROID_HOME` (and `JAVA_HOME` if needed).

```sh
npm ci
npm run test:all
npm run android:sync
npm run android:doctor
npm run android:open
```

Or, on a machine with the prerequisites:

```sh
cd android
./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:assembleDebugAndroidTest
# Start a compatible emulator or connect a device, then:
./gradlew :app:connectedDebugAndroidTest
```

On Windows use `gradlew.bat`. The Gradle wrapper needs access to its distribution,
Google Maven and Maven Central. Java and the Android SDK are currently missing
from this local workspace. Native compilation and JVM tests passed on the GitHub
runner. API 35 emulator smoke tests passed; physical-device checks remain.
The doctor deliberately fails when prerequisites are missing; it is not a
compilation test.

`android:sync` always runs the canonical web build first. Copied assets and generated
Capacitor metadata are ignored by Git; do not commit a stale copy of `index.html` in
Android assets. APK/AAB output, signing keys, SDK paths and IDE state are ignored.

## Data and migration

The installed app's localStorage is separate from the browser/PWA. Installing the
Android host DOES NOT move or synchronize existing user data. Before switching,
export the browser's JSON backup and import it inside the native app through the
existing file chooser and preview/merge flow. Device validation of this path is
required before recommending migration. Do not uninstall the old app/browser data
until an export/import roundtrip is verified.

The native exporter lets the user choose a storage provider/location; no file is
silently uploaded or written to shared storage. A provider selected by the user
might itself be cloud-backed. Interrupted exports may leave an incomplete document;
retry under a new filename. Process death during the system picker is not recovered
automatically. This behavior requires device testing and is not asserted by mocks.

## Release gates / remaining work

1. Keep CI JVM/lint/APK and API 35 emulator smoke tests green; expand coverage to
   API 24 and a physical device before native release.
2. On API 24 and a current device, verify startup, safe areas, Back button,
   rotation, storage persistence, background/resume and timers across midnight.
3. Verify JSON/CSV/PNG export, cancellation, provider errors, large files and
   existing JSON imports; verify a backup roundtrip before migrating real data.
4. Confirm permissions and external-link handling; test offline cold launch.
5. Select the permanent app ID before distribution, increment versions and keep
   signing credentials outside Git/chat. No release signing or store upload is
   configured.
6. Only then add durable native shared storage and an actual AppWidget action
   adapter. Native widgets cannot access browser localStorage directly.

The npm test suite covers config/source assertions and mocked JavaScript bridge
behavior, not Java compilation or a working document picker on Android. Chromium
browser regressions continue to cover the unchanged web download path.

## GitHub build verification

`.github/workflows/validate.yml` runs web tests and a separate Android build on
pushes to `main`/`arena/**` and pull requests to `main`. It provisions Java 21,
Android API 36 and build-tools 36.0.0, refreshes canonical web assets, runs JVM
tests and lint, and compiles both debug and instrumentation APKs. All third-party
actions are pinned to commit SHAs; jobs have read-only repository permissions.

A successful Android job uploads `habitflow-debug-<commit>` for seven days.
Download it from the matching GitHub Actions run, unzip and install only on a test
Android device. It is debug-signed, not a Play Store release. CI debug keys can
change between runs, so upgrades may fail; **export your data before uninstalling**.
A downloaded APK is not published automatically and does not update the PWA.
Reports are separate artifacts. Failed jobs must be investigated before using an APK.

The dependent `android-emulator` job runs instrumentation on an API 35 x86_64
Google APIs emulator using KVM. It has a 25-minute timeout and uploads reports.
A green run confirms only its named checks, not native document-picker operation,
background behavior or physical-device compatibility. GitHub Actions must be enabled
and have available runner quota; workflow source alone is not evidence of a build.

### Verified build evidence

[Run 50651406215](https://github.com/robertpezdirc12-design/habitflow/actions/runs/50651406215)
passed for commit `9da9a56fe0b1280bd6c9ca6043c9c7999ecee2e9`:
- web unit and Chromium browser checks;
- `:app:testDebugUnitTest` and `:app:lintDebug`;
- `:app:assembleDebug` and `:app:assembleDebugAndroidTest`.

The `habitflow-debug-9da9a56fe0b1280bd6c9ca6043c9c7999ecee2e9` artifact
contains the test APK (artifact ID `17376112721`, seven-day retention). The reports
are separate artifacts in that run. Later commits need their own successful run;
this evidence does not certify later source changes or real-device behavior.

### Verified emulator evidence

[Run 50653599058](https://github.com/robertpezdirc12-design/habitflow/actions/runs/50653599058)
passed for commit `88354df6e9bf2d2ab66ea1881f866e4590ba9f29`, including web checks,
JVM/lint/APK build and `:app:connectedDebugAndroidTest` on the API 35 emulator.
The run contains the matching debug APK and `android-emulator-reports-<commit>`.

The instrumentation suite checks package identity, disabled backup, bundled HTML,
and the actual Capacitor WebView. It invokes web UI event handlers to create and
complete a habit, pauses a focus session, recreates the Android activity and checks
that saved data and the file-plugin registration remain available. It preserves
and restores the original JSON around the test, but **run on disposable test data**.
It is not a physical touch, force-stop/process-death, system document-picker,
permission-dialog, backup-import or full accessibility test. Test-only synthetic
habits are not added to the production site.

### Native document-picker cancellation coverage

[Run 50655592705](https://github.com/robertpezdirc12-design/habitflow/actions/runs/50655592705)
passed for `b5dfc082ff6f763b54a800d7ee16e4668e85e4d2`, including the API 35
`DocumentPickerTest`, JVM/lint/build checks and web tests (44 Node tests and 23
Chromium checks).

The export helper now uses the native-injected `Capacitor.Plugins.HabitFiles`
when present. The bundled native bridge does not expose the core JavaScript
`registerPlugin` helper, so requiring that helper prevented native exports.
A fallback still supports environments which do supply it; the regular browser
path remains unchanged.

The new instrumentation test invokes JSON export through the real WebView/native
bridge and uses UI Automator to detect the real Android DocumentsUI and press Back.
It verifies two consecutive cancelled exports, the cancellation result/message,
and unchanged persisted JSON. No Intent or native export plugin is mocked.

This is **not** successful-file-write coverage. JSON/CSV/PNG bytes, import roundtrips,
external providers, storage errors and picker process-death recovery remain release
gates. Existing lifecycle tests and physical-device limitations still apply.

### Verified Downloads write and JSON import roundtrip

For `ba45c5faea3993d0e64a8a7462016a1de1da932b`, both
[push run 50657591092](https://github.com/robertpezdirc12-design/habitflow/actions/runs/50657591092)
and [PR run 50657595945](https://github.com/robertpezdirc12-design/habitflow/actions/runs/50657595945)
finished successfully. The push run required one rerun of its failed web job; the
PR web job passed independently. The original web-job failure was not diagnosed,
so this is not a claim that an intermittent CI issue was fixed.

`DocumentRoundTripTest` on the API 35 emulator now verifies:
- real DocumentsUI Save to the local Downloads provider for JSON, CSV and PNG;
- byte-for-byte equality with the original payload, including Unicode JSON/CSV;
- a real tap on the import button (the file input needs user activation), selecting
  the exported JSON through DocumentsUI and receiving the existing import preview;
- no data replacement until the confirmation button is clicked;
- restored habit name/completion and persistence after Android activity recreation.

Only uniquely named `habitflow-ci-<timestamp>` files created by this test are deleted.
The test restores its original JSON snapshot; nevertheless run it only with
**disposable emulator data**. Shell read access is used by the instrumentation
harness to verify file bytes; no broad storage permission was added to the app.
The PNG fixture tests binary transport, not Canvas image rendering.

This closes local Downloads write/JSON replacement-import coverage on API 35,
not external/cloud providers, native merge-import, storage-full errors, picker
process death, API 24 or physical-device compatibility. Previous evidence sections
above describe the narrower coverage of their historical commits.

### Verified force-stop and cold restart

[Run 50661622776](https://github.com/robertpezdirc12-design/habitflow/actions/runs/50661622776)
passed for `ed234bf0f4d515a9e351a020e12333daa7e282a1`, including web, JVM/lint/build,
the existing API 35 device suite and the separate force-stop scenario.

`ProcessRestartTest` is deliberately skipped in the ordinary connected suite: a
test cannot kill its own instrumentation process and then continue. The CI script
reinstalls the just-built app/test APKs after Gradle cleanup, runs a `seed` phase,
starts the app, verifies that it has a PID, calls `am force-stop`, verifies there is
no remaining process, and invokes the `verify` phase in a fresh process. Both phases
must report `OK (1 test)`; shell exit status alone is not accepted as success.

The scenario verifies a completed synthetic habit plus an unchanged running
Pomodoro deadline and reduced remaining time after restart. Original JSON is saved
in test-only preferences and restored alongside live state on successful verification.
If a phase fails, discard/reset the disposable emulator before retrying. The script
and tests are not intended for a personal phone containing real data.

This is not background execution or alarm coverage, nor force-stop during a document
picker/write/import. Those cases, storage errors, minimum-API and physical devices
remain separate gates. A [Slovenian phone checklist](android-phone-checklist.sl.md)
provides the next manual steps.
