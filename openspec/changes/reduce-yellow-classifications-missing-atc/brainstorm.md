## Context Sources

- GitHub issue [#40 — Reduce YELLOW classifications caused by missing ATC codes](https://github.com/javimb/aine.fyi/issues/40) (body, labels, no blocking comments)
- Current generator: `scripts/generate-aine-classification.ts` (`parsePrincipios`, `parsePrescripcion`, `main`), `scripts/classify-utils.ts` (`classifyPrincipio`, `mergeAtcCodes`, `getAtcFamily`, `updateReadmeMarker`), `scripts/generate-aine-classification.test.ts`
- Existing spec: `openspec/specs/aine-classification/spec.md`
- Generated data: `data/aine-classification.ts` (currently 3,395 entries: RED 32, AMBER 3, GREEN 2,553, YELLOW 807)
- Batch ledger: `openspec/batches/2026-12-31-issues-44-41-40.md`
- Fresh AEMPS dataset audit (2026-12-31, temp audit scripts): 3,410 principios, RED 32, AMBER 3, GREEN 2,565, YELLOW 810; every YELLOW principio has zero occurrences in `Prescripcion.xml`
- CIMA probe over the 810 missing principios (710 unique CIMA ids derived from leading digits of `codigoprincipioactivo`): 470 ids resolve through a single-principle CIMA medication (`npactiv=1`) with `atcs`, covering 507 missing principios; all 507 pass the strict `principiosActivos[].id === cimaId` check and only 1 is AINE-related (`KETOROLACO`, `codigo 2108A`, ATC `M01A/M01AB/M01AB15` → RED). The remaining 240 ids have no single-principle medication (92 combo-only, 0 AINE-related) and are intentionally excluded.

## Design Summary

Keep the AEMPS XML as the primary source of ATC codes and add a narrow, deterministic CIMA fallback only for principios whose XML ATC mapping is missing or empty. `parsePrincipios` also captures `<codigoprincipioactivo>` (e.g. `2108A`); the leading numeric prefix gives the CIMA active-principle id (`2108`). For each unresolved principio, the generator queries CIMA `medicamentos?idpractiv1=<id>&npactiv=1`, deterministically selects the lowest numeric `nregistro` from `resultados`, fetches `medicamento?nregistro=<nregistro>`, and accepts its `atcs[].codigo` values only when `principiosActivos` contains an entry whose `Number(id)` equals the requested `cimaId`. The resulting ATC set is fed into the existing `classifyPrincipio`/family-map pipeline. Requests are cached per `cimaId`, any CIMA failure/invalid response/empty result leaves the principio as YELLOW, and XML-derived ATC mappings are never overridden.

## Alternatives Considered

### Option A: Strict single-principle CIMA fallback with id confirmation (chosen)

- **Approach**: Use `npactiv=1` listing + deterministic lowest-numeric `nregistro` detail; require a `principiosActivos` entry with `Number(id) === cimaId` and non-empty `atcs[].codigo`; cache per `cimaId`; fail closed to YELLOW; never override XML ATC.
- **Pros**: High confidence (the medication has exactly one active principle and its CIMA id matches the XML principle's numeric code prefix); covers 507 of 810 missing principios with only one AINE-related case; keeps the XML path untouched and deterministic; no new dependencies; failures degrade gracefully to the existing YELLOW behavior.
- **Cons**: Sequential network calls (~up to 710 ids × 2 requests) make regeneration slower; relies on CIMA availability (failures keep YELLOW).
- **Why chosen**: It is the most conservative option that still materially reduces YELLOW (810 → 303) while satisfying "without increasing false GREEN/RED classifications".

### Option B: Query all CIMA medications for each principle and union ATCs

- **Approach**: Drop `npactiv=1` and/or accept combo medications, using `principiosActivos` only as a loose filter.
- **Pros**: Resolves more principles (would also cover 92 combo-only ids / 240 remaining ids) and is faster if `idpractiv1` alone returns a medication.
- **Cons**: Combo medications mix ATC codes across multiple active principles; assigning the medication ATC to one principle can create false RED/AMBER/GREEN classifications (the probe found combo-only ATCs, though none AINE-related in the current snapshot); relies on CIMA ids without `npactiv=1` constraint.
- **Why not chosen**: Violates the "confident classification only" requirement and risks false classifications when the dataset changes.

### Option C: Manual override/curation file for missing principios

- **Approach**: Maintain a checked-in mapping of principle name → ATC codes (or level) for the missing principios.
- **Pros**: No network dependency at generation time; deterministic by construction.
- **Cons**: Manual maintenance drifts from AEMPS/CIMA data; not auditable automatically; duplicates source-of-truth knowledge; issue explicitly asks for a CIMA `atcs`/`principiosActivos` fallback.
- **Why not chosen**: Sourcing ATCs from official CIMA data keeps the generator self-updating and auditable.

## Agreed Approach

Option A. The XML mapping remains authoritative; CIMA fallback applies only when the XML mapping is absent or empty, using deterministic `nregistro` selection and a strict `principiosActivos` id match. Expected new distribution for the current dataset: RED 33, AMBER 3, GREEN 3,071, YELLOW 303 (3,410 total), with `KETOROLACO` moving from YELLOW to RED.

## Key Decisions

- CIMA active-principle id = leading numeric prefix of `<codigoprincipioactivo>` (e.g. `2108A` → `2108`, `2108TR` → `2108`); non-numeric/missing codes are skipped.
- Listing endpoint: `https://cima.aemps.es/cima/rest/medicamentos?idpractiv1=<id>&npactiv=1`; detail endpoint: `https://cima.aemps.es/cima/rest/medicamento?nregistro=<nregistro>`.
- Deterministic medication selection: numeric `nregistro` ascending, non-numeric entries sorted after numeric ones.
- Confidence gate: detail `principiosActivos` must include an entry with `Number(id) === cimaId`, and `atcs[].codigo` must be non-empty.
- Cache by `cimaId` within a run; CIMA errors/non-200/malformed JSON/no results keep the principio as YELLOW; XML ATC mappings are never overwritten.
- Generator remains dependency-free (uses global `fetch`), keeps `data/aine-classification.ts` deterministic for the same dataset/date, and adds no new spec capability (delta on existing `aine-classification`).

## Open Questions

- Should the fallback be retried on transient CIMA errors? — Resolved: no retries in fallback; a failure keeps YELLOW, preserving the existing safe unknown level and keeping tests deterministic.
- Should combo/CIMA results ever be used? — Resolved: no; only single-principle (`npactiv=1`) medications with matching active-principle id are accepted.
