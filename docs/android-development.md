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
- JVM export-rule tests passed in GitHub Actions; the device host-configuration
  test compiled but has NOT been executed on a device/emulator.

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
runner; device/emulator tests have not been run.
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

1. Keep the CI JVM/lint/APK build green; execute instrumentation tests on an emulator
   or device (not yet done).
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

This workflow compiles instrumentation tests but does NOT run them on an emulator.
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
