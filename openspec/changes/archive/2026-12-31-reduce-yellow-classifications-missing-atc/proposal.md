## Why

`data/aine-classification.ts` currently classifies 810 principios as YELLOW because they have no ATC code in the AEMPS `Prescripcion.xml`, even though CIMA exposes ATC and active-principle data for many of them. Falling back to single-principle CIMA medications when the XML mapping is missing reduces YELLOW entries (expected 810 → 303) without risking false RED/AMBER/GREEN classifications, while keeping the XML source authoritative and the generator deterministic.

## What Changes

- Extend `parsePrincipios` in `scripts/generate-aine-classification.ts` to capture `<codigoprincipioactivo>` alongside the principle name and derive the CIMA active-principle id from its leading digits.
- Add a CIMA fallback used only when the XML ATC mapping for a principle is absent or empty: query `medicamentos?idpractiv1=<id>&npactiv=1`, deterministically select the lowest numeric `nregistro`, fetch `medicamento?nregistro=<nregistro>`, and accept `atcs[].codigo` only when `principiosActivos` contains an entry with `Number(id) === cimaId`.
- Cache CIMA lookups per `cimaId`; on any failure or unconfident response keep the principle YELLOW; never override an existing XML ATC mapping.
- Add unit tests for the new parsing/fallback helpers with an injected mock fetch.
- Regenerate `data/aine-classification.ts` (and the README date marker) via `npm run generate-aines`, verify the new distribution and deterministic output, and update the classification spec.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `aine-classification`: adds CIMA ATC fallback requirements for principios without XML ATC codes and a YELLOW monitoring baseline requirement superseding the earlier 24% note.

## Impact

- Affected code: `scripts/generate-aine-classification.ts`, `scripts/generate-aine-classification.test.ts`, `data/aine-classification.ts`, `README.md` (generator date marker), `openspec/specs/aine-classification/spec.md`.
- No changes to classification rules (`scripts/classify-utils.ts`), runtime matcher/API/UI/i18n, dependencies, or CI workflow.
- `npm run generate-aines` now makes additional CIMA REST requests for unresolved principles (cached per CIMA id); failures degrade to existing YELLOW behavior.
