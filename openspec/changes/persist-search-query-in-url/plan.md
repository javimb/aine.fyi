# Search Query URL Persistence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Persist the trimmed raw search query in the `?q=` URL parameter on the home/search route, auto-run initial queries on load, update the URL without full navigation, and keep input/results synchronized with browser back/forward.

**Architecture:** `src/app/page.tsx` reads `searchParams` server-side and passes `initialQuery` to `SearchBar`. `SearchBar` initializes its input from that prop, auto-runs the existing search pipeline once when non-empty, pushes `?q=` with `history.pushState` on submit/barcode detection, and handles `popstate` to restore or clear state. A request-id ref prevents stale responses.

**Tech Stack:** Next.js 16 (App Router, async `searchParams`), React 19, TypeScript, Vitest + Testing Library + user-event, Playwright Test.

**Spec:** `openspec/changes/persist-search-query-in-url/specs/search-form/spec.md`

## Global Constraints

- Conventional commits; every commit must pass pre-commit gates (`npx vitest run`, `npx tsc --noEmit`, `npx lint-staged`).
- Use the pinned Node 22 toolchain for npm/npx/git commands (`mise exec node@22 -- <cmd>`); `openspec` CLI runs directly.
- Coverage must not decrease; `npm run test:coverage` must keep 80% line / 80% branch thresholds and `vitest.config.ts` stays untouched.
- No changes to `src/app/api/cima/route.ts`, `src/lib/query-detection.ts`, `messages/es-ES.json`, `package.json`, `package-lock.json`, or Playwright config.
- Do not add new dependencies or i18n keys.
- URL parameter is `q`, containing the trimmed raw query; do not store resolved `cn`/`nombre`.
- Do not use `next/navigation` `useSearchParams`/`router`; use server `searchParams` plus `window.history.pushState`/`popstate`.
- Keep `SearchBar` usable without props (`initialQuery` optional) so existing tests/renders keep working.
- Commits dispatch: schema rules — Comments explain why, never what; No tests that only pin non-behavior (config or version values, file or dependency presence, constants); Versions and coordinates live where the project centralises them. Project rules — conventional commits; pre-commit gates must pass; coverage must not decrease.

## Review Focus

- Does `SearchBar` prefill from `initialQuery` and auto-run the existing `detectQueryType()`/fetch pipeline once on mount when non-empty, without double-fetch under StrictMode?
- Does submitting a query and detecting a barcode update `?q=` via `history.pushState` without full navigation, trimming the raw query and preserving other URL parts?
- Does `popstate` restore the input and rerun the search for a non-empty `q`, and clear input/results/error/empty state when `q` is absent?
- Does the request-id guard prevent stale responses from overwriting newer/back-forward state?
- Does `page.tsx` read `searchParams.q` on the server (handling missing/array values) and pass `initialQuery` to `SearchBar`?
- Must pass: `npm run test:coverage` (80/80), `npm run lint`, `npx tsc --noEmit`, and `openspec validate --all --json`.

---

## Task 1: Add URL sync, initial auto-search, and popstate handling to SearchBar with TDD unit tests

**Files:**

- Modify: `src/components/search-bar.test.tsx`
- Modify: `src/components/search-bar.tsx`

**Interfaces:**

- Consumes: existing `SearchBar` state/pipeline (`searchWithQuery`, `handleBarcodeDetected`, `detectQueryType`, `useBarcodeScanner`), `window.history.pushState`, `window.location`, `PopStateEvent`.
- Produces: `SearchBar({ initialQuery?: string })` — initializes `query` from trimmed `initialQuery`, auto-runs search once on mount when non-empty, pushes `?q=<trimmed query>` on submit/barcode detection, and reacts to `popstate` by restoring query and rerunning/clearing state.

- [x] **Step 1: Write failing URL behavior tests in `src/components/search-bar.test.tsx`**

Add a `beforeEach`/`afterEach` or per-test setup that resets `window.history` to `/` and restores mocks. Add tests inside `describe("SearchBar", ...)`:

```tsx
it("auto-runs the search for an initial query from the URL", async () => {
  const { default: SearchBar } = await import("./search-bar");
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ resultados: [] }),
  });
  const { container } = renderWithProvider(
    <SearchBar initialQuery="ibuprofeno" />,
  );
  const input = container.querySelector(
    'input[type="text"]',
  ) as HTMLInputElement;
  expect(input.value).toBe("ibuprofeno");
  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalledWith("/api/cima?nombre=ibuprofeno");
  });
});

it("updates the URL with the trimmed raw query without full navigation", async () => {
  const { default: SearchBar } = await import("./search-bar");
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ resultados: [] }),
  });
  const pushState = vi.spyOn(window.history, "pushState");
  const { container } = renderWithProvider(<SearchBar />);
  const input = container.querySelector('input[type="text"]')!;
  const form = container.querySelector("form")!;

  await fill(input, "  ibuprofeno  ");
  await submit(form);

  expect(pushState).toHaveBeenCalled();
  expect(window.location.search).toBe("?q=ibuprofeno");
  pushState.mockRestore();
});

it("restores query and reruns search on popstate to a URL with q", async () => {
  const { default: SearchBar } = await import("./search-bar");
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve({
        resultados: [
          {
            nombre: "Ibuprofeno",
            pactivos: "IBUPROFENO",
            aineAnalysis: { status: "RED", matchedAines: [] },
          },
        ],
      }),
  });
  const { container, findByText } = renderWithProvider(<SearchBar />);

  window.history.pushState({}, "", "/?q=ibuprofeno");
  await act(async () => {
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  const input = container.querySelector(
    'input[type="text"]',
  ) as HTMLInputElement;
  expect(input.value).toBe("ibuprofeno");
  await waitFor(() => {
    expect(global.fetch).toHaveBeenCalledWith("/api/cima?nombre=ibuprofeno");
  });
  expect(await findByText("Ibuprofeno")).toBeInTheDocument();
});

it("clears input and results on popstate to a URL without q", async () => {
  const { default: SearchBar } = await import("./search-bar");
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve({
        resultados: [
          {
            nombre: "Ibuprofeno",
            pactivos: "IBUPROFENO",
            aineAnalysis: { status: "RED", matchedAines: [] },
          },
        ],
      }),
  });
  const { container, findByText, queryByText } = renderWithProvider(
    <SearchBar initialQuery="ibuprofeno" />,
  );
  expect(await findByText("Ibuprofeno")).toBeInTheDocument();

  window.history.pushState({}, "", "/");
  await act(async () => {
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  const input = container.querySelector(
    'input[type="text"]',
  ) as HTMLInputElement;
  expect(input.value).toBe("");
  await waitFor(() => {
    expect(queryByText("Ibuprofeno")).not.toBeInTheDocument();
  });
});
```

Ensure the initial `window.location` for the popstate tests is set via `window.history.pushState({}, "", "/")` before rendering. Make sure each new test fails for the right reason before implementing.

Run: `mise exec node@22 -- npx vitest run src/components/search-bar.test.tsx`

Expected: FAIL — `initialQuery` is ignored, `pushState` is not called, and `popstate` does not update input/results.

- [x] **Step 2: Implement URL sync and history handling in `src/components/search-bar.tsx`**

Add a helper (module-level or inside component) `buildUrlWithQuery(raw: string): string` that copies `new URL(window.location.href)`, sets `url.searchParams.set("q", raw)` when trimmed non-empty else deletes `"q"`, and returns `${url.pathname}${url.search}${url.hash}`. Accept `initialQuery` prop with default `""`:

```tsx
export default function SearchBar({
  initialQuery = "",
}: {
  initialQuery?: string;
} = {}) {
```

Initialize `query` with `initialQuery.trim()`. Add `requestIdRef = useRef(0)` and `autoSearchedRef = useRef(false)`. In `searchWithQuery`, capture `const requestId = ++requestIdRef.current;` and guard every state setter (loading/error/isEmpty/results) inside the async function and `finally` with `if (requestId === requestIdRef.current)` so superseded requests do not apply. For `processResponse`, accept the request id and guard its setters.

Add `pushQueryToUrl(raw: string)`:

```tsx
function pushQueryToUrl(raw: string) {
  const trimmed = raw.trim();
  window.history.pushState(null, "", buildUrlWithQuery(trimmed));
}
```

In `handleSearch`, trim query; if non-empty call `pushQueryToUrl(trimmed)` then `searchWithQuery(trimmed)` (do not push or search for empty). In `handleBarcodeDetected`, call `pushQueryToUrl(code)` before `searchWithQuery(code)`.

Add mount auto-search effect:

```tsx
useEffect(() => {
  const trimmed = initialQuery.trim();
  if (!trimmed || autoSearchedRef.current) return;
  autoSearchedRef.current = true;
  searchWithQuery(trimmed);
}, [initialQuery, searchWithQuery]);
```

Add `popstate` effect that reads `new URLSearchParams(window.location.search).get("q")?.trim() ?? ""`, sets query, and if non-empty calls `searchWithQuery(value)`; if empty increments `requestIdRef.current`, resets `results`, `error`, `isEmpty`, `loading`, and `query`. Clean up listener on unmount.

Ensure the `popstate` clear path cancels stale requests.

Run: `mise exec node@22 -- npx vitest run src/components/search-bar.test.tsx`

Expected: PASS — all existing and new tests green.

- [x] **Step 3: Run full unit suite, typecheck, and lint**

Run:

```bash
mise exec node@22 -- npm test
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: all tests pass; typecheck and lint exit 0 (pre-existing warnings allowed).

- [x] **Commit:** `feat(search): persist search query in URL`

---

## Task 2: Read the initial query from `searchParams` in the home page

**Files:**

- Modify: `src/app/page.test.tsx`
- Modify: `src/app/page.tsx`

**Interfaces:**

- Consumes: Next.js server component `searchParams: Promise<{ q?: string | string[] }>` (optional for direct rendering/tests).
- Produces: `Home` passes `initialQuery` (first non-empty string `q` value, trimmed) to `<SearchBar initialQuery={...} />`.

- [x] **Step 1: Write failing page tests in `src/app/page.test.tsx`**

Update the `SearchBar` mock to forward `initialQuery` into a data attribute so tests can assert it:

```tsx
vi.mock("@/components/search-bar", () => ({
  default: ({ initialQuery }: { initialQuery?: string }) => (
    <form
      aria-label="Buscar medicamento"
      data-initial-query={initialQuery ?? ""}
    >
      <input />
    </form>
  ),
}));
```

Add tests:

```tsx
it("passes the q search param to SearchBar as initialQuery", async () => {
  const { default: Home } = await import("./page");
  const { container } = render(
    await Home({ searchParams: Promise.resolve({ q: "ibuprofeno" }) }),
  );
  const form = container.querySelector("form");
  expect(form).toHaveAttribute("data-initial-query", "ibuprofeno");
});

it("uses the first q value when searchParams provides an array", async () => {
  const { default: Home } = await import("./page");
  const { container } = render(
    await Home({
      searchParams: Promise.resolve({ q: ["ibuprofeno", "otro"] }),
    }),
  );
  const form = container.querySelector("form");
  expect(form).toHaveAttribute("data-initial-query", "ibuprofeno");
});

it("passes an empty initialQuery when q is missing", async () => {
  const { default: Home } = await import("./page");
  const { container } = render(await Home());
  const form = container.querySelector("form");
  expect(form).toHaveAttribute("data-initial-query", "");
});
```

Run: `mise exec node@22 -- npx vitest run src/app/page.test.tsx`

Expected: FAIL — `Home` ignores `searchParams` / does not pass `initialQuery`.

- [x] **Step 2: Implement searchParams handling in `src/app/page.tsx`**

Define optional props:

```tsx
type HomeProps = {
  searchParams?: Promise<{ q?: string | string[] }>;
};

export default async function Home({ searchParams }: HomeProps = {}) {
  const t = await getTranslations("app");
  const params = searchParams ? await searchParams : {};
  const rawQ = Array.isArray(params.q) ? params.q[0] : params.q;
  const initialQuery = typeof rawQ === "string" ? rawQ.trim() : "";
  // ...
  <SearchBar initialQuery={initialQuery} />;
}
```

Do not change the rest of the page layout.

Run: `mise exec node@22 -- npx vitest run src/app/page.test.tsx`

Expected: PASS.

- [x] **Step 3: Run full unit suite, typecheck, and lint**

Run:

```bash
mise exec node@22 -- npm test
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: all green.

- [x] **Commit:** `feat(search): restore initial query from page URL`

---

## Task 3: Add Playwright E2E coverage for shareable search URLs and back/forward

**Files:**

- Modify: `e2e/exhaustive/search.spec.ts`

**Interfaces:**

- Consumes: home route `/?q=<query>`, existing `/api/cima*` route mocking pattern, search input `input[type="text"]`, submit button, result `[role='article']`.
- Produces: E2E tests for auto-run on direct URL load, URL update on submit, and browser back/forward behavior.

- [x] **Step 1: Add E2E tests in `e2e/exhaustive/search.spec.ts`**

Add tests inside `test.describe("exhaustive", ...)` (note existing `beforeEach` goes to `/`; use `page.goto("/?q=...")` inside the direct-URL test to override):

```ts
test("search query in URL auto-runs and updates browser history", async ({
  page,
}) => {
  await page.route("/api/cima*", async (route) => {
    const url = new URL(route.request().url());
    const nombre = url.searchParams.get("nombre");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        resultados: nombre
          ? [
              {
                nombre: `Resultado ${nombre}`,
                pactivos: "PARACETAMOL",
                aineAnalysis: { status: "GREEN", matchedAines: [] },
              },
            ]
          : [],
      }),
    });
  });

  await page.goto("/?q=ibuprofeno");
  await expect(page.locator('input[type="text"]')).toHaveValue("ibuprofeno");
  await expect(page.locator("[role='article']").first()).toContainText(
    "Resultado ibuprofeno",
  );

  await page.fill('input[type="text"]', "paracetamol");
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\?q=paracetamol$/);
  await expect(page.locator("[role='article']").first()).toContainText(
    "Resultado paracetamol",
  );

  await page.goBack();
  await expect(page).toHaveURL(/\?q=ibuprofeno$/);
  await expect(page.locator('input[type="text"]')).toHaveValue("ibuprofeno");
  await expect(page.locator("[role='article']").first()).toContainText(
    "Resultado ibuprofeno",
  );

  await page.goBack();
  await expect(page).not.toHaveURL(/\?q=/);
  await expect(page.locator('input[type="text"]')).toHaveValue("");
  await expect(page.locator("[role='article']")).toHaveCount(0);

  await page.goForward();
  await expect(page).toHaveURL(/\?q=ibuprofeno$/);
  await expect(page.locator('input[type="text"]')).toHaveValue("ibuprofeno");
  await expect(page.locator("[role='article']").first()).toContainText(
    "Resultado ibuprofeno",
  );
});
```

Run: `mise exec node@22 -- npm run test:e2e:exhaustive -- --grep "search query in URL"`

Expected: PASS (may require a production build per project Playwright config; use the project's documented E2E command).

- [x] **Step 2: Run relevant E2E project check**

Run the exhaustive search spec (fall back to the project's `npm run test:e2e:exhaustive` command if grep is not supported by the config):

```bash
mise exec node@22 -- npx playwright test e2e/exhaustive/search.spec.ts --project=exhaustive
```

Expected: PASS.

- [x] **Commit:** `test(e2e): cover search URL persistence`

---

## Task 4: Push and Create PR

**Files:**

- No file changes beyond prior tasks plus verification/retrospective/learnings/archive artifacts created by the controller.

- [ ] **Step 1: Push branch to remote**

Run: `mise exec node@22 -- git push -u origin t3/issue-44`

Expected: branch pushed, pre-push hooks (if any) pass.

- [ ] **Step 2: Create pull request via `gh` CLI**

Run: `gh pr create --base main --head t3/issue-44 --title "feat(search): persist search query in URL" --body-file <generated PR body>`

Expected: PR created and URL recorded; do not merge.
