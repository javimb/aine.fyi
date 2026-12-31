## ADDED Requirements

### Requirement: URL query persistence and browser history

The home search experience SHALL persist the trimmed raw search query in the `q` URL parameter, restore and auto-run it on page load, and keep input and results synchronized with browser back/forward navigation.

#### Scenario: Visiting a URL with a search param auto-runs the search

- **WHEN** a user visits `/?q=ibuprofeno`
- **THEN** the search input SHALL be prefilled with `ibuprofeno`
- **AND** the search bar SHALL automatically run the existing query detection and CIMA fetch pipeline for that query without requiring form submission

#### Scenario: Submitting a search updates the URL with the raw query

- **WHEN** the user submits a non-empty query with leading or trailing whitespace
- **THEN** the URL SHALL be updated via `history.pushState` (without a full navigation) to carry `q` set to the trimmed raw query
- **AND** the search input SHALL show the trimmed query

#### Scenario: Query detection still applies to URL and submitted queries

- **WHEN** the persisted or submitted query is a CN, EAN-13, or name
- **THEN** `detectQueryType()` SHALL select the same `/api/cima?cn=` or `/api/cima?nombre=` request as before, including CN/EAN fallback behavior

#### Scenario: Browser back and forward update search state

- **WHEN** the user navigates back or forward to a history entry with a `q` parameter
- **THEN** the input SHALL update to that query and the search SHALL run again
- **WHEN** the user navigates to a history entry without `q`
- **THEN** the input SHALL clear and results, errors, and empty state SHALL be reset

#### Scenario: Barcode detection updates the URL

- **WHEN** a barcode is detected and auto-submitted
- **THEN** the URL SHALL be updated with `q` set to the detected code
- **AND** the existing search pipeline SHALL run for that code
