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

---

## MODIFIED Requirements

### Requirement: ATC subgroup to family mapping

The script SHALL derive family names from `DICCIONARIO_ATC.xml` using 5-character `M01A*` and `N02BA` descriptions with any `CODE - ` prefix stripped (or as-is when unmatched). RED/AMBER principios SHALL get a derived family; GREEN SHALL get `""`; `getAtcFamily` SHALL fall back to `"Otros AINE"`. YELLOW principles SHALL be monitored across updates for regressions.

#### Scenario: Principio with M01AE01 ATC code gets Propiónico family from AEMPS

- **WHEN** a principio activo is classified as RED with ATC code `M01AE01` (Ibuprofeno)
- **THEN** its family SHALL be `"Derivados del acido propionico"` (derived from the AEMPS description for subgroup M01AE)

#### Scenario: Principio with M01AB01 ATC code gets Acético family from AEMPS

- **WHEN** a principio activo is classified as RED with ATC code `M01AB01` (Diclofenaco)
- **THEN** its family SHALL be `"Derivados del acido acetico y sustancias relacionadas"` (derived from the AEMPS description for subgroup M01AB)

#### Scenario: Principio with M01AC ATC code gets Oxicams family from AEMPS

- **WHEN** a principio activo is classified as RED with ATC code `M01AC01` (Piroxicam)
- **THEN** its family SHALL be `"Oxicams"` (derived from the AEMPS description for subgroup M01AC)

#### Scenario: GREEN principio has empty family

- **WHEN** a principio activo is classified as GREEN
- **THEN** its family SHALL be `""`

#### Scenario: AMBER principio with N02BA code gets family from AEMPS

- **WHEN** a principio activo is classified as AMBER with ATC code starting with `N02BA`
- **THEN** its family SHALL be derived from the AEMPS description for subgroup N02BA

#### Scenario: Unrecognized M01A subgroup falls back to Otros AINE

- **WHEN** a principio activo is classified as RED with an ATC code starting with `M01A` that does not match any 5-character subgroup prefix in the family map
- **THEN** its family SHALL be `"Otros AINE"`

#### Scenario: AEMPS description with code prefix has prefix stripped

- **WHEN** the AEMPS ATC dictionary contains `<descatc>M01AB - Derivados del acido acetico y sustancias relacionadas</descatc>`
- **THEN** the family name SHALL be `"Derivados del acido acetico y sustancias relacionadas"` with the `"M01AB - "` prefix removed

#### Scenario: AEMPS description without code prefix is used as-is

- **WHEN** the AEMPS ATC dictionary contains a description that does not start with an ATC code prefix pattern
- **THEN** the description SHALL be used as the family name without modification
