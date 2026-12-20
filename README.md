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

Requires Node.js; the project has no third-party runtime dependencies.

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
