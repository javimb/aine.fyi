## MODIFIED Requirements

### Requirement: Camera permission handling

When the user taps the scan button, `useBarcodeScanner.startScanning()` SHALL request camera permission. If permission is denied or the camera is unavailable, the overlay SHALL display a permission-denied state with a message from i18n key `search.scannerPermissionDenied`, along with retry and dismiss buttons. The retry and dismiss buttons SHALL render legible text meeting WCAG 2.1 AA contrast (at least 4.5:1) against their respective rendered backgrounds on the overlay's dark backdrop.

#### Scenario: Camera permission granted

- **WHEN** the user grants camera permission
- **THEN** the camera feed SHALL start and scanning SHALL begin

#### Scenario: Camera permission denied

- **WHEN** the user denies camera permission or the camera is unavailable
- **THEN** the overlay SHALL display a message from i18n key `search.scannerPermissionDenied`
- **AND** retry and dismiss buttons SHALL be shown

#### Scenario: Retry camera permission

- **WHEN** the user taps the retry button after a permission denial
- **THEN** the permission request SHALL be attempted again

#### Scenario: Dismiss camera permission error

- **WHEN** the user taps the dismiss button after a permission denial
- **THEN** the overlay SHALL close

#### Scenario: Permission-denied action buttons are legible

- **WHEN** the permission-denied state is displayed on the overlay's black backdrop
- **THEN** the retry and dismiss buttons SHALL render text with at least 4.5:1 contrast against their respective rendered backgrounds
