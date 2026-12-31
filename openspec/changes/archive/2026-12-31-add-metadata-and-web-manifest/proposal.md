## Why

`generateMetadata()` in `src/app/layout.tsx` sets only title, description, icons, and a minimal Open Graph block. There is no production `metadataBase`, canonical/robots hint, social preview image, Twitter card, or web manifest, so sharing a link yields a plain title/description without a preview image and crawlers get no canonical/robots hints. Adding committed static metadata assets and complete head metadata improves shared-link previews, crawler hints, and installability without adding dependencies or runtime generation.

## What Changes

- Add `metadataBase` (`https://aine.fyi`), `robots` (`index, follow`), canonical (`alternates.canonical: "/"`), Open Graph `url`/`type`/`siteName`/`images`, and Twitter `summary_large_image` metadata to root layout `generateMetadata()`.
- Add `manifest: "/manifest.webmanifest"` to metadata and a committed `public/manifest.webmanifest` (name, short_name, description, start_url, display standalone, theme/background colors, 192×192 and 512×512 PNG icons).
- Commit static `public/og-image.png` (1200×630), `public/icon-192.png`, and `public/icon-512.png`, derived from the existing capsule-on-blue icon.
- Add unit coverage in `src/app/layout.test.tsx` and Playwright E2E coverage in `e2e/exhaustive/metadata.spec.ts` for rendered head tags, manifest JSON, and asset serving/dimensions while preserving existing favicon/icon tests.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `project-setup`: adds requirements for production site metadata/social preview tags with a committed preview image, and for a served/linked web app manifest with committed 192×192 and 512×512 icons.

## Impact

- Affected files: `src/app/layout.tsx`, `src/app/layout.test.tsx`, `public/manifest.webmanifest`, `public/icon-192.png`, `public/icon-512.png`, `public/og-image.png`, `e2e/exhaustive/metadata.spec.ts`.
- No API, dependency, i18n catalog, query, classification, or CI changes; existing favicon assets/links remain; visual baselines should not change.
