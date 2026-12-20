# HabitFlow

HabitFlow is a Slovenian-language, offline-capable habit tracker PWA. It stores data locally in the browser; there is currently no cloud sync or native OS widget support.

## Features

- Daily, weekly, or custom weekday schedules, including skippable days that preserve streaks.
- Quantity goals, per-habit notes, progress details, completion history, statistics, and private daily mood reflections.
- Shared and per-habit reminders. Browser notifications require permission and HabitFlow to be open.
- Editable starter packs, categories, search, and sorting by completion, name, or streak.
- Habit archiving that retains history, with the option to restore archived habits later.
- JSON backups for complete data portability, plus CSV export of habit activity for spreadsheets.
- Light and dark themes; installable as a PWA and available offline after the first visit.

## Run locally

Requires Node.js 22.22+ (for the test tooling); the app has no third-party runtime dependencies.
Run `npm ci` before running tests.

```sh
npm run build
```

This generates the static site in `dist/`. Serve `dist/` with a local static HTTP server for a preview. Use HTTPS when deploying so install and service-worker features work.

Run the regression tests with:

```sh
npm test
```

## Data export and backup

- **CSV activity export:** use the chart button in the app header. It exports recorded habit dates, completion/skipped status, quantities, notes, schedules, and archive information in a spreadsheet-friendly UTF-8 CSV file. Entries with no recorded activity are omitted.
- **JSON backup:** use the download button to export habits, logs, notes, skips, reflections, theme, and reminder settings. Use the upload button to restore a backup. Before importing, HabitFlow previews it and lets you replace all local data or merge it. During a merge, existing local records take precedence for matching habits and dates; missing records are added. Backup files are limited to 10 MB. Notification permission remains controlled by each browser and is not transferred in a backup.

Because app data is stored only in the current browser, keep a JSON backup if you want to move data to another device or protect it from browser storage being cleared.

## Deploy

For a static hosting provider, use:

- Build command: `npm run build`
- Output directory: `dist`

## Privacy and credentials

HabitFlow does not currently require a backend or API credentials. Do not commit API keys, database passwords, `.env` files, or access tokens.


## Mobile views and habit types

The existing list is retained. Select **Krogi napredka** for a two-column ring view,
or **Aurora** for a gradient background. Preferences are local and included in JSON backups.
Icons on habit cards use an inline SVG set, without external assets.

The habit editor includes a searchable catalog, a preview, and four explicit types:
check, quantity, timer, and avoidance. Avoidance requires manual confirmation of a
successful day; it never marks an untouched day successful automatically.
Timer goals are in minutes (up to 1440). Start/pause/resume persists locally, including
across reloads. Elapsed time uses wall-clock timestamps, stops at the goal or local
midnight, and is reconciled when the app is active again. Pausing stores duration;
resetting the clock does not erase previously recorded progress. There is no alarm
while the app is closed. Manual duration entries remain available.
Changing habit type preserves raw history but can change its interpretation; the editor warns before this change.

## Expanded insights

Choose 7, 30, 90, 365 days, or all time (bounded to 100 years), and filter by habit.
The new graphs show daily completion percentage, weekday completion rates, and
completion hours. Rest/skipped days and days before creation are excluded.
For flexible weekly goals, these graphs describe daily activity, not weekly-goal
attainment. Existing streak and weekly-goal calculations are unchanged.
Completion hours are collected for new same-day confirmations only; old data and
backdated entries do not receive invented timestamps. Timer completion time is the
time the app detects the reached goal. Download a PNG summary using the button in
Statistics; this does not publish or send it anywhere.

HealthKit/Apple Health, cloud sync, native widgets, and closed-app notifications
are not implemented. Health-related catalog entries use manual recording.

## Source and regression checks

`index.html` is the canonical source. `build.js` now copies it directly into `dist/`,
so edits cannot be lost by publishing the older compressed `index.part*` snapshots.
Those legacy snapshots are retained but no longer used by the build.
Tests cover existing archive/CSV behavior and new DOM interactions, data migration,
timer persistence/midnight boundaries, and statistics. DOM tests use jsdom; canvas
is stubbed, so they do not verify visual layout, actual PNG rendering, or native PWA behavior.


## Real-browser tests

```sh
npm ci
npm run test:all
```

- `npm test`: unit and jsdom regression tests.
- `npm run test:browser`: rebuilds the app, serves it on an ephemeral loopback port,
  and exercises the UI in headless Chromium with Playwright. The server and browser
  shut down after the run. Tests use isolated, synthetic data, not a production account.
- Browser coverage: all four habit types, ring/list views, quantity input, timer
  reload/pause/completion, note editing, statistics PNG download (real canvas), JSON
  export/import, history/reflections, archive/restore, keyboard focus containment,
  offline reload through the service worker, and layouts at 320/390/768/1440 px.
- axe scans WCAG A/AA rules on empty, populated, statistics, editor, calendar and
  detail screens in the tested themes. Passing scans are not a complete accessibility audit.
- Timer tests accelerate elapsed time by adjusting a synthetic session timestamp;
  they do not wait three real minutes or test a phone's OS background suspension.

The Linux browser and shared libraries come from the pinned npm lockfile
(`@sparticuz/chromium`), so no system package manager is required. The first run also
fetches the Noto Color Emoji v2.047 font from the GitHub API into `.cache/browser-fonts`
(SIL Open Font License; upstream: https://github.com/googlefonts/noto-emoji).
Subsequent runs reuse it. No browser binaries or fonts are added to Git or the app.
For another platform, set `CHROMIUM_EXECUTABLE_PATH` to an installed Chromium binary;
that skips the bundled Linux browser/library/font setup.

Screenshots, downloaded test files and `report.json` are in `.cache/browser-tests/`
(ignored by Git). These are inspection artifacts, not baseline screenshot-diff tests.
Tests retain normal web security checks; only the OS sandbox is disabled for this
isolated container. Do not use this test browser to browse untrusted sites.

Remaining manual coverage: Safari/WebKit and Firefox, physical iOS/Android devices,
PWA installation prompts, push/notification permissions on real devices, screen-reader
usability and full visual/accessibility review. A Chromium mobile viewport is not an iPhone emulator.

## Today surfaces and platform installation

The top panel **Danes na dlani** offers six in-app views (tasks, history,
consistency, streaks, frequency and targets), category/status filters and a focused
layout. Confirm habits, enter quantities and start/pause timers directly there.
Preferences are included in JSON backups. The original list, rings, calendar and
statistics remain available when exiting focus mode.

Use the install icon for Android, iPhone/iPad, Windows and other browser instructions.
The browser's install action is offered only when available. The manifest adds
Today, Calendar, Statistics and Pomodoro launch shortcuts; support depends on the browser.
The UI clearly distinguishes local/offline operation from cloud synchronization.

These are **in-app surfaces**, not Android/iOS/Windows system widgets. Native widgets,
HealthKit/Health Connect, Live Activities and watches remain unimplemented. The
shared snapshot/action boundary and next native requirements are documented in
[`docs/platform-surfaces.md`](docs/platform-surfaces.md).

Browser tests now use Node's system CA store in addition to its bundled roots, so
managed-network certificates work without disabling TLS verification. Use Node
22.22+ for the complete test suite.

## Android development project

An initial Capacitor Android host now lives in `android/` and reuses the canonical
web app. `npm run android:sync` builds/copies the app; `npm run android:doctor`
checks local prerequisites; `npm run android:open` opens Android Studio.
A native document-picker export adapter is included for JSON/CSV/PNG.

**A debug APK has been compiled and smoke-tested on an API 35 emulator.**
The verified run passed JVM tests, lint, APK compilation and native WebView/activity
recreation tests. It is not a released or physical-device-validated app. System
document-picker and broader lifecycle checks are still required. No native
widget or health integration is implemented. See
[`docs/android-development.md`](docs/android-development.md) for build, migration,
privacy and release gates. The web PWA still has no third-party runtime dependency;
Capacitor dependencies apply only to native packaging.

## Standalone Pomodoro focus sessions

Open **Fokus · Pomodoro** below the Today cards, or use `/?view=pomodoro`.
Choose 25/5 or 50/10 minutes, start/pause/resume, and explicitly prepare/start the
next phase. A saved deadline reconciles elapsed time after reload or suspension;
it does not run an OS background alarm or automatically complete habits.
JSON exports pause the portable session; merging retains the local session.
The global data reset clears it. Changes to the system clock can affect timing.

Validation and remaining release gates: [`docs/release-readiness.md`](docs/release-readiness.md).
