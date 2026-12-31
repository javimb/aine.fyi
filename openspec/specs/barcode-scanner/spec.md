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

The `useBarcodeScanner` hook SHALL initialize html5-qrcode with `formatsToSupport` containing `EAN_13` and `DATA_MATRIX` and `useBarCodeDetectorIfSupported: false`. Detections SHALL normalize to `{ cn, ean13 }` or be rejected: EAN-13 SHALL pass `/^\d{13}$/` and `validateBarcodeEAN13`; DataMatrix SHALL follow the GS1 requirements. Confirmation SHALL key on the canonical CN (default 3 via `confirmationThreshold`). After confirmation, emit the canonical EAN-13 via `lastDetected`/`onDetected` and call `stopScanning`.

#### Scenario: Valid EAN-13 barcode detected and confirmed

- **WHEN** html5-qrcode detects a 13-digit code that passes the EAN-13 checksum
- **AND** the same code is detected `confirmationThreshold` consecutive times
- **THEN** `lastDetected` SHALL be set to the confirmed 13-digit EAN-13 code
- **AND** the `onDetected` callback SHALL be called with the confirmed 13-digit EAN-13 code
- **AND** scanning SHALL stop automatically

#### Scenario: Valid GS1 DataMatrix detected and confirmed

- **WHEN** html5-qrcode detects a valid GS1 DataMatrix payload whose CN derivation succeeds
- **AND** the same canonical CN is detected `confirmationThreshold` consecutive times
- **THEN** `lastDetected` SHALL be set to the derived canonical 13-digit EAN-13
- **AND** the `onDetected` callback SHALL be called with the derived canonical 13-digit EAN-13
- **AND** scanning SHALL stop automatically

#### Scenario: Code passes regex but fails checksum

- **WHEN** html5-qrcode detects a 13-digit code that fails EAN-13 checksum validation
- **THEN** the detection SHALL be ignored
- **AND** scanning SHALL continue

#### Scenario: Invalid barcode format ignored

- **WHEN** html5-qrcode detects a code that is NOT a valid EAN-13 or derivable GS1 DataMatrix payload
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

The `useBarcodeScanner` hook SHALL require the same canonical 6-digit CN to be detected N consecutive times before accepting a detection. The default threshold SHALL be 3, configurable via `confirmationThreshold` in `UseBarcodeScannerOptions`. A different CN SHALL reset the counter to 1 for the new CN. Confirmation SHALL compare canonical CNs, not raw decoded strings. State SHALL use `useRef` (not `useState`), reset on `startScanning`, and SHALL NOT trigger re-renders.

#### Scenario: Code confirmed after N consecutive detections

- **WHEN** html5-qrcode detects payloads whose canonical CN is the same `confirmationThreshold` consecutive times
- **THEN** `lastDetected` SHALL be set to the canonical 13-digit EAN-13
- **AND** the `onDetected` callback SHALL be called with the canonical 13-digit EAN-13
- **AND** scanning SHALL stop automatically

#### Scenario: GS formatting variations of the same product confirm together

- **WHEN** html5-qrcode reports a GS1 DataMatrix payload with a leading GS separator and then reports the same product's payload with different GS placement or AI ordering
- **THEN** both SHALL count toward the same canonical CN confirmation sequence

#### Scenario: Counter resets on different code mid-sequence

- **WHEN** html5-qrcode detects code A fewer than `confirmationThreshold` times consecutively
- **AND** then detects a different canonical CN B
- **THEN** the confirmation counter SHALL reset to 1 for code B
- **AND** scanning SHALL continue

#### Scenario: Custom confirmation threshold

- **WHEN** `useBarcodeScanner` is called with `{ confirmationThreshold: 2 }`
- **AND** html5-qrcode detects payloads with the same canonical CN 2 consecutive times
- **THEN** the canonical EAN-13 SHALL be accepted and confirmed

#### Scenario: Confirmation state resets on new scan session

- **WHEN** `startScanning` is called to begin a new scan session
- **THEN** the confirmation counter and last-confirmed canonical CN refs SHALL be reset to their initial values

### Requirement: Scanner auto-close on detection

When a valid barcode (EAN-13 or GS1 DataMatrix) is detected and validated, the overlay SHALL display a green flash feedback briefly (~300ms), then auto-close. The detected barcode SHALL be announced to screen readers via an `aria-live="polite"` region using i18n key `search.scannerDetected`.

#### Scenario: Auto-close after successful scan

- **WHEN** a valid EAN-13 or GS1 DataMatrix barcode is detected and validated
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

The `useBarcodeScanner` hook SHALL accept an optional `onDetected` callback. On a valid detection, it SHALL invoke `onDetected` with the canonical 13-digit EAN-13 (original EAN-13 for linear scans, derived EAN-13 for GS1 DataMatrix). SearchBar SHALL pass a callback that sets `query` and calls `searchWithQuery` directly, reusing the existing pipeline (`detectQueryType` → API call with CN/EAN-13 fallback), with no effect-based synchronization.

#### Scenario: Detected barcode populates search input

- **WHEN** a valid EAN-13 or GS1 DataMatrix barcode is detected
- **THEN** the `onDetected` callback SHALL be invoked with the canonical 13-digit EAN-13
- **AND** the SearchBar query input SHALL be populated with the canonical 13-digit EAN-13 value
- **AND** `searchWithQuery` SHALL be called automatically with that value

#### Scenario: Detected barcode follows existing search flow

- **WHEN** a barcode is detected and auto-submitted
- **THEN** the search SHALL follow the existing pipeline (`detectQueryType` → API call → fallback if needed)
- **AND** no modifications to the existing search logic SHALL be required

#### Scenario: Detected DataMatrix barcode follows existing search flow

- **WHEN** a GS1 DataMatrix is detected and its canonical EAN-13 is auto-submitted
- **THEN** the search SHALL follow the existing pipeline (`detectQueryType` → `extractCnFromEan13` → `/api/cima?cn=…` → fallback if needed)
- **AND** no modifications to the existing search logic SHALL be required

### Requirement: DataMatrix format enabled in scanner engine

The `useBarcodeScanner` hook SHALL initialize `html5-qrcode` with `formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13, Html5QrcodeSupportedFormats.DATA_MATRIX]` and SHALL disable the native `BarcodeDetector` path with `useBarCodeDetectorIfSupported: false` so the ZXing decoder produces a consistent GS1 payload format across browsers.

#### Scenario: Scanner configured for EAN-13 and DataMatrix

- **WHEN** `startScanning` initializes `html5-qrcode`
- **THEN** the `formatsToSupport` option SHALL contain both `Html5QrcodeSupportedFormats.EAN_13` and `Html5QrcodeSupportedFormats.DATA_MATRIX`
- **AND** the `Html5Qrcode` constructor SHALL receive `useBarCodeDetectorIfSupported: false`

### Requirement: GS1 DataMatrix payload parsing

A decoder-agnostic module `src/lib/parse-gs1.ts` SHALL export `parseGs1()`, `isGs1()`, and `deriveCnFromGs1()` with no React or barcode-library imports. The parser SHALL normalize GS (`\u001d`) separators, strip a leading GS, parse AIs in any order, handle fixed-length `01`/`17`/`712` and variable-length `10`/`21` up to GS or end, and reject malformed or truncated payloads without throwing.

#### Scenario: AIs parsed independent of order and missing leading GS

- **WHEN** `parseGs1` receives the same AI values in different orders or without the leading GS separator
- **THEN** it SHALL return the same parsed AI map

#### Scenario: Variable-length AIs terminated by GS

- **WHEN** `parseGs1` receives `\u001d01084700067272321727123110LOT123\u001d21SN999`
- **THEN** it SHALL parse AI `10` as `LOT123` and AI `21` as `SN999`

#### Scenario: Malformed or truncated GS1 payload rejected safely

- **WHEN** `parseGs1` or `deriveCnFromGs1` receives a truncated or malformed GS1 payload such as `\u001d01084`
- **THEN** it SHALL return `null` without throwing

#### Scenario: GS1 detection distinguishes GS1 from plain text

- **WHEN** `isGs1` is called with a GS-prefixed GS1 payload such as `\u001d0108470006727232`
- **THEN** it SHALL return `true`
- **AND** when called with plain text such as `HOLA MUNDO` it SHALL return `false`

### Requirement: GS1 DataMatrix CN derivation

`deriveCnFromGs1()` SHALL return the 6-digit CN and canonical 13-digit EAN-13, ignoring AIs `17`, `10`, and `21`. It SHALL prefer AI `712`: validate the 7-digit NHRN via reconstructed EAN-13 `847000` + NHRN through `validateBarcodeEAN13`, then take the first 6 digits. Otherwise it SHALL accept AI `01` only when prefixed `0847000`, dropping the leading `0` and requiring `validateBarcodeEAN13` before `extractCnFromEan13`; other prefixes or indicators SHALL fail.

#### Scenario: GS1 payload with AI 01 template, lot, and serial

- **WHEN** `deriveCnFromGs1` receives `\u001d01084700067272321727123110LOT123\u001d21SN999`
- **THEN** it SHALL derive the canonical EAN-13 `8470006727232` and the CN `672723`

#### Scenario: AI 712 preferred and validated

- **WHEN** `deriveCnFromGs1` receives `\u001d010847000672723221SN999\u001d7126727232`
- **THEN** it SHALL validate the 7-digit AI `712` NHRN against the reconstructed EAN-13 `8470006727232`
- **AND** it SHALL return the CN `672723`

#### Scenario: AI 712 supplies CN when AI 01 indicator is non-zero

- **WHEN** `deriveCnFromGs1` receives a GS1 payload whose AI `01` GTIN has a non-zero indicator but whose AI `712` NHRN is valid
- **THEN** it SHALL accept the payload using AI `712` and return the CN derived from the NHRN

#### Scenario: AI 712 with invalid checksum rejected

- **WHEN** `deriveCnFromGs1` receives `\u001d7126727233` (7-digit NHRN reconstructing to an EAN-13 that fails `validateBarcodeEAN13`)
- **THEN** it SHALL return `null`

#### Scenario: Non-zero indicator GTIN without AI 712 rejected

- **WHEN** `deriveCnFromGs1` receives `\u001d01184700067272391727123110LOT1`
- **THEN** it SHALL return `null`

#### Scenario: Foreign GTIN prefix rejected

- **WHEN** `deriveCnFromGs1` receives a GS1 payload whose valid-looking AI `01` GTIN-14 does not start with `0847000`
- **THEN** it SHALL return `null`

### Requirement: Non-GS1 and invalid DataMatrix payloads ignored

When the `useBarcodeScanner` hook cannot normalize a detected payload to a canonical EAN-13/CN pair, it SHALL silently ignore the detection: it SHALL NOT set `lastDetected`, SHALL NOT call `onDetected`, and SHALL continue scanning. Raw non-GS1 DataMatrix text SHALL never reach `SearchBar`, `detectQueryType`, or the search input.

#### Scenario: Non-GS1 DataMatrix content ignored silently

- **WHEN** `html5-qrcode` reports `HOLA MUNDO` for a DataMatrix
- **THEN** `lastDetected` SHALL remain unchanged
- **AND** `onDetected` SHALL NOT be called
- **AND** scanning SHALL continue

#### Scenario: Invalid GS1 DataMatrix ignored

- **WHEN** `html5-qrcode` reports a GS1 DataMatrix that fails AI `712`/AI `01` validation or checksum validation
- **THEN** the detection SHALL be ignored
- **AND** `onDetected` SHALL NOT be called
- **AND** scanning SHALL continue

#### Scenario: Scanning continues to a valid code after an ignored payload

- **WHEN** `html5-qrcode` reports an invalid or non-GS1 payload and then reports a valid barcode `confirmationThreshold` consecutive times
- **THEN** the valid barcode SHALL be confirmed and emitted via `onDetected`
- **AND** scanning SHALL stop automatically

---
