# Add Metadata and Web Manifest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Add production `metadataBase`, canonical/robots hints, Open Graph/Twitter preview metadata with a committed 1200×630 image, and a linked web manifest with committed 192×192/512×512 icons, covered by unit and Playwright E2E tests.

**Architecture:** Extend root layout `generateMetadata()` with static metadata fields sourced from the existing `app` message catalog. Commit `public/manifest.webmanifest` plus three PNG assets generated once from the existing capsule-on-blue icon geometry. Cover metadata object values in `src/app/layout.test.tsx` and rendered head tags/asset bytes/dimensions in `e2e/exhaustive/metadata.spec.ts`.

**Tech Stack:** Next.js 16 (App Router `generateMetadata`), TypeScript, Vitest + Testing Library, Playwright Test.

**Spec:** `openspec/changes/add-metadata-and-web-manifest/specs/project-setup/spec.md`
**Design:** `openspec/changes/add-metadata-and-web-manifest/design.md`
**Proposal:** `openspec/changes/add-metadata-and-web-manifest/proposal.md`

**Branch:** `t3/issue-69` (based on `main`)

## Global Constraints

- Conventional commits; every commit must pass pre-commit gates (`npx vitest run`, `npx tsc --noEmit`, `npx lint-staged`).
- Use the pinned Node 22 toolchain for npm/npx/git/node commands (`mise exec node@22 -- <cmd>`); `openspec` CLI runs directly.
- Coverage must not decrease; `npm run test:coverage` must keep 80% line / 80% branch thresholds and `vitest.config.ts` stays untouched.
- No new dependencies; no changes to `messages/es-ES.json`, API routes, `playwright.config.ts`, CI, or visual baselines.
- Keep existing icon metadata and assets unchanged (`public/icon.svg`, `public/favicon.ico`); `public/` files are already ignored by Prettier.
- Schema rules — Comments explain why, never what; No tests that only pin non-behavior (config or version values, file or dependency presence, constants); Versions and coordinates live where the project centralises them. Project rules — conventional commits; pre-commit gates must pass; TDD mandatory; coverage must not decrease.

## Review Focus

- `metadataBase` resolves to `https://aine.fyi` (never localhost) and `/` emits canonical `https://aine.fyi` plus robots `index, follow`.
- Open Graph/Twitter tags use catalog-sourced title/description, absolute URLs (`https://aine.fyi/og-image.png`), and dimensions 1200×630.
- `/manifest.webmanifest` is served as JSON and linked in the document head; declared icon paths exist with 192×192/512×512 PNG dimensions and committed bytes.
- Existing favicon/icon links and existing E2E/visual tests are unaffected.
- PNG assets are valid RGBA PNGs with transparent rounded corners for app icons and no runtime generation.

---

## Task 1: Add metadata fields and committed static assets with unit tests

**Files:**

- Modify: `src/app/layout.test.tsx`
- Modify: `src/app/layout.tsx`
- Create: `public/manifest.webmanifest`, `public/icon-192.png`, `public/icon-512.png`, `public/og-image.png`

**Interfaces:**

- Consumes: existing `generateMetadata()` in `src/app/layout.tsx` returning `{ title, description, icons, openGraph }`.
- Produces: `generateMetadata()` also returning `metadataBase: new URL("https://aine.fyi")`, `robots: { index: true, follow: true }`, `alternates: { canonical: "/" }`, `manifest: "/manifest.webmanifest"`, `openGraph` with `url: "/"`, `type: "website"`, `siteName: title`, `images: [{ url: "/og-image.png", width: 1200, height: 630, alt: title, type: "image/png" }]`, and `twitter: { card: "summary_large_image", title, description, images: ["/og-image.png"] }`; static assets `/manifest.webmanifest`, `/icon-192.png`, `/icon-512.png`, `/og-image.png` in `public/`.

- [x] **Step 1: Write failing metadata test in `src/app/layout.test.tsx`**

Append inside `describe("RootLayout", ...)`:

```tsx
it("generateMetadata sets production metadataBase, robots, canonical, social cards, and manifest", async () => {
  const { generateMetadata } = await import("./layout");
  const metadata = await generateMetadata();
  expect(metadata.metadataBase?.toString()).toBe("https://aine.fyi/");
  expect(metadata.robots).toEqual({ index: true, follow: true });
  expect(metadata.alternates?.canonical).toBe("/");
  expect(metadata.manifest).toBe("/manifest.webmanifest");
  expect(metadata.openGraph).toMatchObject({
    url: "/",
    type: "website",
    siteName: "¿Es un AINE?",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "¿Es un AINE?",
        type: "image/png",
      },
    ],
  });
  expect(metadata.twitter).toMatchObject({
    card: "summary_large_image",
    title: "¿Es un AINE?",
    description: "Comprueba si un medicamento contiene algún AINE",
    images: ["/og-image.png"],
  });
});
```

Run: `mise exec node@22 -- npx vitest run src/app/layout.test.tsx`

Expected: FAIL — `metadata.metadataBase` is `undefined` (RED).

- [x] **Step 2: Generate committed PNG assets with a temporary zero-dependency script**

Create and run a temporary script outside the repo (do NOT commit the script):

```bash
cat > /tmp/gen-metadata-assets.cjs <<'EOF'
const fs = require("fs");
const zlib = require("zlib");

const BLUE = [37, 99, 235];
const WHITE = [255, 255, 255];

function insideRoundedRect(x, y, x0, y0, w, h, r) {
  const cx = x0 + w / 2;
  const cy = y0 + h / 2;
  const dx = Math.abs(x - cx) - (w / 2 - r);
  const dy = Math.abs(y - cy) - (h / 2 - r);
  if (dx <= 0 && dy <= 0) return true;
  const qx = Math.max(dx, 0);
  const qy = Math.max(dy, 0);
  return qx * qx + qy * qy <= r * r;
}

function insideRotatedRoundedRect(x, y, cx, cy, w, h, r, angleDeg) {
  const a = (-angleDeg * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  const lx = dx * Math.cos(a) - dy * Math.sin(a);
  const ly = dx * Math.sin(a) + dy * Math.cos(a);
  return insideRoundedRect(lx, ly, -w / 2, -h / 2, w, h, r);
}

function iconPixel(x, y) {
  if (!insideRoundedRect(x, y, 0, 0, 1, 1, 7 / 32)) return [0, 0, 0, 0];
  if (
    insideRotatedRoundedRect(x, y, 0.5, 0.5, 14 / 32, 9 / 32, 4.5 / 32, -45)
  ) {
    return [...WHITE, 255];
  }
  return [...BLUE, 255];
}

function ogPixel(x, y) {
  // Scale normalized coordinates to the 1200×630 pixel canvas so the
  // rotation and capsule metrics stay uniform on both axes.
  const px = x * 1200;
  const py = y * 630;
  if (insideRotatedRoundedRect(px, py, 600, 315, 360, 230, 115, -45)) {
    return [...WHITE, 255];
  }
  return [...BLUE, 255];
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function encodePng(width, height, pixelFn, samples) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  const step = 1 / samples;
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = (x + (sx + 0.5) * step) / width;
          const py = (y + (sy + 0.5) * step) / height;
          const c = pixelFn(px, py);
          const alpha = c[3] / 255;
          r += c[0] * alpha;
          g += c[1] * alpha;
          b += c[2] * alpha;
          a += c[3];
        }
      }
      const n = samples * samples;
      const outA = a / n;
      const alpha = outA / 255;
      const di = row + 1 + x * 4;
      raw[di] = alpha > 0 ? Math.round(r / n / alpha) : 0;
      raw[di + 1] = alpha > 0 ? Math.round(g / n / alpha) : 0;
      raw[di + 2] = alpha > 0 ? Math.round(b / n / alpha) : 0;
      raw[di + 3] = Math.round(outA);
    }
  }
  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outDir = process.argv[2];
fs.writeFileSync(`${outDir}/icon-192.png`, encodePng(192, 192, iconPixel, 4));
fs.writeFileSync(`${outDir}/icon-512.png`, encodePng(512, 512, iconPixel, 4));
fs.writeFileSync(`${outDir}/og-image.png`, encodePng(1200, 630, ogPixel, 2));
EOF
mise exec node@22 -- node /tmp/gen-metadata-assets.cjs public
file public/icon-192.png public/icon-512.png public/og-image.png
```

Expected: `file` reports PNG image data 192 x 192 RGBA, 512 x 512 RGBA, and 1200 x 630 RGBA.

- [x] **Step 3: Create `public/manifest.webmanifest`**

Write exactly:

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

- [x] **Step 4: Update `generateMetadata()` in `src/app/layout.tsx`**

Replace the returned object in `generateMetadata()` with:

```ts
const title = t("title");
const description = t("description");

return {
  metadataBase: new URL("https://aine.fyi"),
  title,
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: "/" },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
  },
  openGraph: {
    title,
    description,
    url: "/",
    type: "website",
    siteName: title,
    locale: locale.replace("-", "_"),
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: title,
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og-image.png"],
  },
};
```

Run: `mise exec node@22 -- npx vitest run src/app/layout.test.tsx`

Expected: PASS (GREEN).

- [x] **Step 5: Run full unit checks**

```bash
mise exec node@22 -- npm run test:coverage
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: full suite passes, coverage thresholds met (no decrease), typecheck/lint exit 0 (1 pre-existing `layout.tsx` unused-import warning allowed).

- [x] **Commit:** `feat(metadata): add site metadata, social image and web manifest`

---

## Task 2: Add Playwright E2E coverage for metadata tags and static assets

**Files:**

- Create: `e2e/exhaustive/metadata.spec.ts`

**Interfaces:**

- Consumes: static routes `/manifest.webmanifest`, `/icon-192.png`, `/icon-512.png`, `/og-image.png`, committed files under `public/`, home route `/`, and `messages/es-ES.json` `app.title`/`app.description`.
- Produces: E2E coverage asserting manifest JSON/link, PNG asset bytes/dimensions, and rendered head metadata tags.

- [x] **Step 1: Create `e2e/exhaustive/metadata.spec.ts`**

Write:

```ts
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import messages from "../../messages/es-ES.json";

const publicFile = (name: string) =>
  fs.readFileSync(path.join(process.cwd(), "public", name));

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

const pngSize = (bytes: Buffer) => {
  expect(bytes.subarray(0, 8)).toEqual(PNG_SIGNATURE);
  expect(bytes.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
};

test.describe("site metadata and web manifest", () => {
  test("serves manifest and committed icon/preview PNG assets with expected dimensions", async ({
    request,
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    expect(manifestRes.headers()["content-type"]).toContain("json");
    expect(await manifestRes.json()).toMatchObject({
      name: messages.app.title,
      short_name: "AINE",
      description: messages.app.description,
      start_url: "/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#2563eb",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    });

    for (const [name, size] of [
      ["icon-192.png", { width: 192, height: 192 }],
      ["icon-512.png", { width: 512, height: 512 }],
      ["og-image.png", { width: 1200, height: 630 }],
    ] as const) {
      const res = await request.get(`/${name}`);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("image/png");
      const body = Buffer.from(await res.body());
      expect(body).toEqual(publicFile(name));
      expect(pngSize(body)).toEqual(size);
    }
  });

  test("emits canonical, robots, Open Graph, Twitter, and manifest head tags on the home page", async ({
    page,
  }) => {
    await page.goto("/");
    const content = async (selector: string) => {
      const locator = page.locator(selector);
      await expect(locator).toHaveCount(1);
      return locator.getAttribute("content");
    };
    const href = async (selector: string) => {
      const locator = page.locator(selector);
      await expect(locator).toHaveCount(1);
      return locator.getAttribute("href");
    };

    expect(await href('head link[rel="canonical"]')).toBe("https://aine.fyi");
    expect(await href('head link[rel="manifest"]')).toBe(
      "/manifest.webmanifest",
    );
    expect(await content('head meta[name="robots"]')).toBe("index, follow");
    expect(await content('head meta[property="og:url"]')).toBe(
      "https://aine.fyi",
    );
    expect(await content('head meta[property="og:type"]')).toBe("website");
    expect(await content('head meta[property="og:site_name"]')).toBe(
      messages.app.title,
    );
    expect(await content('head meta[property="og:title"]')).toBe(
      messages.app.title,
    );
    expect(await content('head meta[property="og:description"]')).toBe(
      messages.app.description,
    );
    expect(await content('head meta[property="og:image"]')).toBe(
      "https://aine.fyi/og-image.png",
    );
    expect(await content('head meta[property="og:image:width"]')).toBe("1200");
    expect(await content('head meta[property="og:image:height"]')).toBe("630");
    expect(await content('head meta[property="og:image:alt"]')).toBe(
      messages.app.title,
    );
    expect(await content('head meta[property="og:image:type"]')).toBe(
      "image/png",
    );
    expect(await content('head meta[property="og:locale"]')).toBe("es_ES");
    expect(await content('head meta[name="twitter:card"]')).toBe(
      "summary_large_image",
    );
    expect(await content('head meta[name="twitter:title"]')).toBe(
      messages.app.title,
    );
    expect(await content('head meta[name="twitter:description"]')).toBe(
      messages.app.description,
    );
    expect(await content('head meta[name="twitter:image"]')).toBe(
      "https://aine.fyi/og-image.png",
    );
  });
});
```

- [x] **Step 2: Run focused E2E in dev and production modes**

```bash
mise exec node@22 -- npx playwright test e2e/exhaustive/metadata.spec.ts e2e/exhaustive/favicon.spec.ts --project=exhaustive
mise exec node@22 -- npm run build
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test e2e/exhaustive/metadata.spec.ts e2e/exhaustive/favicon.spec.ts --project=smoke
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test e2e/exhaustive/metadata.spec.ts e2e/exhaustive/favicon.spec.ts --project=exhaustive
```

Expected: PASS in both projects and production server. If Next emits a tag shape different from the assertion (e.g. absolute manifest href), report it to the controller rather than weakening the spec; the controller will rule.

- [x] **Step 3: Verify lint/typecheck and formatting**

```bash
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
mise exec node@22 -- npx prettier --check src/app/layout.tsx src/app/layout.test.tsx e2e/exhaustive/metadata.spec.ts
```

Expected: exit 0 (1 pre-existing `layout.tsx` warning allowed).

- [x] **Commit:** `test(e2e): cover metadata tags and manifest assets`

---

## Task 3: Push and Create PR

**Files:**

- No file changes beyond prior tasks plus verification/retrospective/learnings/archive artifacts created by the controller.

- [ ] **Step 1: Push branch to remote**

Run: `mise exec node@22 -- git push -u origin t3/issue-69`

Expected: branch pushed, pre-push hooks (if any) pass.

- [ ] **Step 2: Create pull request via `gh` CLI**

Run: `gh pr create --base main --head t3/issue-69 --title "feat(metadata): add site metadata, social image and web manifest" --body-file <generated PR body>`

Expected: PR created and URL recorded; do not merge.
