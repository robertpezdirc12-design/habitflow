# HabitFlow

HabitFlow is a Slovenian, offline-capable habit tracker PWA. Habit data is stored locally in the browser; this project does not currently include cloud sync or native OS widgets.

## Build

Requires Node.js.

```sh
npm run build
```

This generates the static site in `dist/`.

## Deploy

For a static hosting provider, use:

- Build command: `npm run build`
- Output directory: `dist`

Serve the site over HTTPS so install and service-worker features work. For a local quick preview, serve the contents of `dist/` with a static HTTP server.

## Privacy and credentials

Do not commit API keys, database passwords, `.env` files, or access tokens. No backend credentials are needed to build or run the current PWA.
