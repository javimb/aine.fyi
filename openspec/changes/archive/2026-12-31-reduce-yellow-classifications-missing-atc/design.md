## Context

`scripts/generate-aine-classification.ts` downloads the AEMPS `prescripcion.zip`, parses `DICCIONARIO_PRINCIPIOS_ACTIVOS.xml` (number + name), builds principio → ATC mappings from `Prescripcion.xml`, derives family names from `DICCIONARIO_ATC.xml`, and writes `data/aine-classification.ts`. `classifyPrincipio` returns `YELLOW` when a principle has no ATC codes (undefined or empty set).

On the fresh 2026-12-31 dataset, 810 of 3,410 principios are YELLOW and all 810 have zero occurrences in `Prescripcion.xml`, so no ATC code exists in the prescription XML for them. CIMA exposes active-principle data: the XML `<codigoprincipioactivo>` (e.g. `2108A`) starts with the CIMA active-principle id (`2108`), and CIMA's REST API returns single-principle medications (`npactiv=1`) and medication detail with `atcs` and `principiosActivos`. The probe confirmed 507 missing principios resolve confidently via single-principle medications whose `principiosActivos[].id` matches the CIMA id; `KETOROLACO` is the only AINE-related one and moves to RED.

## Goals / Non-Goals

**Goals:**

- Reduce YELLOW entries caused by missing ATC codes by falling back to official CIMA `atcs` when the XML mapping is absent or empty.
- Only accept confident fallback data: single-principle medication (`npactiv=1`), deterministic `nregistro` selection, and a detail `principiosActivos` entry with `Number(id) === cimaId` plus non-empty `atcs[].codigo`.
- Never override an existing XML ATC mapping; fail closed to YELLOW on CIMA errors or unconfident data.
- Regenerate `data/aine-classification.ts` deterministically via `npm run generate-aines` and keep unit tests / coverage thresholds green.
- Update the classification spec to document the fallback and the expected YELLOW monitoring note.

**Non-Goals:**

- No changes to `scripts/classify-utils.ts` rules (`M01A` → RED, `B01AC06`/`N02BA` → AMBER, otherwise GREEN), `data/aine-classification.schema.ts`, the CIMA API route, UI, i18n, or GitHub Action workflow.
- No manual curation file, no new npm dependencies, no combo-medication ATC inference.
- No changes to app runtime classification or `aine-matcher`.

## Decisions

### D1: Fallback only when XML ATC mapping is missing or empty

`main()` keeps using `principioToAtc.get(nro)` from `Prescripcion.xml` when it exists and is non-empty. Only when it is `undefined` or empty does the generator consult CIMA. This guarantees existing XML-derived classifications (RED 32 / AMBER 3 / GREEN 2,565) are unchanged and fallback data cannot override authoritative XML mappings.

### D2: Derive CIMA id from `codigoprincipioactivo`; capture it in `parsePrincipios`

Extend `parsePrincipios` to return `Map<number, { name: string; code: string }>` where `code` is the trimmed `<codigoprincipioactivo>` value (empty string if absent). Export `cimaPrincipioId(codigo: string): number | null` returning the leading numeric prefix (`/^\d+/`) parsed as an integer, or `null` when there is no leading digit. Export `parsePrincipios` so XML capture is unit-testable. This avoids introducing a second XML parse and keeps a single pass over `DICCIONARIO_PRINCIPIOS_ACTIVOS.xml`.

### D3: Deterministic CIMA medication selection and strict confidence gate

Add exported helpers:

- `selectCimaNregistro(resultados: unknown): string | null` — accepts a CIMA listing `resultados` array, keeps entries with a non-empty `nregistro` string/number, sorts numeric `nregistro` values ascending first, then non-numeric values after (lexicographically), and returns the first. Returns `null` for empty/non-array input.
- `extractCimaAtcCodes(detail: unknown, cimaId: number): Set<string>` — returns the unique trimmed non-empty `atcs[].codigo` values only if `detail.principiosActivos` is an array containing an entry with `Number(id) === cimaId`; otherwise returns an empty set.
- `fetchCimaAtcCodes(cimaId: number, fetchImpl: typeof fetch = fetch): Promise<Set<string>>` — performs:
  1. `GET https://cima.aemps.es/cima/rest/medicamentos?idpractiv1=${cimaId}&npactiv=1` with headers `Accept: application/json` and `User-Agent: Mozilla/5.0`, parse JSON, pick `selectCimaNregistro(body.resultados)`;
  2. if selected, `GET https://cima.aemps.es/cima/rest/medicamento?nregistro=${encodeURIComponent(nregistro)}` with the same headers, parse JSON, return `extractCimaAtcCodes(detail, cimaId)`.
     Any non-OK response, fetch rejection, JSON/parse error, or empty selection returns an empty `Set`. `fetchImpl` is injectable so unit tests never touch the network.

Selecting the lowest numeric `nregistro` guarantees deterministic output independent of API result order; the `pa.id === cimaId` gate ensures the medication's ATC belongs to the requested active principle.

### D4: Cache by CIMA id and fail closed

`main()` keeps a `Map<number, Set<string>>` cache keyed by `cimaId` so principles sharing the same CIMA id issue at most one lookup pair. Empty sets are cached too (no repeated failures). If the resolved set is non-empty, the generator classifies the principle with it and increments a "CIMA fallback supplied ATC codes" count logged after classification; otherwise the existing `classifyPrincipio(undefined/empty)` path keeps the principle YELLOW. `fetchCimaAtcCodes` never throws to `main()`.

### D5: Keep `data/aine-classification.ts` deterministic and within existing output format

`generateTsFile` is unchanged (alphabetical entries, `lastUpdated` date). With the same XML snapshot, same date, and deterministic CIMA selection, regeneration yields byte-identical output. No changes to `data/aine-classification.schema.ts` or README marker logic. Spot checks in `main()` remain; no new spot check requires CIMA success (so a CIMA outage does not fail the generator, it just leaves those principles YELLOW).

### D6: Test strategy

Extend `scripts/generate-aine-classification.test.ts` with TDD unit tests for `parsePrincipios` (captures `codigoprincipioactivo` and normalizes name), `cimaPrincipioId` (`2108A` → 2108, `2108TR` → 2108, non-numeric → null), `selectCimaNregistro` (numeric smallest wins regardless of order, non-numeric after numeric, empty → null), `extractCimaAtcCodes` (matching pa id accepted, mismatched/combo pa id rejected, empty/missing atcs rejected), and `fetchCimaAtcCodes` with mocked `fetchImpl` (happy path endpoints/query, list failure, detail failure, fetch rejection, no results all return empty set). Task 2 regenerates live data and validates the distribution/determinism with existing commands.

## Risks / Trade-offs

- [CIMA outage or rate limiting during regeneration] → failures return empty sets and keep YELLOW; no existing XML classification is lost; cache limits requests to one lookup pair per unique CIMA id.
- [Combo medication ATC assigned to one principle] → prevented by `npactiv=1` listing, deterministic single `nregistro`, and `principiosActivos[].id === cimaId` gate; combo-only ids stay YELLOW.
- [Sequential CIMA lookups slow down `npm run generate-aines`] → cache per `cimaId` (≤710 unique ids) and fail-closed behavior; acceptable for a monthly/on-demand script.
- [External data drift between two generator runs] → deterministic selection is verified by running the generator twice against the same date and comparing hashes; if data changes between runs, the diff is expected to be investigated.
- [Unit tests hitting network] → `fetchCimaAtcCodes` accepts `fetchImpl`; tests always inject a mock, and live regeneration only happens in Task 2.
- [Strict XML ATC precedence] → fallback condition checks missing/empty only, keeping RED/AMBER/GREEN XML classifications untouched except the 507 newly resolved principles.

## Migration Plan

Ship as a normal generator/data change; no runtime migration or feature flag. Rollback is reverting the branch (restores previous `data/aine-classification.ts` and generator). The monthly GitHub Action will pick up the fallback automatically on its next run.
