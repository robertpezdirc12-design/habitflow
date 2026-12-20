# HabitFlow

HabitFlow is a Slovenian, offline-capable habit tracker PWA. It supports daily, weekly, and custom weekday schedules, quantity-based goals, skippable days that preserve streaks, per-habit notes and progress details, private daily mood reflections, and both shared and per-habit reminder times (notifications require the app to be open). New users can start with editable starter packs for a morning routine, wellbeing, or learning and focus. Habits can be archived without deleting their history, restored later, and grouped into categories such as health, learning, work, or home, then filtered alongside search. The today view also supports sorting by completion status, name, or current streak. Habit data is stored locally in the browser; this project does not currently include cloud sync or native OS widgets.

## Build

Requires Node.js.

```sh
npm run build
```

This generates the static site in `dist/`. Run `npm test` to verify archive history and backup-merge behavior.

## Data backup

Use the download and upload buttons in the app header to export or restore a versioned JSON backup. The backup includes shared and per-habit reminder times and the shared enabled setting, but notification permission itself remains controlled by each browser. Before importing, HabitFlow previews the backup and lets you replace all local data or merge it. During a merge, existing local records take precedence for matching habits and dates; missing records are added. Backup files are limited to 10 MB.

## Deploy

For a static hosting provider, use:

- Build command: `npm run build`
- Output directory: `dist`

Serve the site over HTTPS so install and service-worker features work. For a local quick preview, serve the contents of `dist/` with a static HTTP server.

## Privacy and credentials

Do not commit API keys, database passwords, `.env` files, or access tokens. No backend credentials are needed to build or run the current PWA.
