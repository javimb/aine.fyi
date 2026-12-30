## ADDED Requirements

### Requirement: Scanner, empty-results, and not-found E2E coverage

The Playwright E2E suite SHALL cover scanner overlay interactions, empty search results, and not-found/404 states using route and media mocks without live CIMA API calls or a physical camera. Scanner coverage SHALL reside in `e2e/exhaustive/scanner.spec.ts`; empty-results and not-found coverage SHALL reside in `e2e/exhaustive/not-found.spec.ts`. The existing smoke/exhaustive Playwright project split, `playwright.config.ts`, and CI Playwright step order SHALL remain unchanged.

#### Scenario: Scanner overlay opens with focus inside the dialog

- **WHEN** the E2E scanner test clicks the scanner button
- **THEN** the scanner dialog SHALL be visible and focus SHALL move inside the overlay

#### Scenario: Scanner focus trap and Escape close are covered

- **WHEN** the scanner overlay is open and the user presses Tab, Shift+Tab, or Escape
- **THEN** Tab and Shift+Tab SHALL keep focus within the overlay and Escape SHALL close the overlay with focus restored to the scanner button

#### Scenario: Scanner close button and permission-denied state are covered

- **WHEN** the E2E scanner test clicks the close button or mocks `getUserMedia` to reject
- **THEN** the close button SHALL close the overlay and restore focus to the scanner button
- **AND** the rejected request SHALL display the permission-denied alert with retry and dismiss controls
- **AND** retrying SHALL re-attempt camera access while keeping focus inside the dialog

#### Scenario: Empty results state is covered

- **WHEN** the E2E test mocks `/api/cima*` to return an empty `resultados` array and submits a search
- **THEN** the empty-results status message SHALL be visible without error alerts or result cards

#### Scenario: CN 404 fallback is covered

- **WHEN** the E2E test mocks a CN lookup to return HTTP 404 and the name fallback to return results or an empty array
- **THEN** the app SHALL fall back to the name lookup and render the fallback results or the empty-results status message

#### Scenario: Unknown route not-found state is covered

- **WHEN** the E2E test navigates to an unknown route
- **THEN** the response SHALL have HTTP status 404 and the not-found page SHALL be visible
