# ezdmb React

A local-first digital menu board built with React, TypeScript, Vite, and Capacitor for web, iOS, and Android. It is a port of the original PySide6 `ezdmb` desktop application.

## Features

- Full-window menu board with fixed-interval, scheduled, and no-rotation modes.
- Named content groups with daily, weekly, and dated 30-minute schedules.
- Images, text, video, PDF, and embeddable HTTP(S) web pages that can be added directly in configuration.
- Transactional ZIP bundle import/export, including imports from the Python app's `dmb_config.json` bundles.
- IndexedDB persistence for configuration and media blobs with no required server account.
- Offline PWA shell, browser wake lock, native screen orientation/status-bar control, native keep-awake, and file sharing through Capacitor.

## Development

Requirements: Node.js 22 or later and npm.

```sh
npm install
npm run dev
```

Useful checks:

```sh
npm test -- --run
npm run typecheck
npm run lint
npm run test:e2e
npm run build
```

Install the Playwright browser once before running browser tests:

```sh
npx playwright install chromium
```

## PWA

```sh
npm run build
npm run dev -- --host
```

The production build emits `dist/manifest.webmanifest`, `dist/sw.js`, and app icons. The service worker caches only the application shell and bundled assets; arbitrary remote menu pages are not cached.

## Capacitor

The checked-in `android/` and `ios/` projects target the same Vite `dist` output.

```sh
npm run cap:sync
npm run cap:android
npm run cap:ios
```

On Android, install a JDK and Android SDK/Studio before building with `android/gradlew assembleDebug`. iOS compilation requires macOS and Xcode.

The Capacitor adapter owns native display mode, app resume, keep-awake, filesystem, and sharing behavior. React feature components do not import mobile plugins directly.

## Media and persistence

Supported local formats are JPEG/PNG/GIF/BMP/ICO, TXT, MP4/M4V/MOV/AVI/MKV/WebM/WMV/MPEG/MPG/3GP, and PDF. Actual codec support depends on the browser or device.

PowerPoint files are intentionally rejected. Convert PPT/PPTX to PDF with PowerPoint or LibreOffice before importing; browser-only mobile conversion is not part of this port.

Media and configuration are kept in IndexedDB under the current origin. Clearing site/app data removes the local board. Export a ZIP bundle before changing browser origins, reinstalling, or moving to a new device.

Remote pages are displayed in a sandboxed iframe and may reject embedding through CSP or `X-Frame-Options`. URL bundle imports must use HTTP(S) and require the server to allow browser CORS access; local ZIP import remains available when that is blocked.

## Migrating from the Python application

Use the Python app's **Export Content Bundle**, then choose **Import ZIP** in React ezdmb. Existing absolute paths are converted to app-owned media records. Direct access to the Python app-data folder is not available from a browser origin, and React-generated archives are not guaranteed to re-import into the legacy Python app.
