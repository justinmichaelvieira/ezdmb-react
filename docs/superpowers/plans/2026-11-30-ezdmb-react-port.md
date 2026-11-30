# ezdmb React Port Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a tested React/TypeScript digital menu board PWA with Capacitor iOS and Android shells, preserving the usable behavior of the PySide6 source application.

**Architecture:** A shared React application owns typed configuration, schedule selection, IndexedDB media storage, board rendering, and ZIP bundles. Capacitor is limited to thin platform adapters for lifecycle, orientation/status bars, wake lock, filesystem, and sharing; browser behavior remains fully runnable and testable.

**Tech Stack:** React, TypeScript, Vite, React Router, Vitest, Testing Library, Playwright, `idb`, `fflate`, `pdfjs-dist`, PWA service worker, Capacitor core and mobile platforms/plugins.

**Spec:** `docs/superpowers/specs/2026-11-30-ezdmb-react-port-design.md`

## Global Constraints

- Use one React/TypeScript codebase for web, PWA, iOS, and Android; do not add Electron in this port.
- Migrate desktop data only through explicit local/URL bundle import; do not claim direct access to the PySide app-data folder.
- Persist media blobs and configuration separately in IndexedDB and perform bundle imports transactionally.
- Support `interval`, `schedule`, and `none`; default to interval at 15 seconds with a 1–1800 second range.
- Schedule blocks are 30-minute aligned, same-day, and may end at `24:00`; split cross-midnight intent across dates.
- Preserve active schedule output by holding the last rendered item outside blocks and when an item fails.
- Images fill the canvas; text is escaped; video attempts platform audio behavior; PowerPoint files are rejected with PDF-conversion guidance.
- Protect ZIP imports against traversal, duplicate basenames, unsupported files, excessive counts, and excessive uncompressed size.
- All React components must be keyboard-accessible and responsive; touch targets are at least 44px on mobile.

## Review Focus

- A browser resumes after a long suspension: the board immediately recalculates the current schedule and does not replay stale rotation state. Add a visibility/resume test in the rotation task.
- An empty, fully missing, or unsupported board must remain usable: render a clear empty/error state and do not clear the last successful frame when one exists. Add renderer tests in the board task.
- IndexedDB quota or eviction failures must preserve the prior configuration and surface a visible storage error. Add a transaction rollback test in the storage task.
- Malicious or ambiguous bundles must not replace valid local data: reject traversal, duplicate basenames, invalid config, and declared-size overflow before commit. Add archive tests in the bundle task.
- Mobile autoplay/audio/fullscreen restrictions vary: require an explicit resume/enable path and verify native/web adapters degrade without crashing. Add component and adapter tests in the board/Capacitor tasks.

---

## File Structure

- Project/tooling: `package.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `tsconfig*.json`, `eslint.config.js`, `index.html`.
- Domain contracts and pure logic: `src/domain/config.ts`, `src/domain/schedule.ts`, `src/domain/rotation.ts`, `src/domain/media.ts` with adjacent tests.
- Persistence: `src/services/storage/database.ts`, `src/services/storage/configRepository.ts`, `src/services/storage/mediaRepository.ts`, `src/services/storage/appRepository.ts` with adjacent tests.
- Platform: `src/services/platform/platform.ts`, web/native implementations, and `src/services/platform/usePlatformLifecycle.ts`.
- Bundles: `src/services/bundle/archive.ts`, `src/services/bundle/legacyConfig.ts`, `src/services/bundle/download.ts` with fixtures and tests.
- App state: `src/app/App.tsx`, `src/app/AppProvider.tsx`, `src/app/routes.tsx`, `src/app/useAppController.ts`.
- Board: `src/features/board/BoardPage.tsx`, renderer components, `useRotation.ts`, error/empty states.
- Configuration: `src/features/configuration/ConfigurationPage.tsx`, `ContentPanel.tsx`, `GroupPanel.tsx`, `SchedulePanel.tsx`, `ModePanel.tsx`, and test files.
- Styling/PWA: `src/styles/*`, `public/manifest.webmanifest`, `public/icons/*`, `vite.config.ts` PWA plugin settings.
- Capacitor: `capacitor.config.ts`, generated `android/` and `ios/` shell projects, with only generated/synchronization changes after app code.

### Task 1: Initialize the React and test toolchain

**Files:**
- Create: `package.json`, `package-lock.json`, `index.html`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`
- Create: `src/main.tsx`, `src/app/App.tsx`, `src/app/App.test.tsx`, `src/test/setup.ts`, `src/styles/global.css`
- Create: `.gitignore`, `README.md`

**Interfaces:**
- Produces: a `React` app that renders an `ezdmb` title, scripts for `dev`, `build`, `typecheck`, `lint`, `test`, and `test:e2e`, and a verified Vitest setup.

- [ ] **Step 1: Create the package/tooling manifest and minimal app as one scaffold**
- [ ] **Step 2: Install dependencies with `npm install`**
- [ ] **Step 3: Add `App.test.tsx` asserting the `ezdmb` application heading is rendered**
- [ ] **Step 4: Run `npm test -- --run src/app/App.test.tsx` and verify it fails before `App.tsx` implements the assertion**
- [ ] **Step 5: Implement the minimal `App` and global layout styles**
- [ ] **Step 6: Run `npm test -- --run src/app/App.test.tsx` and verify PASS**
- [ ] **Step 7: Run `npm run typecheck`, `npm run lint`, and `npm run build`; verify all exit 0**
- [ ] **Step 8: Commit the scaffold**

### Task 2: Define and migrate configuration

**Files:**
- Create: `src/domain/config.ts`, `src/domain/config.test.ts`, `src/domain/media.ts`

**Interfaces:**
- Consumes: unknown JSON parsed from IndexedDB or bundles.
- Produces: `SCHEMA_VERSION`, `RotationMode`, `ContentItem`, `ContentGroup`, `TimeBlocks`, `AppConfig`, `createDefaultConfig()`, and `normalizeConfig(input: unknown): AppConfig`; `UnsupportedConfigError` for invalid modes/structures.

- [ ] **Step 1: Write failing tests for legacy flat config migration, deriving `rotation_mode` from `rotate_content`, missing schedule defaults, and stable 30-minute default constraints**
- [ ] **Step 2: Write failing tests rejecting unsupported rotation modes and invalid non-object group entries**
- [ ] **Step 3: Run `npm test -- --run src/domain/config.test.ts` and verify FAIL because domain exports do not exist**
- [ ] **Step 4: Implement versioned domain types, generated IDs, exact source enum values, and normalization in `config.ts`**
- [ ] **Step 5: Run `npm test -- --run src/domain/config.test.ts` and verify PASS**
- [ ] **Step 6: Commit the configuration domain**

### Task 3: Implement schedule selection

**Files:**
- Create: `src/domain/schedule.ts`, `src/domain/schedule.test.ts`

**Interfaces:**
- Consumes: `AppConfig` and a `Date` interpreted in local device time.
- Produces: `getActiveGroup(config: AppConfig, at: Date): ContentGroup | null`, `isValidBlock(block: TimeBlock): boolean`, and `timeToSlot(value: string): number`.

- [ ] **Step 1: Write failing tests for Daily, Weekly, dated schedules, first-match overlap ordering, local midnight/end boundary, missing/deleted group IDs, and rejecting end-before-start blocks**
- [ ] **Step 2: Run `npm test -- --run src/domain/schedule.test.ts` and verify FAIL**
- [ ] **Step 3: Implement pure local-time schedule helpers with 30-minute slots and an exclusive end boundary**
- [ ] **Step 4: Run `npm test -- --run src/domain/schedule.test.ts` and verify PASS**
- [ ] **Step 5: Commit schedule selection**

### Task 4: Implement IndexedDB repositories

**Files:**
- Create: `src/services/storage/database.ts`, `configRepository.ts`, `mediaRepository.ts`, `appRepository.ts`, `storage.test.ts`

**Interfaces:**
- Consumes: `AppConfig`, `MediaRecord`, and `IDBDatabase` via `idb`.
- Produces: `getConfig()`, `saveConfig(config)`, `getMedia(id)`, `putMedia(blob, metadata)`, `deleteMedia(id)`, and `replaceAppState(config, mediaRecords): Promise<void>`.
- `replaceAppState` must commit config and blobs in one transaction and throw `StorageOperationError` without altering prior records on failure.

- [ ] **Step 1: Write failing tests for default config on first run, blob round-trip, atomic replacement, rollback after a simulated quota failure, and missing-media lookup**
- [ ] **Step 2: Run `npm test -- --run src/services/storage/storage.test.ts` and verify FAIL**
- [ ] **Step 3: Implement versioned IndexedDB stores `config` and `media` with transaction-scoped repositories**
- [ ] **Step 4: Implement `replaceAppState` so no config is written unless every media record is staged successfully**
- [ ] **Step 5: Run `npm test -- --run src/services/storage/storage.test.ts` and verify PASS, including rollback**
- [ ] **Step 6: Commit persistence repositories**

### Task 5: Build deterministic rotation state

**Files:**
- Create: `src/domain/rotation.ts`, `src/domain/rotation.test.ts`
- Create: `src/features/board/useRotation.ts`, `useRotation.test.tsx`

**Interfaces:**
- Consumes: `AppConfig`, a clock, and media availability.
- Produces: `createRotationState(config, now)`, `advanceRotation(state, config, now)`, and `useRotation({ config, now, onResume })` returning `{ activeItemId, activeGroupId, isEmpty, rotationVersion }`.

- [ ] **Step 1: Write failing pure tests for interval wrap, none first item, scheduled group changes, holding the last successful item outside blocks, and suspended-clock resume**
- [ ] **Step 2: Run the rotation unit tests and verify FAIL**
- [ ] **Step 3: Implement a pure rotation state machine with explicit `lastItemId` and `nextAt` state**
- [ ] **Step 4: Add React hook tests for timer updates and `visibilitychange`/native resume resetting schedule time**
- [ ] **Step 5: Implement `useRotation` without storing mutable logic inside renderers**
- [ ] **Step 6: Run both rotation test files and verify PASS**
- [ ] **Step 7: Commit rotation logic**

### Task 6: Build the fullscreen board and media renderers

**Files:**
- Create: `src/features/board/BoardPage.tsx`, `BoardCanvas.tsx`, `ImageRenderer.tsx`, `TextRenderer.tsx`, `VideoRenderer.tsx`, `PdfRenderer.tsx`, `WebRenderer.tsx`, `BoardEmptyState.tsx`, `board.test.tsx`

**Interfaces:**
- Consumes: `activeItemId` from `useRotation`, `MediaRecord`, and platform fullscreen/wake-lock adapters.
- Produces: a full-window `/display` route that renders one supported item, a missing/unsupported state, and an “Enable media” action when autoplay is blocked.

- [ ] **Step 1: Write failing component tests for image fill, escaped text, native video attributes, PDF/web selection, missing blob fallback, and preservation of the previous successful frame**
- [ ] **Step 2: Write a failing test for an initial empty board and an unsupported-media message**
- [ ] **Step 3: Run `npm test -- --run src/features/board/board.test.tsx` and verify FAIL**
- [ ] **Step 4: Implement object-URL lifecycle cleanup and one renderer per `ContentKind`**
- [ ] **Step 5: Implement the board canvas, autoplay recovery action, last-successful-frame retention, and empty/error state**
- [ ] **Step 6: Run the board tests and verify PASS**
- [ ] **Step 7: Commit the board UI**

### Task 7: Add application state, navigation, and content library

**Files:**
- Create: `src/app/AppProvider.tsx`, `routes.tsx`, `useAppController.ts`, `src/features/configuration/ConfigurationPage.tsx`, `ContentPanel.tsx`, `configuration.test.tsx`
- Modify: `src/app/App.tsx`, `src/main.tsx`

**Interfaces:**
- Consumes: storage repository functions from Task 4 and domain types from Task 2.
- Produces: `AppProvider`, `useAppConfig()`, `useImportFiles(files)`, and routes `/`, `/configure`, `/display`; importing files creates media IDs and appends them to the selected group transactionally.

- [ ] **Step 1: Write failing UI tests for first-run onboarding, local file addition, item removal, reordering, invalid PowerPoint rejection, and persistence after remount**
- [ ] **Step 2: Run `npm test -- --run src/features/configuration/configuration.test.tsx` and verify FAIL**
- [ ] **Step 3: Implement the provider as the single owner of loaded config and storage errors**
- [ ] **Step 4: Implement navigation and the responsive content library with accessible controls and 44px mobile targets**
- [ ] **Step 5: Implement file import by reading blobs once and committing through `replaceAppState`**
- [ ] **Step 6: Run the configuration tests and verify PASS**
- [ ] **Step 7: Commit app state and content editing**

### Task 8: Add modes, groups, and schedule editing

**Files:**
- Create: `ModePanel.tsx`, `GroupPanel.tsx`, `SchedulePanel.tsx`, `schedule-panel.test.tsx`, `src/features/configuration/group-panel.test.tsx`

**Interfaces:**
- Consumes: `AppConfig`, `AppController.updateConfig` from Task 7, and `timeToSlot`/`isValidBlock` from Task 3.
- Produces: controlled editors that mutate normalized config and keep at least one group, with unique group IDs and 30-minute schedule selections.

- [ ] **Step 1: Write failing tests for switching interval/schedule/none, enforcing 1–1800 seconds, adding/renaming/deleting groups, and preventing deletion of the final group**
- [ ] **Step 2: Write failing schedule-grid tests for daily/weekly/dated assignment and split blocks at `24:00`**
- [ ] **Step 3: Run the new component tests and verify FAIL**
- [ ] **Step 4: Implement mode and group panels through immutable config updates**
- [ ] **Step 5: Implement the keyboard-accessible 30-minute schedule grid and validation errors**
- [ ] **Step 6: Run the component tests and verify PASS**
- [ ] **Step 7: Commit configuration modes and scheduling UI**

### Task 9: Implement secure bundle import/export

**Files:**
- Create: `src/services/bundle/limits.ts`, `archive.ts`, `legacyConfig.ts`, `download.ts`, `bundle.test.ts`
- Modify: `src/features/configuration/ConfigurationPage.tsx` to expose Import/Export controls

**Interfaces:**
- Consumes: a `File`/`Blob`, or a URL, plus current media/config repositories.
- Produces: `importBundle(blob: Blob): Promise<ImportedBundle>`, `downloadBundle(url: string): Promise<Blob>`, and `exportBundle(config, mediaRecords): Promise<Blob>`.
- `ImportedBundle` contains normalized `AppConfig` and `MediaRecord[]`; it is not committed by the parser.

- [ ] **Step 1: Write failing archive tests for legacy source ZIP import, React round-trip, duplicate names, path traversal, unsupported media, malformed config, file-count limit, and uncompressed-size limit**
- [ ] **Step 2: Write a failing URL-download test for invalid protocol and surfaced HTTP/CORS-like network failure**
- [ ] **Step 3: Run `npm test -- --run src/services/bundle/bundle.test.ts` and verify FAIL**
- [ ] **Step 4: Implement ZIP limits, safe path checks, deterministic names, config normalization, and transactional staging output**
- [ ] **Step 5: Implement URL download for HTTP/HTTPS and clear CORS-oriented error messages**
- [ ] **Step 6: Add file/URL import and export UI controls that commit only complete `ImportedBundle` values**
- [ ] **Step 7: Run bundle tests and verify PASS**
- [ ] **Step 8: Commit bundle services and UI**

### Task 10: Add PWA packaging and offline behavior

**Files:**
- Modify: `vite.config.ts`, `index.html`
- Create: `public/manifest.webmanifest`, `public/offline.html`, `public/icons/*`
- Create: `src/services/platform/wakeLock.ts`, `wakeLock.test.ts`

**Interfaces:**
- Consumes: the Vite production build and browser Wake Lock API when present.
- Produces: installable manifest, cache of application shell/static assets, explicit offline fallback, and `acquireWakeLock(): Promise<WakeLockSentinel | null>` / `releaseWakeLock()`.

- [ ] **Step 1: Write failing tests for unavailable Wake Lock support and release/reacquire behavior**
- [ ] **Step 2: Run the wake-lock tests and verify FAIL**
- [ ] **Step 3: Configure the app-shell service worker, manifest, icons, and cache strategy without caching arbitrary remote web content**
- [ ] **Step 4: Implement wake-lock acquisition used by the board and released on route exit/visibility loss**
- [ ] **Step 5: Run tests and `npm run build`; verify PASS and an emitted PWA manifest/service worker**
- [ ] **Step 6: Commit PWA/offline support**

### Task 11: Add Capacitor mobile integration

**Files:**
- Create: `capacitor.config.ts`, generated `android/`, generated `ios/`
- Create: `src/services/platform/capacitor.ts`, `webPlatform.ts`, `nativePlatform.ts`, `usePlatformLifecycle.ts`, `platform.test.ts`
- Modify: `src/features/board/BoardPage.tsx`, `src/app/App.tsx`

**Interfaces:**
- Consumes: Capacitor core, App, Status Bar, Screen Orientation, Share, Filesystem, and keep-awake capabilities.
- Produces: `PlatformAdapter` with `isNative`, `enterDisplayMode()`, `leaveDisplayMode()`, `onResume(listener)`, `saveAndShare(blob, filename)`, and `openExternal(url)`.

- [ ] **Step 1: Write failing adapter tests for web fallbacks, app resume listener cleanup, native display enter/leave, and share fallback**
- [ ] **Step 2: Run `npm test -- --run src/services/platform/platform.test.ts` and verify FAIL**
- [ ] **Step 3: Implement capability-checked web and native adapters; no React screen imports Capacitor packages directly**
- [ ] **Step 4: Add board route lifecycle wiring for orientation/status bars/wake lock and app resume schedule refresh**
- [ ] **Step 5: Add Capacitor configuration and initialize/sync iOS and Android projects from the Vite build**
- [ ] **Step 6: Run tests, `npm run build`, and `npx cap sync`; verify all succeed**
- [ ] **Step 7: Run native platform builds where host SDKs are available; otherwise record the exact missing SDK and verify generated/synced projects**
- [ ] **Step 8: Commit Capacitor integration**

### Task 12: Add end-to-end verification and documentation

**Files:**
- Create: `tests/e2e/ezdmb.spec.ts`, `tests/fixtures/*`
- Modify: `README.md`, `package.json`

**Interfaces:**
- Consumes: the production preview server and fixture media/archive files.
- Produces: smoke coverage for first run, adding content, interval rotation, none mode, reload persistence, schedule handoff, and bundle round-trip; developer/user commands for web and Capacitor.

- [ ] **Step 1: Write a failing Playwright smoke test covering first run through configured display rotation and reload**
- [ ] **Step 2: Add a second failing test covering local ZIP export/import round-trip and schedule mode handoff**
- [ ] **Step 3: Run `npm run test:e2e` and verify failures are behavior gaps, not runner setup errors**
- [ ] **Step 4: Resolve integration gaps using only the interfaces already defined by earlier tasks**
- [ ] **Step 5: Run the full targeted test suite, lint, type check, web production build, and Capacitor sync**
- [ ] **Step 6: Run `npm run test:e2e` and verify PASS**
- [ ] **Step 7: Document install/dev/build/Capacitor commands, storage behavior, supported formats, CORS, and PowerPoint conversion limitation in `README.md`**
- [ ] **Step 8: Commit verification and documentation**
