## Context Sources

- GitHub issue [#41 — Replace default Next.js/Vercel favicon with project icon](https://github.com/javimb/aine.fyi/issues/41) (body, labels `enhancement`/`frontend`, no comments)
- Current assets: `src/app/favicon.ico` (default create-next-app Vercel icon, 25931 bytes), `public/{next,vercel,globe,file,window}.svg` (unused default create-next-app SVGs)
- Current layout: `src/app/layout.tsx` `generateMetadata()` returns title/description/openGraph (no `icons`), unit tests in `src/app/layout.test.tsx`
- Existing specs: `openspec/specs/project-setup/spec.md`, `openspec/specs/i18n/spec.md` (metadata behavior)
- Existing tests: `src/app/layout.test.tsx`, `e2e/smoke.spec.ts`, `e2e/exhaustive/*.spec.ts` (smoke + exhaustive run all non-visual/a11y specs)
- Batch ledger: `openspec/batches/2026-12-31-issues-44-41-40.md`

## Design Summary

Add a project-specific icon: an SVG capsule mark on a blue rounded square (`public/icon.svg`) plus a matching multi-size ICO (`public/favicon.ico`, 16×16 + 32×32 PNG entries) generated deterministically with no new dependencies. Declare both in root layout `generateMetadata().icons` (SVG icon with `type: "image/svg+xml"`, ICO icon with `sizes: "any"`, `shortcut: "/favicon.ico"`). Delete the default create-next-app `src/app/favicon.ico` and the five unused default `public/*.svg` files so `/favicon.ico` serves the project icon (from `public/`) and no unused defaults remain. Add unit tests for metadata icons and Playwright E2E coverage for asset serving (`/favicon.ico`, `/icon.svg`) and icon links on home and results states.

## Alternatives Considered

### Option A: `public/icon.svg` + `public/favicon.ico` + explicit `metadata.icons` in `generateMetadata` (chosen)

- **Approach**: Serve static project assets from `public/` at clean paths `/icon.svg` and `/favicon.ico`; declare them via `generateMetadata().icons`; remove `src/app/favicon.ico` so Next's automatic metadata-file convention does not inject the default icon.
- **Pros**: Explicit, testable metadata; clean stable URLs; files served on every route by Next static serving; works identically in dev and production; easy to verify bytes against committed assets.
- **Cons**: Binary `favicon.ico` is generated once (not at build time).
- **Why chosen**: Directly matches issue scope ("Add a project-specific favicon asset and reference it in layout metadata").

### Option B: App Router metadata file conventions only (`src/app/icon.svg` + `src/app/favicon.ico`)

- **Approach**: Place icon files under `src/app/` and let Next.js auto-inject `<link>` tags.
- **Pros**: No layout metadata edits.
- **Cons**: Issue explicitly asks to reference it in layout metadata; Next may emit hashed query URLs (`/icon.svg?<hash>`) and auto-injects `<link>` without explicit `icons` in `generateMetadata`; harder to assert metadata behavior via unit tests.
- **Why not chosen**: Less explicit and doesn't align with the issue's metadata requirement or existing `generateMetadata` test pattern.

### Option C: SVG-only favicon in `metadata.icons`

- **Approach**: Reference only `/icon.svg` and delete the ICO file.
- **Pros**: Single source asset.
- **Cons**: Older browsers and some bookmark/tab surfaces request `/favicon.ico` directly; acceptance criterion specifically checks `/favicon.ico` is not the default; without a file at `/favicon.ico` the route 404s.
- **Why not chosen**: Does not satisfy `/favicon.ico` acceptance criterion reliably; ICO fallback is cheap.

## Agreed Approach

Option A. Icon design is a white capsule (medication symbol) rotated diagonally on a brand-blue (`#2563eb`) rounded square, visually consistent with the app's blue/slate palette. `public/icon.svg` is the vector source of truth; `public/favicon.ico` embeds 16×16 and 32×32 PNG renderings of the same geometry generated with a small zero-dependency Node script (zlib + PNG/ICO binaries).

## Key Decisions

- Assets at `public/icon.svg` and `public/favicon.ico`; delete `src/app/favicon.ico` and `public/{next,vercel,globe,file,window}.svg`.
- Metadata: `icons.icon` = `[{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/favicon.ico", sizes: "any" }]`, `icons.shortcut` = `"/favicon.ico"`.
- No new dependencies, no i18n changes, no config/CI changes, no visual baseline changes (page rendering unaffected).
- Delta on existing `project-setup` capability (branding assets + removal of unused create-next-app assets).

## Open Questions

- Preferred final icon format/brand asset? — Resolved: no existing brand asset; create a project-specific capsule icon and ship SVG + ICO (covers modern browsers and direct `/favicon.ico` requests).
