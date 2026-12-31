# CIMA ATC Fallback for Missing Classifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Reduce YELLOW classifications caused by missing XML ATC codes by adding a conservative, deterministic CIMA single-principle ATC fallback to the classification generator, then regenerate `data/aine-classification.ts`.

**Architecture:** Keep `Prescripcion.xml` as the primary ATC source. Extend `parsePrincipios` to capture `<codigoprincipioactivo>`, derive the CIMA active-principle id from its leading digits, and for principios with missing/empty XML ATC codes fetch single-principle CIMA medications (`npactiv=1`) via deterministic `nregistro` selection, accepting `atcs[].codigo` only when `principiosActivos[].id` matches the CIMA id. Cache per CIMA id, fail closed to YELLOW, then regenerate `data/aine-classification.ts` with the existing classification/family rules.

**Tech Stack:** Node.js 22 (pinned via `mise exec node@22 --`), TypeScript, `tsx`, `fast-xml-parser`, global `fetch`, Vitest, OpenSpec CLI.

**Spec:** `openspec/changes/reduce-yellow-classifications-missing-atc/specs/aine-classification/spec.md`

## Global Constraints

- Conventional commits; every commit must pass pre-commit gates (`npx vitest run`, `npx tsc --noEmit`, `npx lint-staged`).
- Use the pinned Node 22 toolchain for npm/npx/git/tsx commands (`mise exec node@22 -- <cmd>`); `openspec` CLI runs directly.
- Coverage must not decrease; `npm run test:coverage` must keep 80% line / 80% branch thresholds and `vitest.config.ts` stays untouched.
- Do not modify `scripts/classify-utils.ts`, `data/aine-classification.schema.ts`, `src/`, API/i18n, `package.json`, `package-lock.json`, Playwright config, `.github/workflows/update-aines.yml`, or `openapi`/spec files.
- Do not add new dependencies. Use global `fetch` with an injectable `fetchImpl` for testability.
- Fallback applies only when XML ATC mapping is missing or empty; never override XML-derived ATC codes; selector must require `npactiv=1` and `principiosActivos[].id === cimaId`; failures/empty keep YELLOW.
- Comments explain why, never what. No tests pinning non-behavior (config/version values, constants, file presence). Tests cover behavior via temp XML fixtures and injected mock fetch; never call the live network in unit tests.
- Apply task-scoped plan rules: controller flips plan checkboxes after review with `chore(plan): check off Task N`; implementers do not edit `plan.md`.

## Review Focus

- Does `parsePrincipios` capture `<codigoprincipioactivo>` alongside the normalized name without changing missing-XML error behavior?
- Does `cimaPrincipioId` extract the leading numeric prefix (`2108A` → `2108`, `2108TR` → `2108`, non-numeric → `null`)?
- Does `selectCimaNregistro` pick the numerically lowest `nregistro` independent of order, with non-numeric values after numeric and empty/missing input → `null`?
- Does `extractCimaAtcCodes` only accept `atcs[].codigo` when `principiosActivos` contains an entry with `Number(id) === cimaId`, returning a unique non-empty set, else empty?
- Does `fetchCimaAtcCodes` hit the listing (`idpractiv1=<id>&npactiv=1`, headers `Accept: application/json`, `User-Agent: Mozilla/5.0`) and detail (`nregistro=<selected>`) endpoints, and return empty set on non-OK, rejection, malformed body, no results, or confidence failure?
- Does `main()` use the XML mapping when present/non-empty, otherwise consult the CIMA fallback with a per-`cimaId` cache, never overriding XML, and keep YELLOW on empty/failure?
- Does regenerated `data/aine-classification.ts` contain 3,410 entries with distribution RED 33 / AMBER 3 / GREEN 3,071 / YELLOW 303, `KETOROLACO` RED, and deterministic output on a second run?
- Must pass: `npm run test:coverage` (80/80), `npm run lint`, `npx tsc --noEmit`, `openspec validate --all --json`, and strict change validation.

---

## Task 1: Add CIMA fallback helpers, parsing, and generator fallback with TDD unit tests

**Files:**

- Modify: `scripts/generate-aine-classification.test.ts`
- Modify: `scripts/generate-aine-classification.ts`

**Interfaces:**

- Consumes: existing `parsePrincipios`, `parsePrescripcion`, `classifyPrincipio`, `mergeAtcCodes`, `buildFamilyMap`, `generateTsFile`, `main()`.
- Produces (exports from `scripts/generate-aine-classification.ts`):
  - `parsePrincipios(xmlDir: string): Map<number, { name: string; code: string }>`
  - `cimaPrincipioId(codigo: string): number | null`
  - `selectCimaNregistro(resultados: unknown): string | null`
  - `extractCimaAtcCodes(detail: unknown, cimaId: number): Set<string>`
  - `fetchCimaAtcCodes(cimaId: number, fetchImpl?: typeof fetch): Promise<Set<string>>`

- [x] **Step 1: Write failing tests in `scripts/generate-aine-classification.test.ts`**

Add imports for `parsePrincipios`, `cimaPrincipioId`, `selectCimaNregistro`, `extractCimaAtcCodes`, and `fetchCimaAtcCodes`. Add test suites covering:

- `parsePrincipios`: temp dir with `DICCIONARIO_PRINCIPIOS_ACTIVOS.xml` containing `<nroprincipioactivo>6839</nroprincipioactivo><codigoprincipioactivo>2108A</codigoprincipioactivo><principioactivo>KETOROLACO</principioactivo>` (plus a second entry without codigo if desired) → returns entry `{ name: "KETOROLACO", code: "2108A" }`; normalized uppercase/trimmed name is preserved; clean up temp dir in `finally`.
- `cimaPrincipioId`: `"2108A"` → `2108`, `"2108TR"` → `2108`, `" 2108A "` → `2108`, `""` → `null`, `"ABC"` → `null`.
- `selectCimaNregistro`: `[{ nregistro: "61690" }, { nregistro: "58976" }, { nregistro: "70098" }]` → `"58976"`; mixed `["334 295-9", "100"]` → `"100"`; only non-numeric `["334 295-9"]` → `"334 295-9"`; empty/non-array/entries without nregistro → `null`.
- `extractCimaAtcCodes`:
  - detail with `principiosActivos: [{ id: 2108 }]` and `atcs: [{ codigo: "M01A" }, { codigo: "M01AB" }, { codigo: "M01AB15" }]` for `cimaId=2108` → set `{"M01A","M01AB","M01AB15"}`.
  - mismatched active-principle id (e.g. `principiosActivos: [{ id: 999 }]` or multiple ids none equal 2108) → empty set (combo/unconfident rejection).
  - missing/empty `atcs`, non-object detail, or missing `principiosActivos` → empty set; blank `codigo` values ignored and duplicates deduped; numeric string/bigint-like id handling via `Number(id)`.
- `fetchCimaAtcCodes` with injected mock `fetchImpl`:
  - happy path: first call receives `"https://cima.aemps.es/cima/rest/medicamentos?idpractiv1=2108&npactiv=1"` with headers `Accept: application/json` and `User-Agent: Mozilla/5.0`; listing `{ totalFilas: 2, resultados: [{ nregistro: "61690" }, { nregistro: "58976" }] }`; second call receives `"https://cima.aemps.es/cima/rest/medicamento?nregistro=58976"`; detail with matching `principiosActivos: [{ id: 2108 }]` and `atcs: [{ codigo: "M01AB" }]` → set `{"M01AB"}`.
  - list non-OK response → empty set and no detail call.
  - list fetch rejection → empty set.
  - no `resultados`/empty list → empty set and no detail call.
  - detail non-OK / detail rejection / malformed JSON detail → empty set.
  - detail `principiosActivos` id mismatch → empty set.
  - mock fetch returns objects shaped `{ ok: boolean, status?: number, json: () => Promise<unknown> }`; no real network access.

Run: `mise exec node@22 -- npx vitest run scripts/generate-aine-classification.test.ts`

Expected: FAIL — new exports/behaviors do not exist yet.

- [x] **Step 2: Implement helpers and integrate fallback in `scripts/generate-aine-classification.ts`**

1. Export `parsePrincipios` and change its return type to `Map<number, { name: string; code: string }>`:
   - `name = String(entry.principioactivo).toUpperCase().trim()`
   - `code = String(entry.codigoprincipioactivo ?? "").trim()`
   - Keep the existing missing-file and missing-`<principiosactivos>` error/exit behavior unchanged.
2. Add constants/helpers:
   - `const CIMA_BASE_URL = "https://cima.aemps.es/cima/rest";`
   - `cimaPrincipioId(codigo)`: match leading digits (`/^(\d+)/` after trimming) and return `Number(match[1])` when finite and `> 0`, else `null`.
   - `selectCimaNregistro(resultados)`: return `null` if not an array; map entries to trimmed string/number `nregistro` values, drop empties; sort copies so numeric `Number(v)` values that are finite and non-empty come first ascending by number, then non-numeric ascending (e.g. `localeCompare`); return first or `null`.
   - `extractCimaAtcCodes(detail, cimaId)`: guard `detail` is a non-null object; check `principiosActivos` is an array with some entry whose `Number(id) === cimaId`; if not return empty `Set`; read `atcs` array, collect trimmed non-empty `String(codigo)` into a `Set`; return it.
   - `fetchCimaAtcCodes(cimaId, fetchImpl = fetch)`: wrap in `try/catch`; headers `{ Accept: "application/json", "User-Agent": "Mozilla/5.0" }`; GET listing; on `!res.ok` return empty set; parse JSON; pick `selectCimaNregistro(body?.resultados)`; if null return empty; GET detail with `encodeURIComponent(nregistro)`; on `!res.ok` return empty; parse JSON; return `extractCimaAtcCodes(detail, cimaId)`; on any thrown error return empty set.
3. Update `main()` classification loop:
   - Keep `const principioToAtc = parsePrescripcion(tmpDir);` unchanged.
   - Create `const cimaCache = new Map<number, Set<string>>();` and `let cimaFallbackCount = 0;`.
   - Iterate `for (const [nro, principio] of principios)` where `principio` has `{ name, code }`.
   - `let atcCodes = principioToAtc.get(nro);`
   - If `!atcCodes || atcCodes.size === 0` and `principio.code`: derive `cimaId = cimaPrincipioId(principio.code)`; if non-null, get/create cached `await fetchCimaAtcCodes(cimaId)`; if cached set non-empty, assign `atcCodes = cached` and increment `cimaFallbackCount`.
   - Always classify with `classifyPrincipio(atcCodes, familyMap)` and set classification under `principio.name`; keep existing counters and spot checks unchanged.
   - Log `CIMA fallback supplied ATC codes for ${cimaFallbackCount} principios` after classification.
   - Do not add any spot check that requires CIMA success.
4. Keep `parsePrincipios` usage in `main()` updated for the new value shape and leave all other functions/output format untouched.

Run: `mise exec node@22 -- npx vitest run scripts/generate-aine-classification.test.ts`

Expected: PASS — all existing and new tests green.

- [x] **Step 3: Run full unit suite, coverage, typecheck, and lint**

Run:

```bash
mise exec node@22 -- npm run test:coverage
mise exec node@22 -- npx tsc --noEmit
mise exec node@22 -- npm run lint
```

Expected: all tests pass; coverage stays at or above 80% line / 80% branch; typecheck and lint exit 0 (pre-existing `src/app/layout.tsx` warning allowed).

- [x] **Commit:** `feat(classification): add CIMA ATC fallback for missing codes`

---

## Task 2: Regenerate classification data and verify distribution/determinism

**Files:**

- Modify (generated): `data/aine-classification.ts`
- Modify (generated marker): `README.md`

**Interfaces:**

- Consumes: `npm run generate-aines` (`tsx scripts/generate-aine-classification.ts`), live AEMPS `prescripcion.zip`, live CIMA REST API.
- Produces: regenerated `data/aine-classification.ts` with 3,410 entries and updated `lastUpdated`/README date marker (`2026-12-31`), verified deterministic on re-run.

- [x] **Step 1: Regenerate from live AEMPS + CIMA data**

Run (live network; may take several minutes — use a background/long timeout, not a unit-test mock):

```bash
mise exec node@22 -- npm run generate-aines
```

Expected output/result:

- `Found 3410 principio activos`
- `Classified 3410 principios: RED=33, AMBER=3, GREEN=3071, YELLOW=303` (record the actual distribution in your report; if it differs from these expected numbers, investigate before committing — do not hand-edit generated data)
- existing spot checks (`IBUPROFENO`, `DICLOFENACO`, `PIROXICAM`, `ACETILSALICILICO ACIDO`, `PARACETAMOL`, non-empty families) pass
- `CIMA fallback supplied ATC codes for N principios` log present (expected 507)
- `data/aine-classification.ts` and `README.md` updated; `KETOROLACO` entry is `{ level: "RED", family: "Derivados del acido acetico y sustancias relacionadas" }` (or whichever M01AB family the ATC dictionary provides).

Verify with `mise exec node@22 -- npx tsx -e` importing `principioClassification` from `./data/aine-classification` that the map has 3,410 keys and the level counts match the generator log (also print `KETOROLACO`).

- [x] **Step 2: Verify deterministic regeneration**

Record `shasum -a 256 data/aine-classification.ts README.md`, re-run `mise exec node@22 -- npm run generate-aines`, and confirm both hashes are unchanged with `git diff --exit-code data/aine-classification.ts README.md` (same day/date, same dataset). If external AEMPS/CIMA data drifted between runs, report the diff instead of hiding it.

- [x] **Step 3: Run tests and validators**

Run:

```bash
mise exec node@22 -- npm run test:coverage
mise exec node@22 -- npm run lint
mise exec node@22 -- npx tsc --noEmit
openspec validate --all --json
openspec validate reduce-yellow-classifications-missing-atc --strict --json
```

Expected: unit tests pass (coverage ≥80/80), lint/tsc exit 0 (pre-existing warning allowed), `openspec validate --all --json` all valid, strict change validation `issues: []`.

- [x] **Commit:** `chore(classification): regenerate data with CIMA ATC fallback`

---

## Task 3: Push and Create PR

**Files:**

- No file changes beyond prior tasks plus verification/retrospective/archive artifacts created by the controller.

- [x] **Step 1: Push branch to remote**

Run: `mise exec node@22 -- git push -u origin t3/issue-40`

Expected: branch pushed to `origin/t3/issue-40`.

- [x] **Step 2: Create pull request via `gh` CLI**

Run: `gh pr create --base t3/issue-41 --head t3/issue-40 --title "feat(classification): supplement missing ATC codes from CIMA" --body-file <generated PR body>`

Expected: PR created against `t3/issue-41`, URL recorded; do not merge.
