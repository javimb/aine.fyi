# Replace Default Favicon Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Replace the default create-next-app/Vercel favicon and unused default `public/*.svg` assets with a project-specific capsule icon served at `/favicon.ico` and `/icon.svg`, declared in root layout metadata, and covered by unit + Playwright E2E tests.

**Architecture:** Static project assets live in `public/` (`icon.svg` and a zero-dependency generated 16×16+32×32 PNG-in-ICO `favicon.ico`). `src/app/layout.tsx`'s `generateMetadata()` declares both via `icons` (SVG with `type`, ICO with `sizes: "any"`, plus `shortcut`). `src/app/favicon.ico` and the five default create-next-app SVGs are deleted so Next.js does not auto-inject the default icon.

**Tech Stack:** Next.js 16 (App Router, `generateMetadata`), TypeScript, Vitest + Testing Library, Playwright Test.

**Spec:** `openspec/changes/replace-default-favicon/specs/project-setup/spec.md`

## Global Constraints

- Conventional commits; every commit must pass pre-commit gates (`npx vitest run`, `npx tsc --noEmit`, `npx lint-staged`).
- Use the pinned Node 22 toolchain for npm/npx/git/node commands (`mise exec node@22 -- <cmd>`); `openspec` CLI runs directly.
- Coverage must not decrease; `npm run test:coverage` must keep 80% line / 80% branch thresholds and `vitest.config.ts` stays untouched.
- No changes to `src/app/api/cima/route.ts`, `src/lib/query-detection.ts`, `messages/es-ES.json`, `package.json`, `package-lock.json`, `playwright.config.ts`, or CI; do not add new dependencies.
- Do not regenerate visual baselines or touch other tests/specs.
- Schema rules — Comments explain why, never what; No tests that only pin non-behavior (config or version values, file or dependency presence, constants); Versions and coordinates live where the project centralises them. Project rules — conventional commits; pre-commit gates must pass; TDD mandatory; coverage must not decrease.

## Review Focus

- Does `/favicon.ico` serve the committed project ICO bytes (not the 25931-byte create-next-app Vercel icon) and `/icon.svg` serve the project SVG at `image/svg+xml`?
- Does `generateMetadata()` declare `/icon.svg` (`type: "image/svg+xml"`) and `/favicon.ico` (`sizes: "any"`) icons plus `shortcut: "/favicon.ico"`?
- Are home and results states rendering icon links `/icon.svg` and `/favicon.ico` in `<head>`?
- Are `src/app/favicon.ico` and `public/{next,vercel,globe,file,window}.svg` removed, with only `public/icon.svg` and `public/favicon.ico` remaining?
- Must pass: `npm run test:coverage` (80/80), `npm run lint`, `npx tsc --noEmit`, `npm run build`, focused Playwright smoke + exhaustive for the new spec, and `openspec validate --all --json`.

---

## Task 1: Add project icon assets and layout metadata with TDD unit tests

**Files:**

- Modify: `src/app/layout.test.tsx`
- Modify: `src/app/layout.tsx`
- Create: `public/icon.svg`, `public/favicon.ico`
- Delete: `src/app/favicon.ico`, `public/next.svg`, `public/vercel.svg`, `public/globe.svg`, `public/file.svg`, `public/window.svg`

**Interfaces:**

- Consumes: existing `generateMetadata()` in `src/app/layout.tsx` returning `{ title, description, openGraph }`.
- Produces: `generateMetadata()` also returning `icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/favicon.ico", sizes: "any" }], shortcut: "/favicon.ico" }`; static assets `/icon.svg` and `/favicon.ico` in `public/`.

- [ ] **Step 1: Write failing metadata icon tests in `src/app/layout.test.tsx`**

Append inside `describe("RootLayout", ...)`:

```tsx
it("generateMetadata declares project icon links", async () => {
  const { generateMetadata } = await import("./layout");
  const metadata = await generateMetadata();
  expect(metadata.icons).toMatchObject({
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicon.ico",
  });
});
```

Run: `mise exec node@22 -- npx vitest run src/app/layout.test.tsx`

Expected: FAIL — `metadata.icons` is `undefined` (RED).

- [ ] **Step 2: Create `public/icon.svg`**

Write exactly:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="#2563eb"/>
  <rect x="9" y="11.5" width="14" height="9" rx="4.5" fill="#ffffff" transform="rotate(-45 16 16)"/>
</svg>
```

- [ ] **Step 3: Generate `public/favicon.ico` (16×16 + 32×32 PNG entries, no dependencies)**

Create a temporary script outside the repo and run it:

```bash
cat > /tmp/make-favicon.cjs <<'EOF'
const fs = require("fs");
const zlib = require("zlib");

function draw(size) {
  const px = new Uint8Array(size * size * 4);
  function set(x, y, r, g, b) {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
    px[i + 3] = 255;
  }
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const rad = size * 0.46;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.max(0, Math.abs(x - cx) - size * 0.3);
      const dy = Math.max(0, Math.abs(y - cy) - size * 0.3);
      if (dx * dx + dy * dy <= rad * rad * 0.34) set(x, y, 37, 99, 235);
    }
  }
  const r = size * 0.13;
  const len = size * 0.17;
  const a = -Math.PI / 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px0 = x - cx;
      const py0 = y - cy;
      const u = px0 * Math.cos(-a) - py0 * Math.sin(-a);
      const v = px0 * Math.sin(-a) + py0 * Math.cos(-a);
      if (Math.abs(u) <= len + r && Math.abs(v) <= r) {
        const uu = Math.max(0, Math.abs(u) - len);
        if (uu * uu + v * v <= r * r) set(x, y, 255, 255, 255);
      }
    }
  }
  return px;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function png(size) {
  const px = draw(size);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const si = (y * size + x) * 4;
      const di = y * (size * 4 + 1) + 1 + x * 4;
      raw[di] = px[si];
      raw[di + 1] = px[si + 1];
      raw[di + 2] = px[si + 2];
      raw[di + 3] = px[si + 3];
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
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const sizes = [16, 32];
const imgs = sizes.map((s) => png(s));
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(imgs.length, 4);
const entries = [];
let off = 6 + 16 * imgs.length;
for (let i = 0; i < imgs.length; i++) {
  const s = sizes[i];
  const e = Buffer.alloc(16);
  e[0] = s;
  e[1] = s;
  e[2] = 0;
  e[3] = 0;
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(imgs[i].length, 8);
  e.writeUInt32LE(off, 12);
  entries.push(e);
  off += imgs[i].length;
}
fs.writeFileSync(process.argv[2], Buffer.concat([header, ...entries, ...imgs]));
EOF
mise exec node@22 -- node /tmp/make-favicon.cjs public/favicon.ico
file public/favicon.ico
```

Expected: `file` reports MS Windows icon resource with 2 icons (16×16 PNG + 32×32 PNG RGBA), file starts with ICO magic `00 00 01 00`.

- [ ] **Step 4: Remove default create-next-app assets**

Run: `git rm src/app/favicon.ico public/next.svg public/vercel.svg public/globe.svg public/file.svg public/window.svg`

Expected: files deleted; only `public/icon.svg` and `public/favicon.ico` remain in `public/`.

- [ ] **Step 5: Declare icons in `generateMetadata()` in `src/app/layout.tsx`**

Inside the returned metadata object, after `description` and before `openGraph`, add:

```ts
    icons: {
      icon: [
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/favicon.ico", sizes: "any" },
      ],
      shortcut: "/favicon.ico",
    },
```

Run: `mise exec node@22 -- npx vitest run src/app/layout.test.tsx`

Expected: PASS (GREEN).

- [ ] **Step 6: Run full unit checks**

```bash
mise exec node@22 -- npm run test:coverage
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: full suite passes, coverage thresholds met (no decrease), typecheck/lint exit 0 (1 pre-existing `layout.tsx` unused-import warning allowed).

- [ ] **Commit:** `feat(branding): replace default favicon with project icon`

---

## Task 2: Add Playwright E2E coverage for favicon serving and icon links

**Files:**

- Create: `e2e/exhaustive/favicon.spec.ts`

**Interfaces:**

- Consumes: static routes `/favicon.ico` and `/icon.svg`, committed files `public/favicon.ico` and `public/icon.svg`, home route `/`, existing `/api/cima*` route-mock pattern, result `[role='article']`.
- Produces: E2E tests asserting served asset bytes/content type and `<head>` icon links on home and results states.

- [ ] **Step 1: Create `e2e/exhaustive/favicon.spec.ts`**

Write:

```ts
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";

const publicFile = (name: string) =>
  fs.readFileSync(path.join(process.cwd(), "public", name));

test.describe("favicon and project icon assets", () => {
  test("serves the project favicon.ico and icon.svg", async ({ request }) => {
    const ico = await request.get("/favicon.ico");
    expect(ico.status()).toBe(200);
    expect(ico.headers()["content-type"]).toMatch(/image/);
    expect(Buffer.from(await ico.body())).toEqual(publicFile("favicon.ico"));

    const svg = await request.get("/icon.svg");
    expect(svg.status()).toBe(200);
    expect(svg.headers()["content-type"]).toContain("image/svg+xml");
    expect(await svg.text()).toBe(publicFile("icon.svg").toString("utf8"));
  });

  test("declares project icon links on home and results states", async ({
    page,
  }) => {
    await page.route("/api/cima*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          resultados: [
            {
              nombre: "Paracetamol 650mg",
              pactivos: "paracetamol",
              aineAnalysis: { status: "GREEN", matchedAines: [] },
            },
          ],
        }),
      });
    });

    await page.goto("/");
    const iconHrefs = () =>
      page
        .locator('head link[rel="icon"]')
        .evaluateAll((links) => links.map((link) => link.getAttribute("href")));

    expect(await iconHrefs()).toEqual(
      expect.arrayContaining(["/icon.svg", "/favicon.ico"]),
    );

    await page.fill('input[type="text"]', "paracetamol");
    await page.click('button[type="submit"]');
    await page.waitForSelector("[role='article']", { timeout: 10000 });

    expect(await iconHrefs()).toEqual(
      expect.arrayContaining(["/icon.svg", "/favicon.ico"]),
    );
  });
});
```

- [ ] **Step 2: Run the E2E spec in dev and production modes**

```bash
lsof -ti :3000 | xargs kill 2>/dev/null || true
mise exec node@22 -- npx playwright test e2e/exhaustive/favicon.spec.ts --project=exhaustive
mise exec node@22 -- npm run build
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test e2e/exhaustive/favicon.spec.ts --project=smoke
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test e2e/exhaustive/favicon.spec.ts --project=exhaustive
```

Expected: PASS in both projects and production server.

- [ ] **Step 3: Verify lint/typecheck and formatting**

```bash
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: exit 0 (pre-existing `layout.tsx` warning allowed).

- [ ] **Commit:** `test(e2e): cover project favicon assets and links`

---

## Task 3: Push and Create PR

**Files:**

- No file changes beyond prior tasks plus verification/retrospective/learnings/archive artifacts created by the controller.

- [ ] **Step 1: Push branch to remote**

Run: `mise exec node@22 -- git push -u origin t3/issue-41`

Expected: branch pushed, pre-push hooks (if any) pass.

- [ ] **Step 2: Create pull request via `gh` CLI**

Run: `gh pr create --base t3/issue-44 --head t3/issue-41 --title "feat(branding): replace default favicon with project icon" --body-file <generated PR body>`

Expected: PR created and URL recorded; do not merge.
