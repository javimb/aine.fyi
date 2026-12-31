## Context Sources

- GitHub issue [#69 — Add metadataBase, robots, social image and web manifest](https://github.com/javimb/aine.fyi/issues/69) (body, labels `enhancement`/`ready`, triage comment: use `https://aine.fyi` as `metadataBase` and generate simple OG/Twitter preview and 192×192/512×512 manifest icons derived from the existing `icon.svg`)
- Current metadata: `src/app/layout.tsx` `generateMetadata()` returns `title`, `description`, `icons`, and minimal `openGraph` (`title`, `description`, `locale`)
- Current static assets: `public/favicon.ico`, `public/icon.svg` (capsule on brand-blue `#2563eb` rounded square)
- Existing specs: `openspec/specs/project-setup/spec.md` (favicon/icon metadata), `openspec/specs/i18n/spec.md` (page metadata from message catalog)
- Existing tests: `src/app/layout.test.tsx`, `e2e/exhaustive/favicon.spec.ts`, `e2e/exhaustive/search.spec.ts`
- Batch ledger: `openspec/batches/2026-12-31-issues-69-68-67-66-58.md`

## Design Summary

Extend root layout `generateMetadata()` with a constant `metadataBase` of `https://aine.fyi`, explicit `robots: { index: true, follow: true }`, a canonical link (`alternates.canonical: "/"`), richer Open Graph metadata (`url`, `type`, `siteName`, `images`), a Twitter `summary_large_image` card, and a manifest link (`manifest: "/manifest.webmanifest"`). Keep the existing icon declarations unchanged. Add four static committed assets under `public/`: `manifest.webmanifest`, 192×192 and 512×512 PNG app icons derived from the existing capsule icon geometry, and a 1200×630 PNG social preview image (brand-blue background with the white capsule). Cover metadata values in `src/app/layout.test.tsx` and rendered head tags plus asset serving/dimensions/manifest JSON in `e2e/exhaustive/metadata.spec.ts`.

## Alternatives Considered

### Option A: Static `public/` assets plus explicit `generateMetadata()` fields (chosen)

- **Approach**: Commit `public/manifest.webmanifest`, `public/icon-192.png`, `public/icon-512.png`, and `public/og-image.png`; declare `metadataBase`, `robots`, `alternates.canonical`, Open Graph, Twitter, and `manifest` directly in `generateMetadata()`.
- **Pros**: Matches the issue requirement that the social preview is a committed asset with no runtime generation; no new dependencies; stable clean URLs; metadata and assets are directly unit- and E2E-testable; works identically in dev and production.
- **Cons**: Binary PNGs are generated once (not at build time); manifest JSON is hand-maintained.
- **Why chosen**: Directly satisfies all acceptance criteria and the issue triage guidance while keeping the change small.

### Option B: Next.js app-dir metadata routes (`src/app/manifest.ts`, `src/app/opengraph-image.tsx`)

- **Approach**: Use Next.js file conventions to generate the manifest and Open Graph image at request/build time.
- **Pros**: Typed manifest generation; no static manifest file.
- **Cons**: `opengraph-image.tsx` generates the image at runtime/build with ImageResponse and edges, conflicting with the issue note "must be a committed asset (no runtime generation)"; harder to assert exact committed bytes; adds extra route surface.
- **Why not chosen**: Contradicts the explicit no-runtime-generation constraint and makes asset verification less direct.

### Option C: Env-driven `metadataBase` plus minimal Open Graph only

- **Approach**: Read `NEXT_PUBLIC_SITE_URL` with a fallback and add only `openGraph.images`, skipping `robots`/Twitter/canonical.
- **Pros**: Deploy-portable origin.
- **Cons**: Triage pins `https://aine.fyi`; leaves robots/canonical/Twitter acceptance criteria unmet; adds configuration that is not needed for the single production origin.
- **Why not chosen**: Does not satisfy the issue scope or acceptance criteria.

## Agreed Approach

Option A. Keep the production origin as a code constant (`https://aine.fyi`), emit canonical plus robots and Open Graph/Twitter tags with a committed 1200×630 `/og-image.png`, and serve a committed `/manifest.webmanifest` with 192×192 and 512×512 PNG icons generated from the existing capsule-on-blue icon geometry. Existing favicon/icon metadata and assets are preserved.

## Key Decisions

- `metadataBase` = `new URL("https://aine.fyi")` (constant; no localhost in production).
- Canonical is implemented as `alternates: { canonical: "/" }`; the issue note "no alternates needed yet" is interpreted as no locale/hreflang alternates, while the acceptance criterion explicitly requires a canonical link.
- `robots` = `{ index: true, follow: true }`.
- Open Graph: `url: "/"`, `type: "website"`, `siteName: t("title")`, `images: [{ url: "/og-image.png", width: 1200, height: 630, alt: t("title"), type: "image/png" }]`; title/description/locale stay sourced from the message catalog.
- Twitter: `card: "summary_large_image"`, `title`, `description`, `images: ["/og-image.png"]`.
- Manifest: `name` = `messages.app.title`, `short_name` = `"AINE"`, `description` = `messages.app.description`, `start_url: "/"`, `display: "standalone"`, `background_color: "#ffffff"`, `theme_color: "#2563eb"`, and 192/512 PNG icons.
- Assets are committed; PNG generation uses a temporary zero-dependency Node script (not committed), following the existing favicon precedent.
- Delta on existing `project-setup` capability adds requirements for site metadata/social preview and the web manifest/icons.

## Open Questions

- None — all decisions resolved from the issue, triage comment, and existing asset/test patterns.
