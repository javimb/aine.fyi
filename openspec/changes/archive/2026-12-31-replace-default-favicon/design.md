## Context

The app was bootstrapped with create-next-app, leaving `src/app/favicon.ico` (the default Vercel/Next icon) and unused `public/{next,vercel,globe,file,window}.svg` assets. `src/app/layout.tsx` generates metadata (`title`, `description`, `openGraph`) from the message catalog but declares no `icons`. Next.js App Router serves `src/app/favicon.ico` automatically at `/favicon.ico`, so the default Vercel icon is served on all routes and shown in browser tabs.

## Goals / Non-Goals

**Goals:**

- Serve a project-specific icon at `/favicon.ico` (multi-size ICO) and `/icon.svg` (SVG) on all routes.
- Declare the icon links from root layout `generateMetadata()`.
- Remove unused create-next-app default assets (`src/app/favicon.ico`, `public/{next,vercel,globe,file,window}.svg`).
- Cover asset serving and metadata links with unit + Playwright E2E tests.

**Non-Goals:**

- No rebranding of in-app UI, color tokens, or copy.
- No PWA manifest, apple-touch-icon set, social share image, or theme-color changes.
- No new dependencies, build tooling, or runtime image generation.
- No visual baseline regeneration (favicon is not part of page screenshots).

## Decisions

### D1: Static assets in `public/` with explicit metadata

Create `public/icon.svg` and `public/favicon.ico`, delete `src/app/favicon.ico`, and declare in `generateMetadata()`:

```ts
icons: {
  icon: [
    { url: "/icon.svg", type: "image/svg+xml" },
    { url: "/favicon.ico", sizes: "any" },
  ],
  shortcut: "/favicon.ico",
},
```

Reading from `public/` gives stable URLs `/icon.svg` and `/favicon.ico` served on every route, and explicit metadata makes the links unit-testable via `generateMetadata()` and E2E-testable in the rendered `<head>`. Deleting `src/app/favicon.ico` prevents Next's automatic metadata-file convention from injecting a conflicting link.

### D2: Project icon design — capsule on brand blue

`public/icon.svg` is a 32×32 viewBox SVG: a rounded square (`rx=7`, fill `#2563eb`) containing a white capsule shape rotated -45° (rounded rect centered at 16,16). This is a recognizable medication symbol matching the app's purpose and blue primary palette, with no text or external references.

### D3: Deterministic zero-dependency ICO generation

`public/favicon.ico` is generated once from the same geometry using a small Node script (built-in `zlib` only): render 16×16 and 32×32 RGBA pixel buffers (rounded blue square + anti-alias-free white rotated capsule), encode each as PNG (IHDR/IDAT/IEND with CRC32), then wrap in an ICO container with two entries (`width/height` bytes, planes=1, bpp=32, byte offsets). No script or dependency is committed; the binary asset is committed. Expected file starts with ICO magic `00 00 01 00` and contains PNG payloads.

### D4: Test strategy

- Unit (`src/app/layout.test.tsx`): `generateMetadata()` returns `icons.icon` with `/icon.svg` (`type: "image/svg+xml"`) and `/favicon.ico` (`sizes: "any"`), and `icons.shortcut === "/favicon.ico"`.
- E2E (`e2e/exhaustive/favicon.spec.ts`, auto-discovered by both `smoke` and `exhaustive` projects):
  - `GET /favicon.ico` returns 200 with image content-type and bytes identical to `public/favicon.ico`; `GET /icon.svg` returns 200 with `image/svg+xml` and text identical to `public/icon.svg`.
  - Home page and results state `<head>` declare icon links whose hrefs include `/icon.svg` and `/favicon.ico`.
- Default asset removal is verified by `git status`/file listing at verification (not a test asserting file absence, to avoid non-behavior tests).

## Risks / Trade-offs

- [Browsers pick different icon links when both SVG and ICO are declared] → Both files contain the same capsule-on-blue design, so either yields the project icon; ICO also covers direct `/favicon.ico` requests.
- [`src/app/favicon.ico` removal could change metadata link emission] → explicit `metadata.icons` emits both links; E2E asserts them in rendered `<head>`.
- [Binary ICO generation could produce an invalid file] → file validated with `file` (MS Windows icon resource, 2 icons, PNG entries) and E2E compares served bytes to the committed file; hardcoded 16/32 sizes and CRC implementation are deterministic.
- [Dev vs production content-type differences for static assets] → E2E asserts `image/` substring for ICO and exact `image/svg+xml` for SVG, which Next serves consistently on both.

## Migration Plan

Normal frontend/static-asset change; no data or API impact. Rollback is reverting the branch. Existing `/?q=` deep links and all routes keep working unchanged.
