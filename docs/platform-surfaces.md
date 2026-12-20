# Platform surfaces: shared web layer (v1)

## Implemented in this branch

HabitFlow remains a free, local-only PWA with no mandatory account or third-party
runtime dependencies. Android, iOS/iPadOS and Windows use the same web application.
The seven **in-app** surfaces are Tasks, History (28 days), Consistency (30 days),
Streak, Frequency (30 days), Target, and Month (current calendar month).
Month uses Monday-first alignment and distinguishes completed, partial, skipped,
unscheduled and future days with symbols as well as color. Actions remain today-only. They share category/status filters and an
optional focused layout. Preferences are saved and included in JSON backups.

A separate starred shortlist allows up to three active habits, without limiting the
number of habits in the app. The shortlist filter combines with category/status
filters and works in all seven views. Unpinning never deletes a habit or its logs.
Archived/deleted IDs are excluded; invalid or duplicate backup IDs are normalized.
The empty state explains how to return to all habits. Selection and filtering do
not record completion events.

The supplied TickTick, Habitify and HabitKit references inform these in-app features,
not claims of equivalent native integrations. Location reminders, cloud sync,
iOS Live Activities/Watch surfaces and native home-screen widgets are not implemented.
No competitor screenshots, branding or advertised awards are bundled into HabitFlow.

Direct actions are available on every surface: confirm/undo check and avoidance
habits, record quantity, restore a skipped habit, and start/pause a timer. A timer
uses the same stored session as the full habit card; the compact surface shows
remaining time, while the card shows elapsed time. Both reconcile on resume.

The platform guide explains installation and limitations. A native browser install
button appears only after `beforeinstallprompt`. Selecting iPhone/Android/Windows
changes instructions, not the actual platform or capability detection. An accepted
prompt is not reported as installed until the browser signals it.

The web manifest provides four shortcuts on browsers that expose them:
- `/?view=today&focus=1`: focused Tasks surface, all categories/statuses;
- `/?view=calendar`: calendar and diary;
- `/?view=stats`: statistics;
- `/?view=pomodoro`: open the standalone focus timer without starting it.

Shortcuts only navigate; URL parameters cannot complete habits or start timers.
The cached app shell supports these navigation URLs offline after preparation.
Orientation is not locked; safe-area spacing is included for installed use.

## Read-only snapshot contract

`getTodaySurfaceSnapshot()` in `index.html` produces a fresh detached object:

- `schemaVersion: 1`
- `date`: local calendar day, `YYYY-MM-DD`
- `generatedAt`: epoch milliseconds
- `capabilities`: `inAppActions: true`, `nativeWidgets: false`,
  `healthSync: false`, `backgroundAlarms: false`
- `habits`: active habits only, each containing identity, category, kind,
  today's status/quantity/target/progress, current streak, 30 daily statuses,
  weekday counts, consistency, timer state and allowed action names.

Notes, reflections, notification preferences and the full raw log are deliberately
excluded. This snapshot is not uploaded, exported, or stored in the service worker.
No HTTP endpoint, message bridge or global native object is installed.

Statuses: `pending`, `done`, `skipped`, `rest`, `weekly-met`.
Before creation or outside the schedule, history cells are `rest`; skipped days
are excluded from consistency/frequency denominators. For flexible weekly goals,
these metrics describe daily activity rather than weekly goal attainment.

## Validated action boundary

`applySurfaceAction({id, date, type, value?})` accepts:
- `complete`, `clear`: explicit check/avoidance transitions (not a blind toggle);
- `quantity`: finite numeric input between zero and the existing maximum;
- `restore`: restore a skipped day;
- `start`, `pause`: call the same `runTimerAction` used by full cards.

The handler checks the local date, current habit, archive/schedule/weekly state and
allowed action list before writing. Stale-day and repeated complete/start actions
are rejected instead of inadvertently undoing work. Empty/invalid quantities are
rejected. Overnight reconciliation refreshes the surfaces even without an active
timer. This is an in-process action contract, **not** a secure cross-app transport.

## Not implemented / next native work

An initial Android development host and user-selected document export adapter now
exist; see [Android development](android-development.md). GitHub CI debug builds,
JVM/lint and API 35 emulator host/WebView lifecycle checks have passed;
physical-device and document-picker validation are still pending.
see `android-development.md` for the exact verified commit and artifacts. Native widgets and their shared storage remain
future work.

Do not label in-app cards as operating-system widgets. The following require real
native projects and testing; installation of the PWA alone does not provide them:

| Platform | Additional work |
| --- | --- |
| Android | Native shell and durable shared storage; AppWidget/Glance provider; explicit action intents; lifecycle/background reconciliation; Health Connect consent and data mapping |
| iPhone/iPad | Native iOS host and App Group storage; WidgetKit/App Intents; ActivityKit for Live Activities; HealthKit consent; signing and physical-device testing |
| Windows | Decide between PWA-only distribution and a packaged Windows application; evaluate Widgets SDK and signing independently |
| Watches | Dedicated watchOS/Wear OS apps and a deliberate data exchange strategy |

Native widgets cannot read a browser's localStorage directly. A future adapter must
migrate/bridge the existing data without loss, authenticate its action channel,
handle concurrent writes and stale revisions, and keep permissions explicit.
Native renderers must consume the snapshot contract rather than duplicating streak
logic. None of this is presented as working functionality in the web UI.

All current features remain free. Store accounts, code signing and any future cloud
service may have operating costs; they are not promised to be free.

## Validation

`npm run test:all` covers existing regressions plus snapshot isolation, preference
migration, invalid/stale actions, direct quantities, timers across reload, category
filters, all six renderers, focus mode, platform help, offline shortcut navigation
and automated accessibility scans. Installation UI is tested in Chromium; this does
not validate native Safari/Windows installation prompts or physical phone behavior.

## Consent-based PWA updates

From shell v14 onward a newly installed service worker waits rather than activating
immediately. The page offers **Posodobi** / **Pozneje**. Updating requires a second
confirmation that unsaved editor input will be lost. Saved localStorage is not
cleared. Reflection autosave is flushed before the requested reload. An activation
from another tab offers a notice but never reloads this tab automatically.

The real Chromium service-worker update test covers a waiting worker, preservation
of an open editor draft until consent, cancelled/deferred updates, explicit reload,
and retained saved logs on both online and offline reload. Native Android skips this
PWA mechanism and still requires installation of a new APK. An already-open page
from an older version must be reopened once to receive this new update UI.
