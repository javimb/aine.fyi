## Why

European medicine packs carry a GS1 DataMatrix on the box, not a linear EAN-13, so today users cannot use the camera scanner on a real medication package and must type the CN manually. The scanner already runs on `html5-qrcode@2.3.9`, whose ZXing bundle supports DataMatrix, and issue #37 verified the decoded GS1 payload shape and CIMA mapping — so DataMatrix support is now a small, additive change that lets users scan real boxes directly and reach the existing CIMA lookup.

## What Changes

**Scanner formats**

- From: `formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13]` only.
- To: `formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13, Html5QrcodeSupportedFormats.DATA_MATRIX]`, using the ZXing decoder path (`useBarCodeDetectorIfSupported: false`) for deterministic payload formatting.
- Reason: decode the GS1 DataMatrix found on medicine packaging.
- Impact: non-breaking, additive for users; same lazy-loaded engine, no new dependency.

**GS1 DataMatrix parsing and CN derivation**

- From: detected text must match `/^\d{13}$/` and pass EAN-13 checksum validation to be accepted.
- To: a pure GS1 parser (`src/lib/parse-gs1.ts`) handles GS separators (`\u001d`) and AI ordering, preferring AI `712` (Spain NHRN, 7 digits, validated against `847000` + EAN-13 checksum) and falling back to AI `01` (GTIN-14, only when prefixed `0847000` and passing `validateBarcodeEAN13`). Non-GS1 and invalid payloads are ignored silently.
- Reason: issue #37 verified that real GS1 DataMatrix payloads start with GS, use GS before variable-length AIs, do not guarantee AI order, and require AI `712` plus prefix validation to avoid bogus CNs.
- Impact: non-breaking; raw non-GS1 DataMatrix text never reaches the search bar.

**Detection normalization and multi-read confirmation**

- From: multi-read confirmation compares the raw detected string (13-digit EAN-13 only).
- To: both EAN-13 and DataMatrix detections normalize to `{ cn, ean13 }`; multi-read confirmation keys on the canonical 6-digit CN, and `lastDetected`/`onDetected` emit the canonical 13-digit EAN-13 (original EAN-13 for linear scans, derived EAN-13 for DataMatrix).
- Reason: GS formatting variation across frames/decoders would never confirm on raw text, and the canonical EAN-13 keeps the existing search pipeline unchanged.
- Impact: EAN-13 UX and search flow stay byte-identical; DataMatrix scans flow through `detectQueryType` → `extractCnFromEan13` → `/api/cima?cn=…`.

**Barcode scanner spec**

- From: requirements and scenarios describe EAN-13 scanning only.
- To: requirements cover both EAN-13 and GS1 DataMatrix formats, GS1 parsing/CN derivation, normalization before confirmation, and silent dropping of non-GS1/invalid DataMatrix payloads.
- Reason: the behavior contract must include the new supported format.
- Impact: spec-only; no UI, i18n, or API changes.

## Capabilities

### New Capabilities

None — DataMatrix scanning extends the existing barcode-scanner capability rather than introducing a new one.

### Modified Capabilities

- `barcode-scanner`: adds GS1 DataMatrix as a supported format alongside EAN-13, including GS1 AI parsing, CN derivation (AI `712` preferred, validated `0847000` AI `01` fallback), CN-based multi-read confirmation, canonical EAN-13 emission, and silent rejection of non-GS1/invalid DataMatrix payloads.

## Impact

- **Code:** new `src/lib/parse-gs1.ts`; update `src/hooks/use-barcode-scanner.ts` (formats, ZXing path, normalizer, confirmation key, canonical EAN-13 payload).
- **Tests:** new `src/lib/parse-gs1.test.ts`; extend `src/hooks/use-barcode-scanner.test.ts` with `DATA_MATRIX` format config, GS1 payload/GS-variation, AI `712`, indicator ≠ 0 rejection, and non-GS1 `HOLA MUNDO` cases while keeping existing EAN-13 coverage. Manual device check on iOS + Android with a real medicine box.
- **Dependencies:** none — `html5-qrcode@^2.3.9` already includes DataMatrix support; no new packages.
- **Unchanged:** search bar, scanner overlay, i18n messages, CIMA API/proxy, `query-detection.ts`, and result rendering.
- **Out of scope:** surfacing expiry (`17`), batch (`10`), or serial (`21`) AIs; native `BarcodeDetector` DataMatrix path; other symbologies.
