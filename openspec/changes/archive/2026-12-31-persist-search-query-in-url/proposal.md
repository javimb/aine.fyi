## Why

Searches currently live only in client state, so a result cannot be bookmarked, shared, reloaded, or navigated back to; browser back/forward has no effect on the visible query. Persisting the raw query in the URL makes results shareable and reloadable while keeping the existing query-detection and CIMA fetch pipeline intact.

## What Changes

- Home/search route reads a `q` URL parameter on the server and passes it to `SearchBar` as the initial query.
- `SearchBar` prefills its input from the initial query and automatically runs the existing search pipeline when the URL contains a non-empty query.
- Submitting a search (and auto-submitting a scanned barcode) updates the URL to `?q=<trimmed raw query>` with `history.pushState` without a full navigation.
- Browser back/forward (`popstate`) updates the visible input and results, clearing results/errors/empty state when navigating to a URL without `q`.
- Adds unit tests for page/`SearchBar` URL behavior and Playwright E2E coverage for direct URLs, URL updates, and back/forward.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `search-form`: adds URL query persistence, initial auto-search, and browser history synchronization requirements.

## Impact

- Affected code: `src/app/page.tsx`, `src/components/search-bar.tsx`, `src/app/page.test.tsx`, `src/components/search-bar.test.tsx`, `e2e/exhaustive/search.spec.ts`.
- No API, dependency, schema, classification, or i18n changes.
- Existing `detectQueryType()` routing and CN/EAN fallback behavior are preserved.
