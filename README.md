# WaifuDB Mobile

The unified WaifuDB Android app: a dark-first, image-led catalogue and reading library for the [catalogue API](https://pornhwadb.com/api/v1) merged with the [WaifuDB](https://waifudb.org) character-art vault, built with React Native, Expo (SDK 58), Expo Router, NativeWind (Tailwind CSS), Zustand, and TanStack Query.

---

## One App: Catalogue + Reader + Gallery + WaifuDB Art

Everything lives in a single Android app:

| Property | Value |
|---|---|
| App name | WaifuDB |
| Android package | `org.waifudb.app` |
| URL scheme | `waifudb` |
| Workspace | `apps/db` (`@manhwa/db-app`) |
| Shared packages | `packages/api`, `packages/logic`, `packages/ui`, `packages/shared` |

Tabs: **Home** (Discover), **WaifuDB** (character-art browser), **Browse**, **Search**, **Library** and **Profile**. Reading (continue reading, history, downloads, the full-screen reader) and the **Gallery** are built into the same app and open directly — there is no second APK to install.

---

## Architecture — Three Pillars

The codebase enforces strict, unidirectional layer separation:
```
UI  →  Logic  →  API  →  Shared
```

1. **API Layer (`packages/api/src/`)**
   - Transport, typed endpoint clients, request throttling, ETag cache store, and error normalization.
   - Strictly free of React hooks, JSX, and application state.
   - Includes automatic request abortion (`abortAuthenticatedRequests`) and secure `X-API-Key` injection.

2. **Logic Layer (`packages/logic/src/`)**
   - Zustand stores (`useRootStore` with modular slices: auth, browse filters, library UI, settings, reader, etc.).
   - TanStack Query hooks and query key factories.
   - Persistent offline write queue (`mutations.queue.ts`) with backoff retry and account isolation.
   - Data mappers (`packages/logic/src/mappers/`) transforming API DTOs into clean domain models.
   - Pure use cases (`connectAccount`, `queueTrackingWrite`, etc.).
   - Strictly free of JSX or presentational elements.

3. **UI Layer (`packages/ui/src/`)**
   - Design system primitives, domain components, feedback states, and screens.
   - Semantic tokens adhering to the AMOLED dark palette (via NativeWind CSS variables).
   - Icon-first navigation with full accessibility support (`accessibilityLabel`, `accessibilityRole`).

4. **Shared Layer (`packages/shared/src/`)**
   - Pure utility functions, constants, formatting, rate limiters, storage abstractions, and TypeScript interfaces.

5. **Routing (`apps/db/app/`)**
   - File-based routing powered by **Expo Router**.
   - Route files serve as thin glue layers binding logic hooks to UI screen components.

---

## Offline Synchronization & Caching

- **Query Cache Persistence**: Backed by `@tanstack/query-async-storage-persister` saving TanStack Query cache into AsyncStorage (`phdb.query-cache.v1`).
- **HTTP ETag Revalidation**: HTTP responses are cached with their server-supplied ETags (`phdb.etag-cache.v1`). In-flight GET requests send `If-None-Match`, returning cached payloads on HTTP 304.
- **Persistent Write Queue**: Mutations performed while offline or during transient network failures are enqueued in FIFO order (`phdb.write-queue.v1`) and flushed automatically upon reconnection.
- **Startup Hydration**: On app startup, both the mutation queue and ETag cache are hydrated before UI actions dispatch.

---

## Offline Downloads & Phone Gallery

- **Offline reader copies**: Downloading a chapter writes every page plus a `chapter.json` manifest under the app's private documents folder (`downloads/<series>/<chapter>/`), so the reader opens it with no connection.
- **Automatic gallery mirror**: Each downloaded chapter is also copied into the device's shared media library under a `WaifuDB - <Series>` album. There is no manual "save to phone" step.
- **Gallery access**: The Downloads and Settings screens link straight to the system Gallery app, and gallery copies stay behind when app downloads are removed.
- **Full chapter lists**: Series pages load 50 chapters at a time and offer "Show all chapters" to fetch the complete list; the in-reader chapter sheet links to the same full list.

---

## Merged Catalogue + WaifuDB Art

The app merges the catalogue site with [WaifuDB](https://waifudb.org), the character-art vault. WaifuDB has no public JSON API, so the app ships a build-time index instead of crawling at runtime:

- `scripts/waifudb-index.mjs` walks the sitemap, toon pages and waifu pages once, then writes `packages/logic/src/data/waifudb.json` — currently 390 toons, 1,414 characters and 5,300+ images.
- Refresh it with `npm run index:waifudb` whenever the site changes, and commit the regenerated JSON. `npm run index:waifudb -- --toons 5 --waifus 40` builds a quick sample.
- Toons are matched to catalogue series by the numeric series id their pages link to, so even when slugs differ the right art appears.
- Artwork loads through the site's `/_next/image` route and carries the `Referer: https://waifudb.org/` header it requires.

Where it appears in the merged app:

- **WaifuDB tab** — a first-class art browser at `/waifus`, `/waifus/[slug]` and `/waifu/[id]`, with search and a full-screen swipeable lightbox.
- **Series pages** — a **Cast** tab lists every character with their available art count and WaifuDB entry, and the series actions link to their matching toon.
- **Character pages** — show that character's multi-image gallery.
- **Links out** — every WaifuDB screen links to `https://waifudb.org`, and catalogue links open `https://pornhwadb.com`.

---

## Account Isolation & Security

- **In-flight Request Abort**: Disconnecting or switching accounts immediately aborts all pending authenticated Axios requests via `AbortController`.
- **Query & Persistence Purge**: On account disconnect, all active queries are cancelled, the TanStack Query client is cleared in memory, and persisted query storage is wiped.
- **Cache Partitioning**: Private endpoints (`/me`, `/tracking`, `/notifications`) are tagged with `[user:<uid>]`. On logout, `clearUserCache(uid)` removes the user's private cached responses while preserving public catalogue cache.
- **Write Queue Isolation**: Every queued mutation is tagged with the user's `accountId`. When flushed, only writes matching the currently authenticated account are processed. Writes from previous accounts remain safely deferred.
- **Safe 401 Handling**: When an authenticated request fails with 401, the system verifies that the failing key matches the currently active key before triggering a logout, preventing stale background requests from evicting newly connected accounts.

---

## Available Commands

| Command | Description |
|---|---|
| `npm test` | Runs the automated test suite using `tsx` and Node's built-in `node:test` runner |
| `npm run typecheck` | Runs the TypeScript compiler (`tsc --noEmit`) to verify type safety |
| `npm run check` | Runs lint, typecheck, and tests in sequence (local pre-push gate) |
| `npm run lint` | Runs ESLint with Expo and Prettier rules |
| `npm run build:web` | Exports the web distribution bundle into `dist/` |
| `npm start` | Launches the WaifuDB Expo development server |
| `npm run build:app` | Builds the unified WaifuDB Android APK with EAS |
| `npm run icons` | Regenerates the launcher icons and favicons from `scripts/make-icons.mjs` |
| `npm run index:waifudb` | Regenerates `packages/logic/src/data/waifudb.json` from waifudb.org (optional `-- --toons N --waifus N`) |
| `npm run android` | Starts Expo dev server with Android intent |
| `npm run ios` | Starts Expo dev server with iOS intent |
| `npm run format` | Formats all source files with Prettier |
| `npm run codegen:api` | Regenerates TypeScript API types from the live OpenAPI spec |

---

## Continuous Integration (Jenkins)

The project includes a declarative `Jenkinsfile` configured for automated quality checks and multi-platform artifact builds:
- **Quality Checks Stage (Parallel)**:
  - `Typecheck`: Verifies zero TypeScript compilation errors.
  - `Lint`: Runs ESLint across all source and test files.
  - `Test`: Runs the full regression test suite (`npm test`).
- **Artifact Build Stages**:
  - `Build Web`: Generates and archives `dist/` production assets.
  - `Build Android`: Executes `npx expo prebuild` and compiles release/debug APKs via Gradle.
