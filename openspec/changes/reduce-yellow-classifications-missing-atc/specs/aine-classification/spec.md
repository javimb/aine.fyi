## ADDED Requirements

### Requirement: CIMA ATC fallback for missing XML ATC codes

When a principio activo has no ATC mapping in `Prescripcion.xml` (missing or empty), the generator SHALL obtain ATC codes from CIMA only from a confident single-principle match and SHALL NOT override existing XML-derived ATC mappings.

#### Scenario: Missing XML ATC resolved from a single-principle CIMA medication

- **WHEN** a principio activo has no ATC codes in `Prescripcion.xml` and CIMA returns a single-principle medication whose detail includes `atcs[].codigo` and a matching `principiosActivos` id
- **THEN** the generator SHALL classify the principle using those CIMA ATC codes through the existing ATC classification and family-mapping rules

#### Scenario: Existing XML ATC mapping takes precedence

- **WHEN** a principio activo already has one or more ATC codes derived from `Prescripcion.xml`
- **THEN** the generator SHALL NOT query CIMA for that principle and SHALL keep the XML-derived classification

#### Scenario: Unconfident or unavailable CIMA data keeps YELLOW

- **WHEN** CIMA returns no single-principle medication, the medication detail lacks a matching `principiosActivos` id, `atcs` is empty, or any CIMA request fails
- **THEN** the principle SHALL remain classified as YELLOW with an empty family

### Requirement: Deterministic CIMA lookup and caching

The generator SHALL derive a principio's CIMA id from the leading digits of `<codigoprincipioactivo>`, query `medicamentos?idpractiv1=<id>&npactiv=1`, select the lowest numeric `nregistro` (non-numeric last), and accept `atcs[].codigo` only when `principiosActivos` contains an entry with `Number(id)` equal to that CIMA id. Lookups SHALL be cached per CIMA id within a run.

#### Scenario: Medication selection is independent of API result order

- **WHEN** a CIMA listing returns multiple `nregistro` values in any order
- **THEN** the generator SHALL select the lowest numeric `nregistro` deterministically
- **AND** non-numeric `nregistro` values SHALL sort after numeric ones

#### Scenario: Repeated CIMA id reuses cached lookup

- **WHEN** multiple principios map to the same CIMA id
- **THEN** the generator SHALL perform at most one CIMA listing and detail lookup for that id and reuse the cached ATC set

#### Scenario: CIMA request failure does not abort generation

- **WHEN** a CIMA request rejects, returns a non-OK status, or returns malformed JSON
- **THEN** the generator SHALL treat the lookup as an empty ATC set and SHALL NOT fail generation

### Requirement: YELLOW classification monitoring baseline

The project SHALL monitor the YELLOW share of generated classifications across AEMPS updates. After the CIMA ATC fallback the expected baseline is approximately 303 of 3,410 principios (about 9%) as of 2026-12-31, superseding the earlier 24% note in `ATC subgroup to family mapping`. A significant YELLOW increase SHALL trigger investigation of XML parsing, ATC mapping, or the CIMA fallback.

#### Scenario: Significant YELLOW share increase is investigated

- **WHEN** a regenerated classification shows a significant increase in YELLOW principles compared with the current baseline
- **THEN** the XML parsing, ATC mapping, and CIMA fallback SHALL be investigated for a regression
