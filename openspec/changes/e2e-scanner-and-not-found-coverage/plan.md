# Scanner and Empty/404 E2E Coverage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Add Playwright E2E coverage for scanner overlay interactions (open, focused overlay, focus trap, Escape/close, permission denied), empty results, and 404/not-found states, fixing scanner overlay focus management to match the existing barcode-scanner spec, without changing the Playwright project split, CI order, dependencies, i18n, or visual baselines.

**Architecture:** Implement minimal focus management in `ScannerOverlay` (focus close button on open, trap Tab/Shift+Tab inside dialog, restore focus on close) with TDD unit tests. Add two exhaustive Playwright specs using route/media mocks: `e2e/exhaustive/scanner.spec.ts` (file-level fake-camera `test.use` for granted path + `addInitScript` `getUserMedia` rejection for denial) and `e2e/exhaustive/not-found.spec.ts` (empty results, CN 404 fallback to results/empty, unknown route HTTP 404). No config/CI/package changes.

**Tech Stack:** Next.js 16, TypeScript, React, Vitest + Testing Library + user-event, Playwright Test `1.66.1`, OpenSpec.

**Spec:** `openspec/changes/e2e-scanner-and-not-found-coverage/specs/barcode-scanner/spec.md`, `specs/quality-pipeline/spec.md`

## Global Constraints

- Conventional commits; every commit must pass pre-commit gates (`npx vitest run`, `npx tsc --noEmit`, `npx lint-staged`).
- Use the pinned Node 22 toolchain for npm/npx/git commands (`mise exec node@22 -- <cmd>`); `openspec` CLI runs directly in the global Node environment.
- Coverage must not decrease; `npm run test:coverage` must keep 80% line / 80% branch thresholds and `vitest.config.ts` must stay untouched.
- Do not change `playwright.config.ts`, `.github/workflows/ci.yml`, `package.json`, `package-lock.json`, `messages/es-ES.json`, `src/app/api/cima/route.ts`, or visual baselines.
- Do not add new app behavior beyond the spec-conformant scanner focus management (existing `barcode-scanner` spec requires focus trap); tests use route/media mocks only for states the app already handles.
- Existing smoke/exhaustive project split and CI order (smoke → exhaustive → visual → a11y) stay intact; new files live under `e2e/exhaustive/` and are auto-discovered by both projects (pre-existing cross-listing, do not change config).
- No live CIMA API calls or real camera hardware in tests.
- Do not assert `page.title()` for the default 404 page (root layout metadata title persists in dev); assert HTTP status and heading text instead.
- Commits dispatch: schema rules — Comments explain why, never what; No tests that only pin non-behavior (config or version values, file or dependency presence, constants); Versions and coordinates live where the project centralises them. Project rules — conventional commits; pre-commit gates must pass; coverage must not decrease.

## Review Focus

- Does `ScannerOverlay` move focus to the close button on open, trap Tab/Shift+Tab within dialog focusable controls, and restore focus to the scanner button on close, with unit tests proving each behavior?
- Does `e2e/exhaustive/scanner.spec.ts` cover open/focused overlay, Tab/Shift+Tab trap, close button and Escape close with focus restore, and permission-denied alert/retry/dismiss deterministically (fake-camera flags + mocked `getUserMedia` rejection)?
- Does `e2e/exhaustive/not-found.spec.ts` cover empty results (`role="status"`, no articles/alerts), CN 404 fallback to name results, CN 404 with empty fallback, and unknown route HTTP 404/not-found headings?
- Are `playwright.config.ts`, CI workflow, `package.json`, messages, API/search logic, and visual baselines untouched while smoke/exhaustive/visual/a11y Playwright gates still pass against the production build?
- Do `npm run test:coverage` (80/80), `npm run lint`, `npx tsc --noEmit`, and `openspec validate --all --json` stay green?

---

## Task 1: Add scanner overlay focus management with TDD unit tests

**Files:**

- Modify: `src/components/scanner-overlay.test.tsx`
- Modify: `src/components/scanner-overlay.tsx`

**Interfaces:**

- Consumes: existing `ScannerOverlay` props (`open`, `onClose`, `isScanning`, `lastDetected`, `error`, `startScanning`, `stopScanning`), i18n labels `closeScannerLabel` ("Cerrar escáner"), `scannerRetryLabel` ("Reintentar"), existing `renderWithProvider` helper.
- Produces: focus management behavior — initial focus on close button, Tab/Shift+Tab wrap within dialog, focus recovery inside dialog when conditional UI unmounts the active control (e.g. permission alert on retry), restore focus to previously focused element on close.

- [x] **Step 1: Write failing focus tests in `src/components/scanner-overlay.test.tsx`**

Add tests (and any needed `useState` import / harness component) inside the existing `describe("ScannerOverlay", ...)`. Use `within(getByRole("dialog"))` to scope dialog buttons. Suggested tests:

```tsx
it("moves focus to the close button when opened and restores it on close", async () => {
  function FocusHarness() {
    const [open, setOpen] = React.useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Abrir escáner
        </button>
        <ScannerOverlay
          {...defaultProps}
          open={open}
          onClose={() => setOpen(false)}
        />
      </>
    );
  }

  const { getByRole, queryByRole } = renderWithProvider(<FocusHarness />);
  const user = userEvent.setup();
  const trigger = getByRole("button", { name: "Abrir escáner" });

  await user.click(trigger);
  const dialog = getByRole("dialog");
  const closeButton = within(dialog).getByRole("button", {
    name: "Cerrar escáner",
  });
  expect(closeButton).toHaveFocus();

  await user.click(closeButton);
  expect(queryByRole("dialog")).toBeNull();
  expect(trigger).toHaveFocus();
});

it("traps Tab and Shift+Tab focus within the overlay in permission-denied state", async () => {
  const { getByRole } = renderWithProvider(
    <ScannerOverlay
      {...defaultProps}
      isScanning={false}
      error="permission_denied"
    />,
  );
  const user = userEvent.setup();
  const dialog = getByRole("dialog");
  // In permission-denied state there are two "Cerrar escáner" buttons:
  // the top-right close button (first in DOM order) and the alert dismiss button.
  const closeButtons = within(dialog).getAllByRole("button", {
    name: "Cerrar escáner",
  });
  const closeButton = closeButtons[0];
  const retryButton = within(dialog).getByRole("button", {
    name: "Reintentar",
  });
  const alert = within(dialog).getByRole("alert");
  const dismissButton = within(alert).getByRole("button", {
    name: "Cerrar escáner",
  });

  expect(closeButton).toHaveFocus();
  await user.tab();
  expect(retryButton).toHaveFocus();
  await user.tab();
  expect(dismissButton).toHaveFocus();
  await user.tab();
  expect(closeButton).toHaveFocus();
  await user.tab({ shift: true });
  expect(dismissButton).toHaveFocus();
});
```

Notes for the implementer: use `useState` imported from React in the harness. Make sure every newly added test fails for the right reason before implementing.

Run: `mise exec node@22 -- npx vitest run src/components/scanner-overlay.test.tsx`

Expected: FAIL — focus stays on previously focused/body element, Tab moves focus outside or fails cycle assertions because focus management is not implemented.

- [x] **Step 2: Implement focus management in `src/components/scanner-overlay.tsx`**

Add `dialogRef` (`useRef<HTMLDivElement>(null)`) and `previouslyFocusedRef` (`useRef<HTMLElement | null>(null)`), plus a focusable selector constant:

```ts
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
```

Add an activation effect on `open`: when open, store `document.activeElement` (if `instanceof HTMLElement`) in `previouslyFocusedRef`, query the first focusable element in the dialog and focus it (fallback to dialog if none); return cleanup that focuses `previouslyFocusedRef.current` and clears it. Attach `ref={dialogRef}` (and `tabIndex={-1}` as fallback) to the `role="dialog"` container.

Extend the keydown effect (only while open): keep `Escape` → `onClose()`; for `Tab`, collect `dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)`; if none, preventDefault and focus dialog; otherwise on `Shift+Tab` with active === first or active outside dialog, preventDefault + focus last; on `Tab` with active === last or active outside dialog, preventDefault + focus first.

Add a recovery effect keyed on `open`, `error`, and `isScanning`: while open, if `dialogRef.current` does not contain `document.activeElement`, focus the first focusable control inside the dialog (fallback: dialog). This covers the permission-denied alert unmounting when Retry clears `error`.

Do not change Escape behavior, permission-denied UI, ARIA labels, or scanning logic.

Run: `mise exec node@22 -- npx vitest run src/components/scanner-overlay.test.tsx`

Expected: PASS — all existing and new focus tests green.

- [x] **Step 3: Run full unit suite, typecheck, and lint**

Run:

```bash
mise exec node@22 -- npm test
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: all tests pass (pre-existing `src/app/layout.tsx` unused `defaultLocale` warning allowed); typecheck exit 0.

- [x] **Commit:** `fix(a11y): manage focus in scanner overlay`

---

## Task 2: Add scanner E2E coverage

**Files:**

- Create: `e2e/exhaustive/scanner.spec.ts`

**Interfaces:**

- Consumes: existing app scanner UI (`button` `aria-label="Escanear código de barras"`, `role="dialog"` `aria-label="Apunta al código de barras"`, close button `aria-label="Cerrar escáner"`, permission alert text `"No se pudo acceder a la cámara. Puedes escribir el código manualmente."`, retry `"Reintentar"`), Playwright `test.use`, `page.addInitScript`.
- Produces: Playwright exhaustive spec covering scanner open/focus/trap/Escape/close/permission-denied using mocks.

- [x] **Step 1: Create `e2e/exhaustive/scanner.spec.ts`**

Use file-level fake-camera config (mirrors `a11y` project; no `playwright.config.ts` change):

```ts
import { test, expect, type Page } from "@playwright/test";

test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

async function mockPermissionDenied(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __getUserMediaCalls?: number };
    w.__getUserMediaCalls = 0;
    navigator.mediaDevices.getUserMedia = () => {
      w.__getUserMediaCalls = (w.__getUserMediaCalls ?? 0) + 1;
      return Promise.reject(new DOMException("denied", "NotAllowedError"));
    };
  });
}
```

Add tests (keep assertions semantic and deterministic):

1. `opens the scanner overlay with focus inside the dialog`: `goto("/")`, click `getByRole("button", { name: "Escanear código de barras" })`, expect `getByRole("dialog")` visible with aria-label `"Apunta al código de barras"`, expect close button (`dialog.getByRole("button", { name: "Cerrar escáner" })`) focused, expect `"Escaneando..."` visible.
2. `traps Tab and Shift+Tab focus within the overlay`: `mockPermissionDenied(page)`, `goto("/")`, remember scan button locator, click it, expect dialog + alert visible; expect top-right close button focused; Tab → retry focused; Tab → dismiss (alert close) focused; Tab → top-right close focused; Shift+Tab → dismiss focused; assert focused element is within dialog after each step (and scan button/input not focused).
3. `closes via the close button and restores focus to the scanner button`: open with fake camera (wait for dialog visible), click top-right close button, expect dialog hidden/count 0, expect scan button focused, expect `page.locator("video")` count 0 (camera stopped/cleared).
4. `closes via Escape and restores focus to the scanner button`: open with fake camera, press `Escape`, expect dialog count 0 and scan button focused.
5. `shows permission-denied alert and supports retry and dismiss`: `mockPermissionDenied(page)`, `goto("/")`, click scan button, expect dialog visible and alert visible with permission message, retry and dismiss buttons visible; record call count, click retry, expect alert still visible, `window.__getUserMediaCalls` increased, and focus still inside the dialog; click dismiss, expect dialog count 0 and scan button focused.

Note: Playwright has no `within`; scope queries with locators (`dialog.getByRole(...)`, `alert.getByRole(...)`) to avoid strict-mode violations because the permission-denied state has two buttons named "Cerrar escáner" (top-right close and alert dismiss). For the top-right close button, use `dialog.getByRole("button", { name: "Cerrar escáner" }).first()` (top-right button is first in DOM order) and `alert.getByRole(...)` for the dismiss button.

Run:

```bash
mise exec node@22 -- npx playwright test --project=exhaustive e2e/exhaustive/scanner.spec.ts
mise exec node@22 -- npx playwright test --project=smoke e2e/exhaustive/scanner.spec.ts
```

Expected: PASS under both projects (smoke discovers exhaustive files due to pre-existing `testIgnore`; no config change).

- [x] **Step 2: Verify discovery and typecheck**

Run:

```bash
mise exec node@22 -- npx playwright test --project=smoke --list
mise exec node@22 -- npx playwright test --project=exhaustive --list
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: `scanner.spec.ts` listed under both projects alongside existing specs; typecheck/lint exit 0.

- [x] **Commit:** `test(e2e): cover scanner overlay interactions and focus behavior`

---

## Task 3: Add empty-results and not-found E2E coverage, then run full gates

**Files:**

- Create: `e2e/exhaustive/not-found.spec.ts`

**Interfaces:**

- Consumes: existing search form (`input[type="text"]`, submit button), route `/api/cima*` mock pattern, query detection (6-digit CN → `/api/cima?cn=...`, fallback `/api/cima?nombre=...`), `EmptyResults` (`role="status"`, text `"No se han encontrado medicamentos."`), Next.js default not-found page (HTTP 404, H1 `"404"`, H2 `"This page could not be found."`).
- Produces: Playwright exhaustive spec covering empty results, CN 404 fallback (results + empty), and unknown route 404.

- [x] **Step 1: Create `e2e/exhaustive/not-found.spec.ts`**

Add tests:

1. `empty result set renders accessible empty-results status without errors`: `page.route("/api/cima*", ...)` returns 200 `{ resultados: [] }`; `goto("/")`; fill `"zzz"`; click submit; expect `getByRole("status")` visible with `"No se han encontrado medicamentos."`; expect `[role='article']` count 0 and `getByRole("alert")` count 0.
2. `CN 404 falls back to name search and renders results`: route handler reads `new URL(route.request().url())`; if `searchParams.has("cn")` fulfill 404 JSON `{ error: "not found" }`, else fulfill 200 `{ resultados: [GREEN result fixture] }`. Record requested URLs. `goto("/")`; fill `"123456"`; submit; expect `[role='article']` visible (contains medication name / "LIBRE DE AINE"), no alert; expect recorded URLs include `?cn=123456` followed by `?nombre=123456`.
3. `CN 404 with empty name fallback renders empty-results status`: same route split with `cn` → 404 and `nombre` → 200 `{ resultados: [] }`; search `"123456"`; expect `getByRole("status")` visible with empty message, zero articles, no alert.
4. `unknown route returns 404 and renders not-found page`: `const response = await page.goto("/ruta-inexistente")`; expect `response?.status()` toBe 404; expect `getByRole("heading", { name: "404", level: 1 })` visible and `getByRole("heading", { name: "This page could not be found.", level: 2 })` visible. Add a brief comment that Next.js default not-found copy is asserted and title is intentionally not checked (layout title persists in dev).

Run:

```bash
mise exec node@22 -- npx playwright test --project=exhaustive e2e/exhaustive/not-found.spec.ts
mise exec node@22 -- npx playwright test --project=smoke e2e/exhaustive/not-found.spec.ts
```

Expected: PASS under both projects.

- [x] **Step 2: Verify discovery and typecheck**

Run:

```bash
mise exec node@22 -- npx playwright test --project=smoke --list
mise exec node@22 -- npx playwright test --project=exhaustive --list
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: `not-found.spec.ts` listed under both projects; typecheck/lint exit 0.

- [x] **Step 3: Run full quality gates and Playwright projects against production build**

Run (kill any process on port 3000 before prod-server Playwright; place `PW_PROD_SERVER=1` before `mise exec`):

```bash
mise exec node@22 -- npm run test:coverage
mise exec node@22 -- npm run lint
mise exec node@22 -- npx tsc --noEmit
openspec validate --all --json
lsof -ti :3000 | xargs kill 2>/dev/null || true
mise exec node@22 -- npm run build
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test --project=smoke
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test --project=exhaustive
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test --project=visual
PW_PROD_SERVER=1 mise exec node@22 -- npx playwright test --project=a11y
```

Expected: unit coverage passes with ≥80% lines/branches; lint exit 0 (pre-existing `layout.tsx` warning allowed); typecheck exit 0; OpenSpec 13/13 valid (only pre-existing WARNING-level length notes under `--strict`); build and all four Playwright projects PASS against the production server; `git status --porcelain` shows no unexpected files and `git diff --name-only t3/issue-45..HEAD` touches only `src/components/scanner-overlay.tsx`, `src/components/scanner-overlay.test.tsx`, `e2e/exhaustive/scanner.spec.ts`, `e2e/exhaustive/not-found.spec.ts`, and `openspec/changes/e2e-scanner-and-not-found-coverage/` (plus batch ledger if updated).

- [x] **Commit:** `test(e2e): cover empty results and not-found states`

---

## Task 4: Push and Create PR

- [ ] **Step 1: Push branch to remote**

Run: `git push -u origin t3/issue-42`

Expected: exit 0.

- [ ] **Step 2: Create pull request**

Create the PR with base `t3/issue-45` and head `t3/issue-42` using the OpenSpec PR body template (Summary, Review risk, Look closely, Safe to skim, Open decisions, Review checklist), including the batch ledger reference `openspec/batches/2026-12-30-issues-45-42.md` and the autonomous decisions for issue #42 (focus management as existing spec-drift fix; `addInitScript` `getUserMedia` rejection for permission denial; file-level fake-camera flags; CN 404 fallback + unknown route 404 coverage; no config/CI/package changes). Reference issue #42 (`refs #42`, status comment posted after PR, issue left open until merge).

Expected: PR created and linked to thread, exit 0.
