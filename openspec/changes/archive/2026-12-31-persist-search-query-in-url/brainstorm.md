## Context Sources

- GitHub issue [#44 — Persist search query in URL for shareable results](https://github.com/javimb/aine.fyi/issues/44) (body, labels `enhancement`/`frontend`, no comments)
- Current implementation: `src/components/search-bar.tsx` (client component with `query`, `results`, `loading`, `error`, `isEmpty` state; calls `/api/cima?cn=` or `?nombre=`), `src/app/page.tsx` (server component rendering `<SearchBar />` with no props), `src/lib/query-detection.ts` (`detectQueryType`, `extractCnFromEan13`)
- Existing specs: `openspec/specs/search-form/spec.md`, `openspec/specs/home-page/spec.md`
- Existing tests: `src/components/search-bar.test.tsx`, `src/app/page.test.tsx`, `e2e/smoke.spec.ts`, `e2e/exhaustive/search.spec.ts`
- Batch ledger: `openspec/batches/2026-12-31-issues-44-41-40.md`

## Design Summary

Persist the trimmed raw search query in the URL as `?q=<encoded query>` on the home/search route. The server page reads `searchParams.q` and passes it to `SearchBar` as `initialQuery`; the client initializes the input from it and auto-runs the existing query-detection/fetch pipeline when non-empty. On submit (and barcode auto-submit), the app pushes the new URL with `window.history.pushState` without a full navigation. A `popstate` listener reads `q` back from `window.location.search`, updates the input, and either auto-runs the search or clears the search state when `q` is absent, keeping browser back/forward in sync.

## Alternatives Considered

### Option A: Server `searchParams` prop + `history.pushState` / `popstate` in `SearchBar` (chosen)

- **Approach**: `page.tsx` accepts Next.js `searchParams` (a Promise in Next 16), extracts the first string `q`, and passes `initialQuery` to `SearchBar`. `SearchBar` owns all URL updates via `history.pushState` and reacts to `popstate`.
- **Pros**: No `useSearchParams` Suspense boundary requirement; page remains a server component; initial query is available on first render without a client hydration flash; no full navigation; easy to unit test with mocked history/popstate.
- **Cons**: Manual `pushState`/`popstate` plumbing in one client component.
- **Why chosen**: Smallest change that satisfies all four acceptance criteria and works with the existing Next.js 16 server page.

### Option B: `next/navigation` `useSearchParams` + `router.push`

- **Approach**: Convert page or SearchBar to read `useSearchParams()` and call `router.push("/?q=...")`.
- **Pros**: Idiomatic Next.js router API; router handles history natively.
- **Cons**: `useSearchParams` requires a `<Suspense>` boundary and client page wrapper; `router.push` performs a soft navigation/re-render that can re-trigger effects and complicates unit tests; introduces router mocks across existing tests.
- **Why not chosen**: More moving parts and test churn for the same behavior.

### Option C: Client-only `window.location.search` read on mount (no server prop)

- **Approach**: Keep `page.tsx` untouched and parse `window.location.search` in a `useEffect` on mount.
- **Pros**: No server page change.
- **Cons**: Input renders empty on first paint before hydration; initial query is not server-rendered; harder to align with server rendering and page tests; still needs full pushState/popstate plumbing.
- **Why not chosen**: Worse initial render and does not use the route's `searchParams` as the issue scope suggests.

## Agreed Approach

Option A. Use `q` as the URL parameter and store the trimmed raw query (not the resolved `cn`/`nombre`), because the issue requires the raw query in the URL and storing the raw input preserves `detectQueryType()` behavior, CN fallback semantics, and human-readable shareable URLs. `handleBarcodeDetected` goes through the same path so scanned codes are also shareable.

## Key Decisions

- Param name: `q`.
- Stored value: trimmed raw query (`encodeURIComponent` via `URL`/`URLSearchParams`).
- Server page reads `searchParams` and passes `initialQuery` (empty string when missing/invalid).
- Initial auto-search runs once on mount when `initialQuery.trim()` is non-empty, using the existing `searchWithQuery` pipeline.
- Submit and barcode detection update the URL with `history.pushState` (no full navigation); `popstate` restores input and reruns/clears results.
- Request ordering guard prevents stale in-flight responses from overwriting state after back/forward navigation or a newer search.
- No new dependencies, no i18n changes, no new spec capability (delta on existing `search-form`).

## Open Questions

- What should the URL param be named (`q`, `query`, `search`)? — Resolved: `q`, short and conventional.
- Should the URL show the raw query or the resolved `cn`/`nombre` parameter? — Resolved: raw trimmed query, per acceptance criteria and to keep fallback/detection semantics.
