## Context

`src/app/layout.tsx` builds metadata with `generateMetadata()` from the `app` message catalog: `title`, `description`, `icons` (project `/icon.svg` + `/favicon.ico`), and a minimal `openGraph` (`title`, `description`, `locale`). There is no `metadataBase`, canonical URL, robots directive, social preview image, Twitter card, or web manifest. `public/` currently contains only `favicon.ico` and `icon.svg` (blue rounded square with a white rotated capsule). Sharing a link shows only title/description, and crawlers receive no canonical/robots hints.

## Goals / Non-Goals

**Goals:**

- Set `metadataBase` to the production origin `https://aine.fyi` so relative metadata URLs resolve absolutely (no localhost in production).
- Emit canonical, robots, Open Graph (`url`, `type`, `siteName`, `images`), and Twitter card metadata (with a preview image) on `/`.
- Serve a valid `/manifest.webmanifest` linked from the document head, with 192×192 and 512×512 PNG icons that exist under `public/`.
- Commit a static 1200×630 social preview image under `public/` (no runtime generation).
- Cover metadata values with unit tests and rendered head tags/static assets with Playwright E2E tests while keeping existing favicon and visual tests passing.

**Non-Goals:**

- No locale/hreflang alternates (single locale `es-ES`).
- No PWA service worker, offline caching, or push notifications.
- No new dependencies, runtime image generation, API/route changes, i18n catalog changes, or visual baseline changes.
- No changes to existing favicon/icon links or assets.

## Decisions

### D1: Metadata base, canonical, and robots

Add `metadataBase: new URL("https://aine.fyi")`, `robots: { index: true, follow: true }`, and `alternates: { canonical: "/" }` in `generateMetadata()`. A constant origin matches the triage decision and avoids environment-dependent localhost URLs in production. `alternates.canonical` is required by the acceptance criterion "`/` emits canonical"; the "no alternates" note refers to locale/hreflang alternates, not the canonical link. Next resolves `/` against `metadataBase`; for the root path with no query, Next.js 16 serializes the origin `https://aine.fyi` (no trailing slash) unless `trailingSlash: true` is set, so tests assert the origin form.

### D2: Open Graph and Twitter metadata

Extend `openGraph` to:

```ts
openGraph: {
  title: t("title"),
  description: t("description"),
  url: "/",
  type: "website",
  siteName: t("title"),
  locale: locale.replace("-", "_"),
  images: [
    {
      url: "/og-image.png",
      width: 1200,
      height: 630,
      alt: t("title"),
      type: "image/png",
    },
  ],
},
twitter: {
  card: "summary_large_image",
  title: t("title"),
  description: t("description"),
  images: ["/og-image.png"],
},
```

All user-facing text stays sourced from the existing `app.title`/`app.description` message keys; no i18n catalog changes.

### D3: Static manifest and committed PNG assets

Add `manifest: "/manifest.webmanifest"` to the metadata (Next emits `<link rel="manifest" href="/manifest.webmanifest">`). Create `public/manifest.webmanifest`:

```json
{
  "name": "¿Es un AINE?",
  "short_name": "AINE",
  "description": "Comprueba si un medicamento contiene algún AINE",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#2563eb",
  "icons": [
    {
      "src": "/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

Generate the PNGs once with a temporary zero-dependency Node script (zlib PNG encoder + 4×4/2×2 supersampling) and commit the binaries without committing the script:

- `public/icon-192.png` and `public/icon-512.png`: exact `icon.svg` geometry — rounded blue square `#2563eb` (corner radius 7/32 of size, transparent corners) with the white capsule `14/32 × 9/32`, radius `4.5/32`, rotated `-45°` at center.
- `public/og-image.png` (1200×630): solid brand-blue `#2563eb` background with the white capsule scaled to 360×230 px, radius 115 px, rotated `-45°`, centered.

The temp script must fail the task if `file`/PNG dimensions are not 192×192, 512×512, and 1200×630.

### D4: Test strategy

- Unit (`src/app/layout.test.tsx`): extend `generateMetadata()` assertions for `metadataBase` = `https://aine.fyi/`, `robots` `{ index: true, follow: true }`, `alternates.canonical` `"/"`, Open Graph `url`/`type`/`siteName`/`images`, Twitter `card`/`title`/`description`/`images`, and `manifest` `"/manifest.webmanifest"`; keep existing title/description/locale/icon assertions.
- E2E (`e2e/exhaustive/metadata.spec.ts`, auto-discovered by smoke + exhaustive):
  - `GET /manifest.webmanifest` returns 200 with JSON containing expected fields and two icons with 192×192/512×512 sizes/types.
  - `GET /og-image.png`, `/icon-192.png`, `/icon-512.png` return 200 `image/png`, bytes equal the committed `public/` files, and PNG IHDR dimensions are 1200×630, 192×192, 512×512.
  - `/` head contains canonical `https://aine.fyi`, robots `index, follow`, `og:url` `https://aine.fyi`, `og:type` `website`, `og:site_name`/`og:title` = `messages.app.title`, `og:description` = `messages.app.description`, `og:image` `https://aine.fyi/og-image.png` with width 1200/height 630, `twitter:card` `summary_large_image`, `twitter:image` `https://aine.fyi/og-image.png`, and manifest link `/manifest.webmanifest`; existing icon links remain.

## Risks / Trade-offs

- [Next.js resolves relative metadata URLs only when `metadataBase` is set] → `metadataBase` is a module-local constant `new URL("https://aine.fyi")`; E2E asserts absolute `og:url`, `og:image`, canonical, and Twitter image in rendered HTML.
- [`og:image`/Twitter tag emission can vary in tag shape (`property` vs `name`)] → assert standard Next-emitted selectors (`meta[property="og:image"]`, `meta[name="twitter:image"]`) that existing Next metadata conventions produce; run the E2E in dev and production.
- [Hand-generated PNGs could be invalid or wrong dimensions] → PNG IHDR is asserted in E2E and verified with `file`/dimensions during implementation; transparent corners on app icons are composited with premultiplied alpha to avoid dark fringes.
- [Manifest content-type from static serving may be `application/manifest+json` or `application/json`] → E2E asserts status 200, JSON parse, and a JSON-ish `content-type` substring (`json`) plus exact fields.
- [Head metadata changes could affect existing favicon E2E or visual tests] → existing `icons` object is untouched; visual tests screenshot page content, not head; run full unit + focused E2E + visual suite.

## Migration Plan

Static metadata/assets change only; no data or API impact. Rollback is reverting the branch. Existing `/?q=` deep links, routes, favicon links, and UI remain unchanged. After archive, the `project-setup` spec gains the two added requirements.
