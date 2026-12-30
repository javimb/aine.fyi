## MODIFIED Requirements

### Requirement: Scanner overlay close button and keyboard support

The ScannerOverlay SHALL provide a close button in the top-right corner with an X icon and `aria-label` from i18n key `search.closeScannerLabel`. The overlay SHALL support closing via the Escape key. When the overlay opens, focus SHALL move to the first focusable control within the dialog (the close button). Focus SHALL be trapped within the overlay while it is open; Tab and Shift+Tab SHALL cycle through the overlay's focusable controls and SHALL NOT move focus outside the dialog. When the overlay closes, focus SHALL return to the element that was focused before the overlay opened (the scanner button).

#### Scenario: Close button closes overlay

- **WHEN** the user taps the close button in the overlay
- **THEN** the overlay SHALL close
- **AND** the camera SHALL be stopped

#### Scenario: Escape key closes overlay

- **WHEN** the overlay is open and the user presses the Escape key
- **THEN** the overlay SHALL close
- **AND** the camera SHALL be stopped

#### Scenario: Overlay receives focus when opened

- **WHEN** the overlay opens
- **THEN** focus SHALL move to the close button inside the overlay dialog

#### Scenario: Focus is trapped in overlay

- **WHEN** the overlay is open
- **THEN** focus SHALL be trapped within the overlay
- **AND** Tab/Shift+Tab SHALL cycle through focusable controls inside the overlay and SHALL NOT move focus outside it

#### Scenario: Focus returns to trigger on close

- **WHEN** the overlay closes via the close button, Escape key, auto-close after detection, or permission-denied dismiss button
- **THEN** focus SHALL return to the scanner button that opened the overlay
