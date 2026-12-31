# Verification Report

**Change**: `reduce-yellow-classifications-missing-atc`
**Verified at**: 2026-12-31 02:05
**Verifier**: opencode agent (apply)

---

## Verification Report: reduce-yellow-classifications-missing-atc

### Summary

| Dimension    | Status                                                       |
| ------------ | ------------------------------------------------------------ |
| Completeness | 8/10 tasks checked (2 completion-flow steps pending), 3 reqs |
| Correctness  | 3/3 ADDED reqs covered; 0 removals, 0 renames, 0 modified    |
| Coherence    | Followed; no blocking issues                                 |

---

## 1. Structural Validation (`openspec validate --all --json`)

- [x] All items `"valid": true`

**Result**:

```text
openspec validate --all --json: 13/13 items valid (12 specs + 1 change); failed 0.
openspec validate reduce-yellow-classifications-missing-atc --strict --json: valid true, issues [] (0 warnings, 0 errors).
```

| Item | Type | Issues |
| ---- | ---- | ------ |
| —    | —    | —      |

---

## 2. Task Completion (`plan.md`)

- [x] All `- [ ]` have become `- [x]` — **except the 2 completion-flow steps** (see below)

**Incomplete tasks** (if any):

| Task                                              | Reason not done                                                                                        | Blocking archive?        |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------ |
| Task 3 · Step 1: Push branch to remote            | Completion-flow step — performed by `finishing-a-development-branch` after this verify + retrospective | No (done before archive) |
| Task 3 · Step 2: Create pull request via `gh` CLI | Completion-flow step — performed after push                                                            | No (done before archive) |

> Implementation tasks (Tasks 1–2, all steps + commit markers) are all `- [x]` (8/10).
> The two remaining checkboxes are the push + open-PR steps, which are the next
> action in the apply sequence (verification → retrospective → finishing-a-development-branch),
> not implementation gaps. They are checked off before archive.

---

## 3. Delta Spec Sync State

| Capability          | Sync status    | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| aine-classification | ✗ pending sync | Delta adds 3 requirements: "CIMA ATC fallback for missing XML ATC codes", "Deterministic CIMA lookup and caching", and "YELLOW classification monitoring baseline". It no longer modifies "ATC subgroup to family mapping" (fixed in `1b5a1bc` after final review flagged that condensing it to satisfy the 500-char warning would drop existing tag-fallback, prefix-regex, table, and monitoring details). Sync happens at archive. |

---

## 4. Design / Specs Coherence Spot Check

| Sample item              | design description                                                                                                                                                                                                                           | specs counterpart                                                                                                                                           | Gap  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| XML precedence           | D1: use `principioToAtc.get(nro)` when present/non-empty; CIMA only when undefined/empty; never override XML                                                                                                                                 | "CIMA ATC fallback..." / scenario "Existing XML ATC mapping takes precedence"                                                                               | none |
| Parsing & CIMA id        | D2: `parsePrincipios` returns `{name, code}` capturing `<codigoprincipioactivo>`; `cimaPrincipioId` extracts leading digits (`2108A` → 2108)                                                                                                 | "Deterministic CIMA lookup and caching"                                                                                                                     | none |
| Lookup confidence        | D3: `medicamentos?idpractiv1=<id>&npactiv=1`, lowest numeric `nregistro`, detail `medicamento?nregistro=`, accept `atcs[].codigo` only when `principiosActivos` has `Number(id) === cimaId`, headers `Accept`/`User-Agent`, injectable fetch | "CIMA ATC fallback..." + "Deterministic CIMA lookup and caching" scenarios                                                                                  | none |
| Cache & fail-closed      | D4: per-`cimaId` cache (empty sets cached), failures/malformed/empty keep YELLOW, count logged                                                                                                                                               | "Deterministic CIMA lookup and caching" / scenario "CIMA request failure does not abort generation" and "Unconfident or unavailable CIMA data keeps YELLOW" | none |
| Data regeneration        | D5: regenerate via `npm run generate-aines`; 3,410 entries RED 33 / AMBER 3 / GREEN 3,071 / YELLOW 303; 507 CIMA fallback; deterministic across two live runs; `lastUpdated`/README `2026-12-31`; no CIMA-dependent spot check               | "CIMA ATC fallback..." + "YELLOW classification monitoring baseline"                                                                                        | none |
| Tests                    | D6: TDD tests for `parsePrincipios`, `cimaPrincipioId`, `selectCimaNregistro`, `extractCimaAtcCodes`, `fetchCimaAtcCodes` with mock fetch; no live network in unit tests                                                                     | Scenarios under the two CIMA requirements                                                                                                                   | none |
| Spec detail preservation | Final review Important #1: preserve existing family-mapping requirement verbatim; update YELLOW expectation via new requirement (`1b5a1bc`)                                                                                                  | Delta contains only ADDED requirements; "YELLOW classification monitoring baseline" supersedes earlier 24% note                                             | none |

**Drift warnings** (non-blocking):

- `KETOROLACO` is RED (correct) with family `"Otros AINE"`: CIMA `atcs` includes the 4-char parent `M01A` before `M01AB`/`M01AB15`, and pre-existing `classifyPrincipio` locks family at the first RED-setting ATC (`classify-utils.ts` was frozen per design non-goals). Spec-allowed fallback; follow-up only if M01A parent codes become common.
- `selectCimaNregistro` uses `localeCompare` without an explicit locale for non-numeric tie-breaks (minor cross-environment determinism nit; current dataset/selection unaffected).
- `main()` fallback/cache integration is verified by live runs + final review rather than unit tests (as planned in D6).

---

## 5. Requirement Implementation Mapping (ADDED: 3)

| Requirement (delta)                         | Implementation evidence                                                                                                                                                                                                                                                                                                               | Status |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| CIMA ATC fallback for missing XML ATC codes | `scripts/generate-aine-classification.ts` (`parsePrincipios`, `cimaPrincipioId`, `extractCimaAtcCodes`, `fetchCimaAtcCodes`, `main()` fallback only when XML missing/empty); unit tests in `scripts/generate-aine-classification.test.ts`; regenerated data `data/aine-classification.ts` (507 fallback principles, `KETOROLACO` RED) | ✅     |
| Deterministic CIMA lookup and caching       | `selectCimaNregistro` numeric ascending/non-numeric last; `fetchCimaAtcCodes` listing/detail URLs + headers + fail-closed `try/catch`; `cimaCache` per `cimaId` in `main()`; unit tests cover ordering, URL/headers, all failure paths; two live runs produced identical hashes (`be13804e…` data, `0228e21f…` README)                | ✅     |
| YELLOW classification monitoring baseline   | Delta spec requirement "YELLOW classification monitoring baseline" (303/3,410 ≈ 9% as of 2026-12-31, superseding earlier 24% note); generator log + map check confirm distribution RED 33 / AMBER 3 / GREEN 3,071 / YELLOW 303                                                                                                        | ✅     |

### Scenario Coverage

- **Missing XML ATC resolved from a single-principle CIMA medication** — `extractCimaAtcCodes`/`fetchCimaAtcCodes` tests with matching `pa.id`; live run resolved 507 principles (504 existing transitions + 3 new entries).
- **Existing XML ATC mapping takes precedence** — `main()` condition `!atcCodes || atcCodes.size === 0`; diff inspection confirms no pre-existing XML-classified entry changed level or family.
- **Unconfident or unavailable CIMA data keeps YELLOW** — unit tests for list/detail non-OK, rejection, malformed JSON, empty results, id mismatch all return empty set; 303 principles remain YELLOW.
- **Medication selection is independent of API result order** — `selectCimaNregistro` tests with unsorted numeric and mixed numeric/non-numeric input.
- **Repeated CIMA id reuses cached lookup** — `cimaCache` in `main()` (verified by inspection/live run; cache also stores empty sets).
- **CIMA request failure does not abort generation** — `fetchCimaAtcCodes` catches all failures and returns empty set; `main()` treats empty as no fallback.
- **Significant YELLOW share increase is investigated** — monitoring baseline requirement recorded; no automated regression test (documented monitoring guidance).

---

## 6. Coherence

**Design Adherence**: Implementation follows D1–D6. XML remains authoritative; CIMA fallback is restricted to missing/empty XML mappings, single-principle listings, deterministic lowest numeric `nregistro`, matching active-principle id, cached per id, fail-closed, with no new dependencies or runtime/API/UI/i18n/config/CI changes. Generated data matches expected distribution exactly and runs deterministically.

**Code Pattern Consistency**: Generator helper exports and injectable `fetchImpl` match existing script style; tests follow existing Vitest/temp-dir conventions; generated `data/aine-classification.ts` retains existing format and is prettier-formatted by pre-commit lint-staged as before. Commits are conventional (`docs`, `feat`, `chore(plan)`, `chore(classification)`, `docs` fix).

---

## 7. Implementation Signal

- [x] No unstaged files in the worktree (`git status --porcelain` empty; untracked reports under ignored `.superpowers/`)
- [ ] All relevant commits have been pushed — **pending**: push happens via `finishing-a-development-branch` (next step)

**Commit range**: `c93d018..1b5a1bc` (branch start `c93d018` = `t3/issue-41` head; 6 commits on branch: planning artifacts, Task 1, Task 1 check-off, Task 2 data, Task 2 check-off, spec delta fix)

**Quality gates** (code/data head `d18fb39`, identical to `1b5a1bc` outside spec docs; production build + Playwright):

- Unit tests: 29 files / 300 tests passed; coverage 92.94% stmts / 88.73% branches / 92.94% lines / 78.78% funcs (thresholds 80/80)
- `npm run lint`: 0 errors (1 pre-existing `layout.tsx` unused-import warning)
- `npx tsc --noEmit`: exit 0
- `npm run build`: success
- Playwright prod-server: smoke 36 passed, exhaustive 36 passed, visual 6 passed, a11y 9 passed (chromium 1260 reinstalled after another worktree's Playwright install evicted the shared browser cache; no baseline changes)
- Generator: 3,410 principios, RED 33 / AMBER 3 / GREEN 3,071 / YELLOW 303, 507 CIMA fallback, spot checks OK, two live runs identical hashes

---

## 8. Front-Door Routing Leak Detector (warning, non-blocking)

Detection: `ls docs/superpowers/specs/*.md` → no files (directory absent).

- [x] No files, or existing files are legitimate leftovers from before schema installation

**Leak list** (if any): none.

---

## 9. Deferred Manual Dogfood vs Automated Test Equivalence

`plan.md` contains no `[~]`-marked deferred dogfood rows → this section is blank (PASS).

---

## Overall Decision

- [x] ✅ PASS — may proceed to finishing-a-development-branch and archive

**Next step**:

Proceed to the retrospective, queue the §6 promote candidate in `openspec/learnings.md`,
then invoke `superpowers:finishing-a-development-branch` to push the branch and open the PR
(base `t3/issue-41`, head `t3/issue-40`; completing the two remaining Task 3 checkboxes),
then run `openspec archive reduce-yellow-classifications-missing-atc --yes`, update the batch
ledger (manifest, decisions, write-back, final summary) and post the issue #40 status
comment, then push the archive commit.
