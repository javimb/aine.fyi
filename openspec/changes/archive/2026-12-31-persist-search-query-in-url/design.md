## Context

`SearchBar` is a client component mounted by the `Home` server component at `src/app/page.tsx`. All search state (`query`, `results`, `loading`, `error`, `isEmpty`) is local `useState`; searches are fetched directly from the browser against `/api/cima`. Nothing in the URL represents a search, so a search cannot be shared or reloaded, and browser back/forward never changes the visible search state.

Next.js 16 server pages receive `searchParams` as a `Promise<Record<string, string | string[] | undefined>>`. The project has no router-based client navigation on the home route.

## Goals / Non-Goals

**Goals:**

- Visiting `/?q=<query>` prefills the input with the raw query and automatically runs the existing search pipeline.
- Submitting a non-empty search (or scanning a barcode) updates the URL to `?q=<encoded trimmed query>` without a full navigation.
- CN, EAN-13, and name detection via `detectQueryType()` remain unchanged.
- Browser back/forward updates the input and results, including clearing state when returning to a URL without `q`.
- Keep the implementation testable with unit tests and Playwright E2E coverage.

**Non-Goals:**

- No changes to the CIMA API route, response shape, classification logic, or i18n copy.
- No `next/navigation` router migration or client page conversion.
- No deep-link support for routes other than the home page.
- No URL sync of loading/error state, scroll position, or scanner overlay state.

## Decisions

### D1: Param name `q`, raw trimmed query value

Use `?q=` because it is short, conventional, and unambiguous. Store the trimmed raw user query (e.g. `ibuprofeno`, `8470001234567`, `650123`) rather than the resolved `cn`/`nombre` API parameter. This preserves `detectQueryType()` behavior on reload, keep CN/EAN fallback semantics identical, and keeps shared URLs readable. Empty/whitespace-only queries do not produce a `q` param and do not run a search.

### D2: Server reads `searchParams`; `SearchBar` receives `initialQuery`

`page.tsx` accepts `searchParams: Promise<{ q?: string | string[] }>` (optional to keep existing page unit tests and direct calls simple), awaits it, normalizes `q` to the first string value trimmed, and renders `<SearchBar initialQuery={initialQuery} />`. Reading on the server avoids a Suspense boundary requirement of `useSearchParams` and lets the input HTML be correct on first paint. Alternative `useSearchParams` + `router.push` was rejected for Suspense/test churn; client-only `window.location.search` was rejected for empty first paint.

### D3: Client URL updates via `history.pushState`; back/forward via `popstate`

Add a helper that builds the target URL from `window.location` using `URL`/`URLSearchParams`: set `q` to the trimmed query (or delete it when empty) and call `window.history.pushState(null, "", url)`. On submit of a non-empty query and on barcode detection, push the URL before/alongside running the search. Register a `popstate` listener that parses `q` from `window.location.search`, sets the input, and either runs the search (non-empty `q`) or clears results/error/empty/loading state (no `q`). No full navigation occurs.

### D4: Request ordering guard

Track a monotonically increasing request id in a ref inside `SearchBar`; `searchWithQuery` captures its id and only applies loading/result/error state if it is still the latest request. `popstate` clearing also increments the id. This prevents a slow response from a previous query from overwriting the state after back/forward navigation.

### D5: Auto-run initial query once on mount

A `useEffect` runs on mount when `initialQuery.trim()` is non-empty, calling the same `searchWithQuery` pipeline; a ref guard prevents duplicate auto-runs under React StrictMode double-effect invocation. The input is initialized from `initialQuery.trim()`.

## Risks / Trade-offs

- [StrictMode double effect could double-fetch on initial load] → guard auto-search with a ref and request-id guard.
- [Rapid back/forward with in-flight fetches could show stale results] → request-id guard ignores superseded responses.
- [`page.tsx` `searchParams` may be undefined in unit tests/direct calls] → type the prop optional and default to no initial query.
- [Browser history may include unrelated hash/query params] → mutate a `URL` copy of `window.location.href` preserving other params and hash; only `q` is added/removed.
- [URL update tests depend on jsdom history] → spy on `window.history.pushState` / dispatch `PopStateEvent` in unit tests, plus real browser assertions in Playwright.

## Migration Plan

Ship as a normal frontend change; no data migration or feature flag. Rollback is reverting the change branch. Old URLs without `q` behave exactly as before.
