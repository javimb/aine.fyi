## Context

The app's camera scanner currently reads only EAN-13 linear barcodes via `html5-qrcode@2.3.9` (migrated in the archived `upgrade-barcode-scanner` change). Physical medicine packs in the EU/Spain carry a **GS1 DataMatrix** 2D barcode instead, per the Falsified Medicines Directive (FMD). Users can currently type a CN or EAN-13, but cannot scan a real box directly.

Current flow:

- `src/hooks/use-barcode-scanner.ts` loads `html5-qrcode` lazily, configures `formatsToSupport: [EAN_13]`, and runs `onSuccess(decodedText)` through `/^\d{13}$/` → `validateBarcodeEAN13` → multi-read confirmation (raw-string comparison, default threshold 3). On confirmation it sets `lastDetected`, calls `onDetected(code)`, and stops.
- `SearchBar` passes the detected string to `query`, then `searchWithQuery` → `detectQueryType` → `extractCnFromEan13` (slices the 6-digit CN at EAN-13 positions 7–12) → `/api/cima?cn=…`.
- `src/lib/validate-barcode.ts` exports the pure `validateBarcodeEAN13`; `src/lib/query-detection.ts` exports `detectQueryType` and `extractCnFromEan13`. CIMA accepts only the 6-digit `cn` (7-digit `cn` returns 204).

Constraint discovered and verified in issue #37 with the ZXing bundle shipped in `html5-qrcode@2.3.9` (`MultiFormatReader`, `POSSIBLE_FORMATS=[DATA_MATRIX]`, no `ASSUME_GS1`):

| GS1 payload                                                | decoded text (GS shown as `<GS>`)                 |
| ---------------------------------------------------------- | ------------------------------------------------- |
| `(01)08470006727232(17)271231(10)LOT123(21)SN999`          | `<GS>01084700067272321727123110LOT123<GS>21SN999` |
| `(01)08470006727232(21)SN999(712)6727232`                  | `<GS>010847000672723221SN999<GS>7126727232`       |
| `(01)18470006727239(17)271231(10)LOT1` (case, indicator 1) | `<GS>01184700067272391727123110LOT1`              |
| non-GS1 `HOLA MUNDO`                                       | `HOLA MUNDO`                                      |

Decoded text starts with a GS separator (`\u001d`), uses GS before variable-length AIs, and AI order is not guaranteed. Passing `08470006727232` through the existing helpers works: drop leading `0` → `8470006727232` → `validateBarcodeEAN13` ✓ → `extractCnFromEan13` → `672723` ✓. Indicator ≠ 0 (`18470006727239`) must stay rejected unless AI `712` supplies the CN. AI `712` (Spain NHRN, 7 digits) must be checksum-validated against `847000` + 7 digits and sliced to 6 digits before querying CIMA.

## Goals / Non-Goals

**Goals:**

- Decode GS1 DataMatrix medicine-pack barcodes with the existing `html5-qrcode` engine (`EAN_13` + `DATA_MATRIX`).
- Parse GS1 AI streams reliably regardless of AI order and variable-length fields (`10`, `21`) with GS separators.
- Derive the 6-digit CIMA CN: prefer AI `712`; fall back to AI `01` only for valid `0847000…` GTINs that pass `validateBarcodeEAN13`.
- Normalize detections to a stable canonical value before multi-read confirmation so GS variation across frames/decoders still confirms.
- Drop invalid and non-GS1 DataMatrix payloads silently (never reach `onDetected` or the search bar).
- Preserve all existing EAN-13 scanning behavior, overlay UX, accessibility, and the CIMA search pipeline.

**Non-Goals:**

- Surfacing expiry (`17`), batch (`10`), or serial (`21`) AIs to the UI (separate issue if wanted).
- Supporting GS1 QR/DataBar or other symbologies.
- Changes to the overlay UI, i18n strings, search bar, result rendering, or the CIMA proxy.
- Enabling native `BarcodeDetector` for DataMatrix (output format unverified; deferred).
- Replacing or adding barcode dependencies.

## Decisions

1. **Extend `formatsToSupport` to `[EAN_13, DATA_MATRIX]`.** Reason: `html5-qrcode`'s ZXing bundle already supports DataMatrix; this is an additive one-line config change while keeping the dynamic import. Alternative: a second engine or native `BarcodeDetector` — rejected in the previous change and still unnecessary.

2. **Force the ZXing decoder path with `useBarCodeDetectorIfSupported: false`.** Reason: html5-qrcode defaults to native `BarcodeDetector` where available, and its GS1 DataMatrix output formatting (`rawValue` with/without GS separators) is unverified. Forcing ZXing gives one deterministic payload shape (the verified table above) across all browsers and keeps the parser testable. Alternative: leave the default on and add defensive normalization for unknown native output — rejected until device verification; revisit later as a performance optimization.

3. **Add a pure, decoder-agnostic GS1 parser module `src/lib/parse-gs1.ts`** exporting `parseGs1()` (GS normalization + AI map), `isGs1()`, and `deriveCnFromGs1()`. It strips leading GS (`\u001d`), walks known AIs independent of order: fixed-length `01` (14 digits), `17` (6 digits), `712` (7-digit Spain NHRN), and variable-length `10`/`21` terminated by GS or end of payload; ignores `17`/`10`/`21` for CN derivation; rejects malformed or unknown-AI payloads safely. No React or barcode-library imports, mirroring `validate-barcode.ts`. Alternative: positional slicing (rejected: breaks on AI order/variable fields/AI `712`) or regex search for `01` (rejected: cannot validate structure or AI `712` reliably).

4. **CN derivation rules.** Prefer AI `712`: require exactly 7 digits, reconstruct EAN-13 `847000` + NHRN, require `validateBarcodeEAN13`, then slice to 6 digits (`extractCnFromEan13` of the reconstructed EAN-13). Fall back to AI `01`: require 14 digits starting `0847000`, drop the leading `0` to get a 13-digit EAN-13, require `validateBarcodeEAN13`, then use `extractCnFromEan13`. Reject all other payloads, including non-zero indicator GTINs without a valid AI `712` (e.g. `18470006727239`). Reason: never produce a bogus CN from foreign/non-pharma GS1 codes; AEMPS requires AI `712` support when the product code is a plain GTIN.

5. **Single normalizer feeds the existing confirmation and search contract.** A helper in the hook (or a small `normalizeDetection(decodedText)` beside the parser) returns `{ cn, ean13 } | null`:
   - EAN-13 input: `/^\d{13}$/` + `validateBarcodeEAN13` → `{ cn: extractCnFromEan13(code), ean13: code }`.
   - DataMatrix/GS1 input: `deriveCnFromGS1` → canonical derived EAN-13 (`ai01.slice(1)` or `847000` + AI `712` NHRN) and its CN.
     Multi-read confirmation keys on the canonical 6-digit `cn`, so the same product decoded with or without GS separators/AI ordering variation confirms consistently. `lastDetected` and `onDetected` still emit the canonical 13-digit EAN-13, keeping the search pipeline (`detectQueryType` → `ean13` → `extractCnFromEan13` → `/api/cima?cn=…`) and EAN-13 behavior byte-identical. Alternative: emit the 6-digit CN directly for DataMatrix (rejected: forks the `onDetected` payload contract by format and changes the input displayed in the search bar; derived EAN-13 reuses the existing pipeline unchanged).

6. **Drop non-GS1/invalid payloads silently.** `HOLA MUNDO` (and any payload not matching EAN-13 or valid GS1) returns `null`; the hook ignores it without setting `lastDetected`, calling `onDetected`, or stopping the scan. Must not route raw GS1 text into the search bar where `detectQueryType` would classify it as a name query.

7. **No changes outside the hook, parser, tests, and spec.** `SearchBar`, overlay, i18n, CIMA proxy, and `query-detection.ts` stay untouched. New module gets its own unit tests; hook tests gain mocked `DATA_MATRIX` + GS1 cases. No dependency changes.

## Risks / Trade-offs

- **[Native `BarcodeDetector` payload differences (GS separators present/absent)] → Mitigation:** force ZXing via `useBarCodeDetectorIfSupported: false`, so one verified payload shape is parsed everywhere; document the native path as a future opt-in after device verification.
- **[Foreign or non-pharma GS1 DataMatrix producing a bogus CN] → Mitigation:** require `0847000` prefix for AI `01`, validate checksum via `validateBarcodeEAN13`, validate AI `712` by reconstructing `847000` + NHRN, reject everything else.
- **[AI order and variable-length fields breaking parsing] → Mitigation:** real AI-stream parser with GS terminator handling and fixed/variable AI table; unit tests cover both verified issue #37 payloads, reordered AIs, with/without leading GS, and malformed/truncated input.
- **[GS variation across frames prevents multi-read confirmation] → Mitigation:** confirmation compares the normalized 6-digit CN, not the raw decoded text; hook test feeds GS-prefixed and plain variants to confirm the same product reaches threshold.
- **[Non-GS1 DataMatrix leaking into search as a name query] → Mitigation:** normalizer returns `null` for non-GS1 payloads; hook test asserts `HOLA MUNDO` never calls `onDetected`/sets `lastDetected`.
- **[Indicator ≠ 0 GTINs (multipacks/cases) falsely accepted] → Mitigation:** reject AI `01` starting with anything other than `0847000`; test with `18470006727239`.
- **[Camera reliability for DataMatrix on target devices] → Mitigation:** manual test on iOS + Android with a real medicine box (issue label `needs-device-test`); automated parser/hook tests cover decoding logic, device test covers optics. Not blocking the automated plan.
- **[`html5-qrcode` maintenance status] → Mitigation:** library is already in use and isolated behind the hook + pure parser; no new dependency, and the parser is decoder-agnostic if the engine is ever swapped.
- **[EAN-13 regression] → Mitigation:** keep all existing EAN-13 hook tests; only extend formats and route EAN-13 through the same normalizer with identical payload output.
- **[Coverage gate] → Mitigation:** add parser unit tests and hook tests for both formats, keeping coverage at or above current levels.

## Migration Plan

1. Add `src/lib/parse-gs1.ts` (`parseGs1`, `isGs1`, `deriveCnFromGs1`) and `src/lib/parse-gs1.test.ts` with the verified issue #37 fixtures (template/lot/serial, AI `712`, indicator 1, non-GS1, GS variations, reordered AIs).
2. Update `src/hooks/use-barcode-scanner.ts`: add `DATA_MATRIX` to `formatsToSupport`, set `useBarCodeDetectorIfSupported: false`, replace the inline EAN-13 gate with the normalizer (`{ cn, ean13 }`), confirm on canonical CN, emit canonical EAN-13, ignore `null` silently.
3. Update `src/hooks/use-barcode-scanner.test.ts`: mock `DATA_MATRIX`, assert both formats are configured, add DataMatrix confirmation/GS-variation/non-GS1/invalid-indicator/AI-712 cases, keep all EAN-13 cases.
4. Update the `barcode-scanner` capability via the specs-phase delta (formats, GS1 parsing/derivation, normalization before confirmation, non-GS1 dropping) — handled in the next phase, not this artifact.
5. Run `npm test`, `npm run test:coverage`, `npm run lint`, typecheck/build gates; confirm coverage does not decrease.
6. Manual verification: scan a real medicine box DataMatrix on iOS and Android.
7. Rollback: revert the change commit(s); no data migration, dependency, or server changes. Behavior is self-contained to the parser + hook.

## Open Questions

- None blocking implementation. Native `BarcodeDetector` GS1 output formatting remains unverified and is bypassed via `useBarCodeDetectorIfSupported: false`; a future change can enable it after device measurement.
- Real-device DataMatrix camera reliability (iOS + Android real box) is verified manually during apply as a device-test checklist item.
- Surfacing expiry (`17`), batch (`10`), or serial (`21`) — out of scope; separate issue if desired.
