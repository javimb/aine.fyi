# Barcode Scanner

## Purpose

Camera-based EAN-13 barcode detection via html5-qrcode overlay, enabling users to scan medication barcodes instead of typing them manually. Includes scanner button, camera overlay, detection validation, camera permission handling, and accessibility support.

## Requirements

### Requirement: Barcode scanner button renders next to search input

A BarcodeScannerButton component SHALL render as an icon-only button (no visible text label) next to the search input. The button SHALL use the `ScanBarcode` icon from `lucide-react` (or `Barcode` if unavailable) and SHALL have an `aria-label` sourced from i18n key `search.scanButtonLabel`. The button SHALL only render when `navigator.mediaDevices?.getUserMedia` is available; on unsupported devices it SHALL NOT be rendered at all.

#### Scenario: Scanner button visible on supported device

- **WHEN** a user loads the page on a device with `navigator.mediaDevices?.getUserMedia` available
- **THEN** the BarcodeScannerButton SHALL render as an icon-only button next to the search input
- **AND** the button SHALL have an `aria-label` from i18n key `search.scanButtonLabel`

#### Scenario: Scanner button hidden on unsupported device

- **WHEN** a user loads the page on a device without `navigator.mediaDevices?.getUserMedia`
- **THEN** the BarcodeScannerButton SHALL NOT render

### Requirement: Scanner overlay opens on button tap

When the user taps the BarcodeScannerButton, a full-screen ScannerOverlay SHALL open. The overlay SHALL have a dark semi-transparent backdrop, a live camera feed from html5-qrcode, a viewfinder frame (dashed border highlighting the scan zone), and guidance text from i18n key `search.scannerTitle`. The overlay SHALL use `role="dialog"` with an `aria-label` for accessibility.

#### Scenario: Overlay opens with camera feed

- **WHEN** the user taps the BarcodeScannerButton
- **THEN** a full-screen overlay SHALL open with a dark semi-transparent backdrop
- **AND** a live camera feed SHALL be displayed
- **AND** a viewfinder frame (dashed border) SHALL highlight the scan zone
- **AND** guidance text from i18n key `search.scannerTitle` SHALL be displayed

#### Scenario: Overlay is an accessible dialog

- **WHEN** the scanner overlay opens
- **THEN** the overlay container SHALL have `role="dialog"` and an `aria-label`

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

### Requirement: Barcode detection and validation

The `useBarcodeScanner` hook SHALL manage html5-qrcode initialization and barcode detection. It SHALL initialize html5-qrcode with `formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13]` for live stream detection. When a barcode is detected, the hook SHALL apply the following validation pipeline in order: (1) validate that the code matches the pattern `/^\d{13}$/` (regex pre-filter), (2) verify the code passes EAN-13 checksum validation via `validateBarcodeEAN13`, and (3) confirm the same code appears N consecutive times (multi-read confirmation, default N=3, configurable via `confirmationThreshold`). Only after passing all three gates SHALL `lastDetected` be set, the `onDetected` callback be called, and `stopScanning` be invoked. The 2-second debounce is removed; multi-read confirmation replaces it as the accuracy filter. The `UseBarcodeScannerOptions` interface SHALL accept an optional `confirmationThreshold` number parameter (default 3).

#### Scenario: Valid EAN-13 barcode detected and confirmed

- **WHEN** html5-qrcode detects a 13-digit code that passes the EAN-13 checksum
- **AND** the same code is detected `confirmationThreshold` consecutive times
- **THEN** `lastDetected` SHALL be set to the confirmed code
- **AND** the `onDetected` callback SHALL be called with the confirmed code
- **AND** scanning SHALL stop automatically

#### Scenario: Code passes regex but fails checksum

- **WHEN** html5-qrcode detects a 13-digit code that fails EAN-13 checksum validation
- **THEN** the detection SHALL be ignored
- **AND** scanning SHALL continue

#### Scenario: Invalid barcode format ignored

- **WHEN** html5-qrcode detects a code that is NOT 13 digits long or contains non-numeric characters
- **THEN** the detection SHALL be ignored
- **AND** scanning SHALL continue

### Requirement: EAN-13 checksum validation

A pure function `validateBarcodeEAN13(code: string): boolean` SHALL be exported from `src/lib/validate-barcode.ts`. It SHALL verify the EAN-13 checksum digit: sum the digits at odd positions (1st, 3rd, 5th, ..., 11th), add three times the sum of digits at even positions (2nd, 4th, 6th, ..., 12th), then verify that the 13th digit (check digit) makes the total sum divisible by 10. The function SHALL return `false` for codes that are not exactly 13 digits, contain non-numeric characters, or fail the checksum calculation. The function SHALL be decoder-agnostic and not depend on React or any barcode library.

#### Scenario: Valid EAN-13 code passes checksum

- **WHEN** `validateBarcodeEAN13` is called with a valid EAN-13 code (e.g., "8470006543215")
- **THEN** the function SHALL return `true`

#### Scenario: Invalid checksum digit fails

- **WHEN** `validateBarcodeEAN13` is called with a 13-digit code where the check digit does not match
- **THEN** the function SHALL return `false`

#### Scenario: Code with fewer than 13 digits fails

- **WHEN** `validateBarcodeEAN13` is called with a code shorter than 13 digits
- **THEN** the function SHALL return `false`

#### Scenario: Code with non-numeric characters fails

- **WHEN** `validateBarcodeEAN13` is called with a code containing non-digit characters
- **THEN** the function SHALL return `false`

#### Scenario: Digit transposition fails checksum

- **WHEN** `validateBarcodeEAN13` is called with a code where two adjacent digits are transposed
- **THEN** the function SHALL return `false`

### Requirement: Multi-read confirmation

The `useBarcodeScanner` hook SHALL require the same barcode code to be detected N consecutive times before accepting it as valid. The default threshold SHALL be 3, configurable via the `confirmationThreshold` option in `UseBarcodeScannerOptions`. When a different code is detected mid-sequence, the counter SHALL reset to 1 for the new code. Confirmation state SHALL be tracked via `useRef` (not `useState`) and SHALL be reset when `startScanning` is called. The `confirmCountRef` and `confirmCodeRef` refs SHALL NOT trigger re-renders.

#### Scenario: Code confirmed after N consecutive detections

- **WHEN** html5-qrcode detects the same EAN-13 code `confirmationThreshold` consecutive times
- **THEN** `lastDetected` SHALL be set to the confirmed code
- **AND** the `onDetected` callback SHALL be called with the confirmed code
- **AND** scanning SHALL stop automatically

#### Scenario: Counter resets on different code mid-sequence

- **WHEN** html5-qrcode detects code A fewer than `confirmationThreshold` times consecutively
- **AND** then detects a different code B
- **THEN** the confirmation counter SHALL reset to 1 for code B
- **AND** scanning SHALL continue

#### Scenario: Custom confirmation threshold

- **WHEN** `useBarcodeScanner` is called with `{ confirmationThreshold: 2 }`
- **AND** html5-qrcode detects the same EAN-13 code 2 consecutive times
- **THEN** the code SHALL be accepted and confirmed

#### Scenario: Confirmation state resets on new scan session

- **WHEN** `startScanning` is called to begin a new scan session
- **THEN** the confirmation counter and last-confirmed code refs SHALL be reset to their initial values

### Requirement: Scanner auto-close on detection

When a valid EAN-13 barcode is detected and validated, the overlay SHALL display a green flash feedback briefly (~300ms), then auto-close. The detected barcode SHALL be announced to screen readers via an `aria-live="polite"` region using i18n key `search.scannerDetected`.

#### Scenario: Auto-close after successful scan

- **WHEN** a valid barcode is detected and validated
- **THEN** a green flash feedback SHALL appear briefly
- **AND** the overlay SHALL auto-close after approximately 300ms

#### Scenario: Screen reader announces detection

- **WHEN** a valid barcode is detected
- **THEN** the `aria-live="polite"` region SHALL announce the text from i18n key `search.scannerDetected`

### Requirement: Scanning status indicator

While the camera is active and scanning, the overlay SHALL display a status indicator with the text from i18n key `search.scannerStatus`.

#### Scenario: Status indicator shows while scanning

- **WHEN** the scanner overlay is open and the camera is active
- **THEN** the status indicator SHALL display the text from i18n key `search.scannerStatus`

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

### Requirement: Camera hardware cleanup

The `useBarcodeScanner` hook SHALL clean up all camera resources on unmount and when scanning stops. html5-qrcode SHALL be stopped and its rendered UI cleared, and all camera media tracks SHALL be released.

#### Scenario: Camera stops on overlay close

- **WHEN** the overlay closes (via close button, Escape key, or successful detection)
- **THEN** html5-qrcode SHALL be stopped and cleared
- **AND** all camera media tracks SHALL be released

#### Scenario: Camera cleanup on unmount

- **WHEN** the component using `useBarcodeScanner` unmounts
- **THEN** html5-qrcode SHALL be stopped and cleared
- **AND** all camera media tracks SHALL be released

### Requirement: Rear camera preference on mobile

On mobile devices, the scanner SHALL configure html5-qrcode to use the rear-facing camera with `facingMode: "environment"`. On desktop, it SHALL use the default (unconstrained) camera configuration.

#### Scenario: Rear camera on mobile device

- **WHEN** the scanner starts on a mobile device
- **THEN** html5-qrcode SHALL be started with a camera configuration of `{ facingMode: "environment" }`

#### Scenario: Default camera on desktop

- **WHEN** the scanner starts on a desktop device
- **THEN** html5-qrcode SHALL be started with the default (unconstrained) camera configuration

### Requirement: Detection result propagation to search

The `useBarcodeScanner` hook SHALL accept an optional `onDetected` callback via its options parameter. When a valid barcode is detected, this callback SHALL be invoked with the detected code string. The SearchBar component SHALL provide this callback to set the `query` state and call `searchWithQuery` directly, reusing the existing search pipeline (`detectQueryType` → API call with CN/EAN-13 fallback). This avoids React effect-based state synchronization and ensures the search is triggered synchronously with detection.

#### Scenario: Detected barcode populates search input

- **WHEN** a valid barcode is detected
- **THEN** the `onDetected` callback SHALL be invoked with the detected code
- **AND** the SearchBar query input SHALL be populated with the detected barcode value
- **AND** `searchWithQuery` SHALL be called automatically with the detected code

#### Scenario: Detected barcode follows existing search flow

- **WHEN** a barcode is detected and auto-submitted
- **THEN** the search SHALL follow the existing pipeline (`detectQueryType` → API call → fallback if needed)
- **AND** no modifications to the existing search logic SHALL be required
