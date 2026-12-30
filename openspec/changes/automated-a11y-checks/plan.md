# Automated Accessibility Checks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Add a Playwright + axe-core accessibility audit gated at WCAG 2.1 A/AA that runs in the existing required `e2e` CI job, fix the pre-existing contrast violations it exposes, and document local invocation and the waiver policy.

**Architecture:** Add a fourth serial Playwright project `a11y` (`e2e/a11y/`) using `@axe-core/playwright` with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`. Tests audit home, all four result statuses, empty results, and the scanner overlay (fake camera + denied permission). A pure waiver filter (empty initial waiver list) enforces unwaived-violation failure. Fix existing contrast violations by darkening `:root` tokens and making the scanner permission-denied dismiss button text white, then regenerate macOS/Linux visual baselines. Run the a11y project as a step in the existing `e2e` CI job after visual tests.

**Tech Stack:** Next.js 16, TypeScript, Playwright Test `1.66.1`, `@axe-core/playwright` `4.14.1` (+ `axe-core` `4.14.1`), Docker (`mcr.microsoft.com/playwright:v1.66.1-noble`), GitHub Actions, npm scripts, OpenSpec.

**Spec:** `openspec/changes/automated-a11y-checks/specs/quality-pipeline/spec.md`, `specs/ui-system/spec.md`, `specs/barcode-scanner/spec.md`

## Global Constraints

- Conventional commits; every commit must pass pre-commit gates (`npx vitest run`, `npx tsc --noEmit`, `npx lint-staged`).
- Use the pinned Node 22 toolchain for npm commands (`mise exec node@22 -- npm ...`); `package-lock.json` must be generated with Node 22 / npm 10, never Node 26/npm 11.
- Coverage must not decrease; `npm run test:coverage` must keep 80% line / 80% branch thresholds and `vitest.config.ts` must stay untouched.
- New dependency is dev-only: `@axe-core/playwright`; no production/runtime dependency additions.
- Do not change application logic, ARIA roles/labels, focus/Escape behavior, i18n messages, or data files.
- Existing smoke/exhaustive/visual tests and CI order (smoke → exhaustive → visual → a11y) stay intact; smoke/exhaustive must not pick up `e2e/a11y` tests.
- Gating tags are exactly `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`; initial `A11Y_WAIVERS` list must be empty.
- Commits dispatch: schema rules — Comments explain why, never what; No tests that only pin non-behavior (config or version values, file or dependency presence, constants); Versions and coordinates live where the project centralises them. Project rules — conventional commits; pre-commit gates must pass; coverage must not decrease.

## Review Focus

- Does `npx playwright test --project=a11y` pass all audits with an empty waiver list, and does `npx playwright test --project=smoke --list` / `--project=exhaustive --list` exclude `e2e/a11y/*`?
- Does the a11y project use only route/media mocks (no live CIMA or real camera) and run serially?
- Does an unwaived violation fail with rule ID/impact/target/summary, while matching rule+target waivers filter only that node (covered by `waivers.spec.ts`)?
- Are the new token values AA-compliant and do both macOS and Linux visual baselines match (`npm run test:e2e:visual` locally; pinned Docker image for Linux)?
- Is the a11y step in the existing `e2e` CI job after visual tests, failing the required check without `continue-on-error`?
- Do `npm run test:coverage` (80/80), `npm run lint`, and `npx tsc --noEmit` stay green with no `src` behavior/ARIA changes?

---

## Task 1: Add a11y Playwright project, axe audit spec, and waiver filter (RED)

**Files:**

- Modify: `package.json`, `package-lock.json`
- Modify: `playwright.config.ts`
- Create: `e2e/a11y/waivers.ts`
- Create: `e2e/a11y/waivers.spec.ts`
- Create: `e2e/a11y/a11y.spec.ts`

**Interfaces:**

- Consumes: existing Playwright `webServer`/`PW_PROD_SERVER`/`CI` production-server behavior, `devices["Desktop Chrome"]`, `SearchResult` type from `src/components/search-bar.tsx`, `/api/cima*` route-mock pattern.
- Produces: Playwright project named `a11y`; `AXE_TAGS` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`); `A11yWaiver`, `A11Y_WAIVERS`, `filterUnwaivedViolations` from `e2e/a11y/waivers.ts`; CLI `npx playwright test --project=a11y`.

- [x] **Step 1: Install `@axe-core/playwright` as a devDependency with the pinned Node 22 toolchain**

Run:

```bash
mise exec node@22 -- npm ci
mise exec node@22 -- npm install --save-dev @axe-core/playwright
```

Expected: `package.json` devDependencies includes `"@axe-core/playwright": "^4.14.1"`; `package-lock.json` updated by npm 10; `mise exec node@22 -- node -e "console.log(require('@axe-core/playwright/package.json').version)"` is not possible via exports, instead verify with `mise exec node@22 -- npm ls @axe-core/playwright axe-core --depth=1` (shows 4.14.x).

`No new test: dependency declaration/install has no unit-test seam; verified by a11y Playwright run and npm ls.`

- [x] **Step 2: Write failing unit-style tests for the waiver filter**

Create `e2e/a11y/waivers.spec.ts` with Playwright `test`/`expect` (no browser fixtures) covering `filterUnwaivedViolations`:

```ts
import { test, expect } from "@playwright/test";
import { filterUnwaivedViolations, type A11yWaiver } from "./waivers";

type Violation = Parameters<typeof filterUnwaivedViolations>[0][number];

function violation(id: string, targets: string[]): Violation {
  return {
    id,
    impact: "serious",
    help: `${id} help`,
    description: `${id} description`,
    helpUrl: "https://example.test",
    tags: ["wcag2aa"],
    nodes: targets.map((target) => ({
      any: [],
      all: [],
      none: [],
      impact: "serious",
      html: `<div>${target}</div>`,
      target: [target],
      failureSummary: "Fix any of the following",
    })),
  } as Violation;
}

test.describe("filterUnwaivedViolations", () => {
  test("drops nodes matching both rule id and exact target selector", () => {
    const waivers: A11yWaiver[] = [
      { rule: "color-contrast", target: ".disclaimer", reason: "tracked" },
    ];
    const result = filterUnwaivedViolations(
      [violation("color-contrast", [".disclaimer"])],
      waivers,
    );
    expect(result).toEqual([]);
  });

  test("keeps a violation when only the selector matches a different rule", () => {
    const waivers: A11yWaiver[] = [
      { rule: "image-alt", target: ".disclaimer", reason: "tracked" },
    ];
    const result = filterUnwaivedViolations(
      [violation("color-contrast", [".disclaimer"])],
      waivers,
    );
    expect(result).toHaveLength(1);
    expect(result[0].nodes).toHaveLength(1);
  });

  test("keeps a violation when only the rule matches a different selector", () => {
    const waivers: A11yWaiver[] = [
      { rule: "color-contrast", target: ".other", reason: "tracked" },
    ];
    const result = filterUnwaivedViolations(
      [violation("color-contrast", [".disclaimer"])],
      waivers,
    );
    expect(result).toHaveLength(1);
  });

  test("retains unwaived nodes from a partially waived violation", () => {
    const waivers: A11yWaiver[] = [
      { rule: "color-contrast", target: ".waived", reason: "tracked" },
    ];
    const result = filterUnwaivedViolations(
      [violation("color-contrast", [".waived", ".unwaived"])],
      waivers,
    );
    expect(result).toHaveLength(1);
    expect(result[0].nodes.map((n) => n.target)).toEqual([[".unwaived"]]);
  });
});
```

Run: `mise exec node@22 -- npx playwright test --project=a11y` (after Step 3 config, or `npx tsc --noEmit` now) — expected FAIL because `./waivers` has no `filterUnwaivedViolations` export yet (or implement config first then observe this test fail on missing export before Step 4).

- [x] **Step 3: Implement waiver module `e2e/a11y/waivers.ts`**

Create the module with `A11yWaiver`, empty `A11Y_WAIVERS`, and `filterUnwaivedViolations`:

```ts
export interface A11yWaiver {
  rule: string;
  target: string;
  reason: string;
}

export const A11Y_WAIVERS: A11yWaiver[] = [];

interface ViolationNodeLike {
  target: unknown[];
  [key: string]: unknown;
}

export interface ViolationLike {
  id: string;
  nodes: ViolationNodeLike[];
  [key: string]: unknown;
}

function targetMatches(target: unknown[], selector: string): boolean {
  return target.some((entry) => entry === selector);
}

export function filterUnwaivedViolations<T extends ViolationLike>(
  violations: T[],
  waivers: A11yWaiver[] = A11Y_WAIVERS,
): T[] {
  return violations
    .map((violation) => {
      const waivedSelectors = waivers
        .filter((waiver) => waiver.rule === violation.id)
        .map((waiver) => waiver.target);
      const nodes = violation.nodes.filter(
        (node) =>
          !waivedSelectors.some((selector) =>
            targetMatches(node.target, selector),
          ),
      );
      return { ...violation, nodes };
    })
    .filter((violation) => violation.nodes.length > 0);
}
```

Run: `mise exec node@22 -- npx tsc --noEmit` then `mise exec node@22 -- npx playwright test --project=a11y --list` — expected waiver spec tests compile; list includes only a11y files after Step 4.

- [x] **Step 4: Add the `a11y` Playwright project and ignore it in smoke/exhaustive**

Modify `playwright.config.ts`:

```ts
  projects: [
    {
      name: "smoke",
      testIgnore: [/visual\//, /a11y\//],
      use: { ...devices["Desktop Chrome"] },
      fullyParallel: false,
      workers: 1,
      timeout: 30000,
    },
    {
      name: "exhaustive",
      testIgnore: [/visual\//, /a11y\//],
      use: { ...devices["Desktop Chrome"] },
      fullyParallel: true,
    },
    {
      name: "visual",
      testDir: "./e2e/visual",
      ...
    },
    {
      name: "a11y",
      testDir: "./e2e/a11y",
      use: {
        ...devices["Desktop Chrome"],
        permissions: ["camera"],
        launchOptions: {
          args: [
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
          ],
        },
      },
      fullyParallel: false,
      workers: 1,
      timeout: 30000,
    },
  ],
```

Keep the existing `visual` project block unchanged.

- [x] **Step 5: Write the axe audit spec `e2e/a11y/a11y.spec.ts`**

Create the spec with a helper that runs axe with `AXE_TAGS`, filters waivers, and fails with readable details:

```ts
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { SearchResult } from "../../src/components/search-bar";
import { A11Y_WAIVERS, filterUnwaivedViolations } from "./waivers";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function assertNoA11yViolations(page: Page, state: string) {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const unwaived = filterUnwaivedViolations(results.violations, A11Y_WAIVERS);
  const details = unwaived.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => ({
      target: node.target,
      summary: node.failureSummary,
    })),
  }));
  expect(
    unwaived,
    `Unwaived WCAG 2.1 A/AA violations on ${state}:\n${JSON.stringify(details, null, 2)}`,
  ).toEqual([]);
}

async function mockCima(page: Page, resultados: SearchResult[]) {
  await page.route("/api/cima*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ resultados }),
    });
  });
}

const RESULTS: SearchResult[] = [
  {
    nombre: "Ibuprofeno 600mg",
    pactivos: "IBUPROFENO",
    aineAnalysis: {
      status: "RED",
      matchedAines: [
        { name: "IBUPROFENO", family: "Propiónico", level: "RED" },
      ],
    },
  },
  {
    nombre: "Aspirina 500mg",
    pactivos: "ACIDO ACETILSALICILICO",
    aineAnalysis: {
      status: "AMBER",
      matchedAines: [
        {
          name: "ACIDO ACETILSALICILICO",
          family: "Salicilato",
          level: "AMBER",
        },
      ],
    },
  },
  {
    nombre: "Paracetamol 650mg",
    pactivos: "paracetamol",
    aineAnalysis: { status: "GREEN", matchedAines: [] },
  },
  {
    nombre: "Desconocido",
    pactivos: "unknown",
    aineAnalysis: { status: "YELLOW", matchedAines: [] },
  },
];

test.describe("accessibility (WCAG 2.1 A/AA)", () => {
  test("home page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("¿Es un AINE?");
    await assertNoA11yViolations(page, "home");
  });

  test("results for all statuses", async ({ page }) => {
    await mockCima(page, RESULTS);
    await page.goto("/");
    await page.fill('input[type="text"]', "consulta");
    await page.click('button[type="submit"]');
    await expect(page.locator("[role='article']")).toHaveCount(4);
    await assertNoA11yViolations(page, "results (RED/AMBER/GREEN/YELLOW)");
  });

  test("empty results state", async ({ page }) => {
    await mockCima(page, []);
    await page.goto("/");
    await page.fill('input[type="text"]', "zzz");
    await page.click('button[type="submit"]');
    await expect(page.getByRole("status")).toBeVisible();
    await assertNoA11yViolations(page, "empty results");
  });

  test("scanner overlay while scanning", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: "Escanear código de barras" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText("Escaneando...")).toBeVisible();
    await assertNoA11yViolations(page, "scanner overlay (scanning)");
  });

  test("scanner overlay permission denied", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException("denied", "NotAllowedError"));
    });
    await page.goto("/");
    await page
      .getByRole("button", { name: "Escanear código de barras" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("alert")).toBeVisible();
    await assertNoA11yViolations(page, "scanner overlay (permission denied)");
  });
});
```

Note: routes use `page.route("/api/cima*", ...)` consistently with existing specs (Playwright resolves against `baseURL`). Stop any local production server on port 3000 before running with `PW_PROD_SERVER=1` (the config disables `reuseExistingServer` in production mode).

- [x] **Step 6: Verify RED — a11y tests fail on existing contrast violations**

Run: `mise exec node@22 -- npm run build && mise exec node@22 -- PW_PROD_SERVER=1 npx playwright test --project=a11y`

Expected: waiver filter tests PASS; all five audit tests FAIL with `color-contrast` violations (callout 3.04, amber 3.04, green 4.04, yellow 1.72, muted-foreground 4.31, scanner permission-denied dismiss button 1.06).

- [x] **Step 7: Confirm existing projects exclude a11y tests**

Run:

```bash
mise exec node@22 -- npx playwright test --project=smoke --list
mise exec node@22 -- npx playwright test --project=exhaustive --list
mise exec node@22 -- npx playwright test --project=a11y --list
```

Expected: smoke/exhaustive lists contain no `a11y.spec.ts`/`waivers.spec.ts`; a11y list contains `a11y.spec.ts` and `waivers.spec.ts` (or waiver spec only under a11y).

- [x] **Step 8: Lint and typecheck**

Run: `mise exec node@22 -- npm run lint && mise exec node@22 -- npx tsc --noEmit`

Expected: exit 0.

- [x] **Commit:** `test(a11y): add Playwright axe audit project and waiver filter`

---

## Task 2: Fix WCAG 2.1 AA contrast violations and update visual baselines (GREEN)

**Files:**

- Modify: `src/app/globals.css`
- Modify: `src/components/scanner-overlay.tsx`
- Update (generated): `e2e/visual/visual.spec.ts-snapshots/*-darwin.png` and `*-linux.png`

**Interfaces:**

- Consumes: Task 1's failing `a11y` audit tests, existing visual regression project/scripts (`test:e2e:visual`, `test:e2e:visual:update`), pinned Playwright Docker image `mcr.microsoft.com/playwright:v1.66.1-noble`.
- Produces: AA-compliant `:root` tokens, legible scanner permission-denied dismiss button, regenerated committed visual baselines.

- [x] **Step 1: Update `:root` tokens in `src/app/globals.css`**

In the `:root` block change exactly:

```css
--muted-foreground: oklch(0.5 0.01 255);
--status-amber: oklch(0.52 0.14 75);
--status-amber-bg: oklch(0.97 0.02 75);
--status-amber-border: oklch(0.52 0.14 75);
--status-green: oklch(0.5 0.15 150);
--status-green-bg: oklch(0.96 0.02 150);
--status-green-border: oklch(0.5 0.15 150);
--status-yellow: oklch(0.52 0.13 90);
--status-yellow-bg: oklch(0.97 0.02 90);
--status-yellow-border: oklch(0.52 0.13 90);
--callout: oklch(0.52 0.14 75);
--callout-bg: oklch(0.97 0.02 75);
--callout-border: oklch(0.52 0.14 75);
```

Leave `--status-red*` and `.dark` tokens unchanged.

- [x] **Step 2: Fix scanner permission-denied dismiss button text color**

In `src/components/scanner-overlay.tsx`, the ghost dismiss button inside the `error === "permission_denied"` alert SHALL add `className="text-white"` so its text is legible on the black overlay:

```tsx
<Button
  type="button"
  variant="ghost"
  size="sm"
  className="text-white"
  onClick={onClose}
>
  {t("closeScannerLabel")}
</Button>
```

- [x] **Step 3: Run a11y tests to confirm GREEN**

Run: `mise exec node@22 -- npm run build && mise exec node@22 -- PW_PROD_SERVER=1 npx playwright test --project=a11y`

Expected: PASS — all audit tests and waiver filter tests green with empty `A11Y_WAIVERS`.

- [x] **Step 4: Confirm visual regression tests fail on color changes (RED signal from existing gate)**

Run: `mise exec node@22 -- PW_PROD_SERVER=1 npx playwright test --project=visual` (build already done above)

Expected: FAIL — screenshot mismatches in states using the changed colors (home/empty/results), proving the visual gate detects the intentional token update.

- [x] **Step 5: Regenerate macOS visual baselines**

Run: `mise exec node@22 -- PW_PROD_SERVER=1 npx playwright test --project=visual --update-snapshots`

Expected: PASS and `e2e/visual/visual.spec.ts-snapshots/*-darwin.png` updated in working tree.

- [x] **Step 6: Regenerate Linux visual baselines in the pinned Playwright Docker image**

Run the documented Docker command from `README.md`:

```bash
docker run --rm \
  -e CI=1 \
  -v "$PWD":/work \
  -v aine-visual-node-modules:/work/node_modules \
  -w /work \
  mcr.microsoft.com/playwright:v1.66.1-noble \
  bash -lc 'npm ci && npm run build && npx playwright test --project=visual --update-snapshots'
```

Expected: PASS; `e2e/visual/visual.spec.ts-snapshots/*-linux.png` updated.

- [x] **Step 7: Verify Linux visual tests pass in the pinned container without update**

Run:

```bash
docker run --rm \
  -e CI=1 \
  -v "$PWD":/work \
  -v aine-visual-node-modules:/work/node_modules \
  -w /work \
  mcr.microsoft.com/playwright:v1.66.1-noble \
  bash -lc 'npx playwright test --project=visual'
```

Expected: PASS (all 6 visual tests green against committed `-linux` baselines).

- [x] **Step 8: Verify local visual tests and quality gates pass**

Run: `mise exec node@22 -- npm run build && mise exec node@22 -- PW_PROD_SERVER=1 npx playwright test --project=visual && mise exec node@22 -- npm run test:coverage && mise exec node@22 -- npm run lint && mise exec node@22 -- npx tsc --noEmit`

Expected: all exit 0; Vitest coverage ≥80% lines/branches; no `vitest.config.ts` changes; scanner-overlay unit tests still pass (if any fail due to DOM/class snapshot adapt only to the added class, not behavior).

- [x] **Commit:** `fix(ui): meet WCAG AA contrast for callout, status, and scanner buttons`

---

## Task 3: CI accessibility step, npm script, and README documentation

**Files:**

- Modify: `package.json`
- Modify: `.github/workflows/ci.yml`
- Modify: `README.md`

**Interfaces:**

- Consumes: `a11y` Playwright project from Task 1; production-server `webServer` behavior (`CI` / `PW_PROD_SERVER`); existing `e2e` CI job and failure artifact upload.
- Produces: `npm run test:e2e:a11y`; CI step `Accessibility audit` after `Visual regression tests`; README `Accessibility Tests` section and script table row.

- [ ] **Step 1: Add npm script `test:e2e:a11y` to `package.json`**

In `scripts`, after `test:e2e:visual:update` add:

```json
    "test:e2e:a11y": "npm run build && PW_PROD_SERVER=1 playwright test --project=a11y"
```

`No new test: package script is tooling configuration with no unit-test seam; verified by running npm run test:e2e:a11y and npm run test:coverage.`

- [ ] **Step 2: Add `Accessibility audit` step to `.github/workflows/ci.yml`**

In the `e2e` job, after the `Visual regression tests` step add:

```yaml
- name: Accessibility audit
  run: npx playwright test --project=a11y
```

`No new test: GitHub Actions step configuration has no unit-test seam; verified by the existing CI workflow semantics and local `npx playwright test --project=a11y` run.`

- [ ] **Step 3: Document accessibility audit in `README.md`**

In the `Available Scripts` table add:

```markdown
| `npm run test:e2e:a11y` | Run Playwright WCAG 2.1 A/AA accessibility audit |
```

Add an `### Accessibility Tests` section after `### Visual Regression Tests` explaining:

- Target: WCAG 2.1 Level A and AA, audited with axe-core tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`.
- Audited states: home page, results for RED/AMBER/GREEN/YELLOW, empty results, scanner overlay while scanning (fake camera) and permission denied. Tests mock `/api/cima*` and camera media; no live CIMA/camera needed.
- Failure policy: any unwaived violation fails the `a11y` Playwright project and the required `e2e` CI job, blocking merge.
- Waivers: explicit entries in `e2e/a11y/waivers.ts` with `{ rule, target, reason }` (axe rule ID + exact target selector + rationale); the initial list is empty. Waivers suppress only matching rule+selector nodes.
- Local invocation: `npm run test:e2e:a11y` (or `PW_PROD_SERVER=1 npx playwright test --project=a11y` after a build); CI runs the step after visual regression tests.
- Note that axe automates WCAG 2.1 A/AA checks but complements, not replaces, manual ARIA/keyboard/screen-reader testing; existing manual ARIA behavior remains intact.

`No new test: README documentation has no unit-test seam; verified by running the documented command.`

- [ ] **Step 4: Run the documented local script and verify all gates**

Run:

```bash
mise exec node@22 -- npm run test:e2e:a11y
mise exec node@22 -- npm run test:coverage
mise exec node@22 -- npm run lint
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npx playwright test --project=smoke --list | grep -c "a11y/" || true
mise exec node@22 -- npx playwright test --project=exhaustive --list | grep -c "a11y/" || true
```

Expected: script/coverage/lint/typecheck exit 0; smoke/exhaustive lists contain zero `a11y/` entries.

- [ ] **Step 5: Validate OpenSpec artifacts**

Run: `mise exec node@22 -- openspec validate --all --strict --json`

Expected: all items valid (or only pre-existing WARNING-level requirement-length notes, no ERROR-level issues).

- [ ] **Commit:** `ci(a11y): run accessibility audit in CI and document local usage`

---

## Task 4: Push and Create PR

- [ ] **Step 1: Push branch to remote**

Run: `git push -u origin t3/issue-45`

Expected: exit 0.

- [ ] **Step 2: Create pull request via gh CLI**

Run: `gh pr create --base main --head t3/issue-45 --title "test(a11y): add automated WCAG 2.1 AA accessibility audit" --body-file /tmp/pr-body-45.md`

Use the OpenSpec PR body template (Summary, Review risk, Look closely, Safe to skim, Open decisions, Review checklist), including the autonomous decisions for issue #45 (tooling `@axe-core/playwright`, gating WCAG 2.1 A/AA, fixing existing contrast via token/button changes + regenerated visual baselines, explicit waiver policy with empty initial list) and the batch ledger reference.

Expected: prints the PR URL and exit 0.
