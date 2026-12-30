## MODIFIED Requirements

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
