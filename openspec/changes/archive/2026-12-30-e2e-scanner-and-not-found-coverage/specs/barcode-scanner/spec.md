## MODIFIED Requirements

### Requirement: Scanner overlay close button and keyboard support

The ScannerOverlay SHALL provide a top-right close button with an X icon and `aria-label` from i18n key `search.closeScannerLabel`, and SHALL close on Escape. While open, focus SHALL move to the first focusable control (the close button) and remain trapped, recovering to the first focusable control if focus leaves; Tab and Shift+Tab SHALL cycle through controls without leaving the dialog. On close, focus SHALL return to the previously focused element (the scanner button).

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
