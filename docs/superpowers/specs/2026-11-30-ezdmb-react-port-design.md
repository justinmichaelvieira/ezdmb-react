# ezdmb React Port Design

## Intent

Port the existing PySide6 `ezdmb` digital menu board into a maintainable React application that runs in desktop browsers and as an installable PWA, with Capacitor native shells for iOS and Android. The port should preserve the original application's day-to-day behavior: configure media, organize it into groups, rotate it on an interval or schedule, and present it in an uncluttered fullscreen board.

## Goals

- Recreate the source application's functional configuration and playback flows in React and TypeScript.
- Support images, plain text, video, PDF, and HTTP(S) web pages.
- Support none, fixed-interval, and local-time schedule playback.
- Support named content groups, 30-minute daily/weekly/dated schedule blocks, and a “hold last frame outside a scheduled block” behavior.
- Store configuration and imported media locally without requiring a server.
- Import/export compatible ZIP bundles and allow ZIP import from a URL when CORS and site policy permit it.
- Provide a responsive configuration UI and a distraction-free display route.
- Package the same React build for web, iOS, and Android through Capacitor.
- Include automated tests for configuration migration, schedule selection, rotation, bundle processing, and key UI flows.

## Non-goals

- Recreating Python/PySide6 desktop window APIs, the operating-system tray, or native multi-window behavior.
- Adding Electron/Tauri in the first port. Desktop use is through an installed PWA or browser.
- Adding cloud accounts, remote device management, analytics, or server-side content storage.
- Automatically converting PowerPoint files on mobile or in the browser.
- Pixel-for-pixel reproduction of the legacy Qt widget styling.

## Anti-goals

- A web-only mock that cannot retain imported media or play a real board offline.
- Treating browser file paths as durable storage references; native and web uploads must be copied into app-owned storage.
- Duplicating React business logic in Android and iOS projects.
- Silently claiming PowerPoint compatibility when presentation conversion is unavailable.

## Constraints

- The target repository is initially empty and must be initialized as a React/TypeScript project.
- Existing PySide data is migrated through explicit ZIP/file import. A separate browser origin cannot read the old desktop app-data folder or its absolute paths directly, so no silent in-place filesystem migration is promised.
- The source configuration schema must be understood during import: `rotate_content`, `rotate_content_time`, `imported_content`, `rotation_mode`, `content_groups`, and `time_blocks`.
- Stored files may be large. Media should be represented as Blob references, with metadata separate from binary data. IndexedDB quota or eviction warnings must be visible and must not silently discard only part of the library.
- Browser/PWA and Capacitor WebViews cannot reproduce OS-level window control or Qt's system-tray lifecycle. Equivalent in-app display/configuration navigation is required.
- Browser iframe embedding depends on the target site's `X-Frame-Options` and CSP rules.
- Presentation (`.ppt`/`.pptx`) rendering depended on external LibreOffice conversion in the desktop source. The pragmatic first-port behavior is to reject these with a clear prompt to convert them to PDF; adding conversion infrastructure is a separate project.
- URL bundle imports are subject to CORS. Failures must explain that the provider did not allow browser download; file import remains available.
- Image/video codec support follows the browser or device. Unsupported files remain visible in configuration with a renderer error rather than crashing the board.

## Approaches considered

### 1. React PWA + Capacitor iOS/Android (selected)

Use React and TypeScript for all application UI and business behavior. Vite produces the web build; Capacitor wraps the same `dist` output in native iOS and Android projects and supplies native status-bar, orientation, app-lifecycle, filesystem, and sharing integration where web APIs are insufficient. Data remains local in IndexedDB. Capacitor packages use thin service abstractions so web execution remains possible without native code.

Trade-offs: broad platform coverage with one codebase; no OS tray or multiple native desktop windows; some native-specific APIs require platform capability checks.

### 2. React + Capacitor + Electron

Add an Electron shell for desktop window management and tray/fullscreen behavior.

Trade-offs: closest desktop parity, but introduces a second shell, additional release automation, and duplicated packaging/security concerns. It is larger than the request requires.

### 3. Capacitor mobile only

Build primarily as an iOS/Android app and retain the web build only as a preview surface.

Trade-offs: simpler delivery targets, but removes an easy low-friction desktop/browser path and makes testing and remote deployment less useful.

The user delegated the platform choice. Approach 1 is selected because the request explicitly names React and Capacitor mobile components, and it preserves a useful web/PWA desktop experience without adding Electron prematurely.

## Architecture

### Application structure

- `src/app`: root providers, router, app shell, startup/migration flow.
- `src/features/board`: full-screen content renderer, rotation engine, media loading, schedule-aware selection.
- `src/features/configuration`: interval mode, content library, groups, scheduling, import/export.
- `src/domain`: serializable types, config normalization/migration, schedule helpers, rotation state machine.
- `src/services/storage`: IndexedDB repositories for configuration and media blobs, plus a native/web capability facade.
- `src/services/bundle`: ZIP archive validation, URL/file import, migration, and export.
- `src/services/platform`: web/Capacitor detection and native status-bar, orientation, filesystem/share adapters.
- `src/styles`: responsive design tokens and shared layout styling.
- `src/test`: deterministic clock, storage, and bundle fixtures.

### Runtime model

1. The app loads the saved configuration repository and normalizes old/new schemas.
2. Imported media is stored as blobs in IndexedDB; config entries use generated media IDs plus display names, MIME types, and optional original URL metadata.
3. The legacy absolute file paths in an imported bundle are translated to local media IDs during import. A legacy configuration without accompanying blobs remains valid, but those missing items show an actionable unavailable state rather than crashing.
4. The board derives an active list from the selected mode:
   - `none`: first item in the first/available configured list.
   - `interval`: all configured items, rotating at the persisted interval.
   - `schedule`: the group for the current local schedule block; outside a block, no display command is emitted and the last successful frame remains.
5. Each render dispatch is a typed content item (`image`, `text`, `video`, `pdf`, `web`) handled by a dedicated renderer.
6. Configuration updates are persisted and published through React state/context so both display and editing routes use the same current data.
7. Video completes or errors independently of timer state; the interval still controls when the next item is selected, matching the source's behavior.

### Scheduling

- Preserve the existing schema's `daily`, `weekly`, and `dated` blocks where each block has a start/end and group ID.
- Treat all schedule comparisons as local device time. Valid blocks are 30-minute aligned and same-day, allowing `24:00` as an end boundary; cross-midnight intent must be entered as separate blocks on consecutive days.
- UI uses a 30-minute grid matching the source's behavior, with daily, weekly, and dated modes.
- The repeat mode selects one schedule collection, not a precedence stack. Overlapping assignments use configuration order and the first matching block wins. Unknown or deleted group IDs are handled as “no active group.”

### Media handling

- Images use object URLs and fill the board canvas to match the source's scaled display behavior. A later explicit per-item fit setting may be added, but it is not required for parity.
- Text is rendered as responsive, escaped text rather than rasterized into a fixed 400x300 image.
- Video uses the native HTML video element, loops with controls hidden, and starts unmuted where the platform allows it. Browser autoplay policy can require a first board interaction; the UI then provides an explicit “Enable media” action rather than silently playing muted forever. Videos also have an optional mute control in board settings.
- PDF uses an in-app web/native PDF surface. A web PDF viewer is selected based on bundle size and platform behavior; PDFs remain app-owned blobs.
- Web content uses an iframe with a visible embed-failure/open-external option and an explanatory unavailable state when offline.
- Missing or failed items are skipped after showing a brief unobtrusive error; the last successfully rendered frame remains visible. On a first-run/fully missing board, a clear empty-state screen is rendered.
- PowerPoint files are rejected at import with a concise conversion message, eliminating an unsupported runtime path.

### Persistence and migration

Define versioned domain types and normalize unknown persisted input into the latest schema:

- Add schema version and stable UUIDs where missing.
- Convert old flat `imported_content` paths into a default content group.
- Derive `rotation_mode` from legacy `rotate_content` when absent.
- Populate missing schedule collections and group IDs safely.
- Reject unsupported rotation modes and invalid group structures instead of mutating them into a subtly different board.

Legacy ZIPs containing `dmb_config.json` and files are imported by matching unique basename references from group content. Duplicate basenames are rejected rather than resolved ambiguously.

New export is a versioned ezdmb React archive containing a manifest, normalized configuration, and deduplicated media entries. Its round-trip into this app is guaranteed. Re-import into the Python app is not guaranteed because the legacy importer recognizes only a subset of extensions and expects path-oriented configuration.

### Capacitor integration

- Capacitor is a mobile packaging/runtime layer, not a second UI framework.
- Platform adapters expose narrowly scoped capabilities: app visibility/resume, orientation lock, status/navigation bar configuration, filesystem archive access, sharing, and network/open-link actions.
- Native adapters are no-ops or equivalent web behavior outside iOS/Android.
- The board hides safe-area UI and uses status/navigation bars for a kiosk-like display only while on the board route.
- The board acquires a screen wake lock through the browser Wake Lock API where available and the Capacitor keep-awake capability on iOS/Android. It releases the lock when the board is left.
- Resume/reconnect events immediately recalculate the active schedule group and interval; the rotation engine does not assume wall-clock continuity after suspension.
- Android back behavior returns from configuration subviews; a foreground board route is not accidentally dismissible on a single press.

### UI direction

- Dark configuration shell with a clear indigo accent inherited from the source's visual language.
- Desktop configuration: two-pane responsive layout with a compact navigation rail and focused editor panel.
- Mobile configuration: bottom tab navigation or compact header, with full-width forms and touch targets at least 44px.
- Content board: no chrome, black background, scaled fit, optional unobtrusive configuration affordance that disappears in fullscreen.
- The first run offers an empty-state path: “Add content,” “Import bundle,” and “Open display.”

## Import/export security and reliability

- ZIP archives are processed in the browser, with path traversal protection and explicit limits for file count and uncompressed size.
- Only supported MIME/extension combinations are accepted.
- HTML and text content is never injected as raw HTML.
- URL and remote web-page rendering cannot execute application-code context; links remain inside sandboxed iframe or external browser flows.
- Import is transactional: parse and stage all entries, then replace config/blobs only after validation succeeds.
- Export uses a deterministic archive manifest and avoids partial source paths.

## Testing and verification

- Unit tests: config migration, active schedule selection, midnight/end-of-day boundaries, rotation state, group mutation, duplicate-name archive validation.
- Component tests: content editor, group controls, mode selector, schedule editor, display state and errors.
- Browser-level smoke tests: fresh install, import local files, rotate interval, switch schedule/none, reload persistence, export/import round trip.
- Platform checks: Capacitor sync succeeds for iOS and Android; production web build succeeds; type check and lint pass.
- Native compilation is reported separately when platform SDKs are unavailable on the host, and web/PWA behavior remains fully testable.

## Delivery shape

The implementation will be staged in this order:

1. Toolchain, domain types, migration, and IndexedDB storage.
2. Board renderer and rotation/schedule engine.
3. Configuration UI, content/group management, and schedule editor.
4. Bundle import/export and compatibility handling.
5. PWA and Capacitor lifecycle/native adapters.
6. End-to-end tests, build validation, and project documentation.

## Builder-owned decisions

- Exact state library, provided it supports testable immutable updates and does not require native platform duplication.
- Specific IndexedDB wrapper and ZIP/PDF packages, selected after checking current compatibility and bundle impact.
- Visual component primitives, provided touch/accessibility behavior is met.
- Final route names and internal module naming, provided the board and configuration flows remain directly navigable.
