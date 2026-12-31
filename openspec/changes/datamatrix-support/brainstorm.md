## Context Sources

- GitHub issue #37 — "Add DataMatrix (GS1) barcode scanning support" (body + triage comment with verified ZXing decode outputs and implementation checklist)
- Prior change `openspec/changes/archive/2026-12-30-upgrade-barcode-scanner/` (`brainstorm.md`, `design.md`, `proposal.md`) — deferred DataMatrix support to issue #37 and migrated the engine to `html5-qrcode@2.3.9`
- Current spec: `openspec/specs/barcode-scanner/spec.md`
- Code: `src/hooks/use-barcode-scanner.ts`, `src/lib/query-detection.ts` (`detectQueryType`, `extractCnFromEan13`), `src/lib/validate-barcode.ts` (`validateBarcodeEAN13`), `src/components/scanner-overlay.tsx`, `src/components/search-bar.tsx`
- Docs: `docs/cima-api.md` (CIMA `cn` lookup; 204 for unknown CN)
- Dependency: `package.json` — `html5-qrcode@^2.3.9` (already on `main`; `Html5QrcodeSupportedFormats.DATA_MATRIX` available)

## Design Summary

Add GS1 DataMatrix scanning so users can scan the 2D DataMatrix on European medicine packs, in addition to the existing EAN-13 linear barcode flow. `useBarcodeScanner` enables `Html5QrcodeSupportedFormats.DATA_MATRIX` alongside `EAN_13` and passes every decoded string through a new decoder-agnostic normalizer backed by a pure GS1 parser (`src/lib/parse-gs1.ts`).

GS1 DataMatrix payloads decoded by the ZXing bundle shipped in `html5-qrcode@2.3.9` start with a GS separator (`\u001d`), use GS before variable-length AIs, and do **not** guarantee AI order (verified in issue #37: `<GS>01084700067272321727123110LOT123<GS>21SN999`, `<GS>010847000672723221SN999<GS>7126727232`). The parser therefore parses the AI stream (not fixed positions), derives a 6-digit CIMA CN by preferring AI `712` (Spain NHRN, 7 digits) and falling back to AI `01` (GTIN-14, only when prefixed `0847000` and passing the EAN-13 checksum), and rejects everything else. Detections are normalized to a canonical 6-digit CN for multi-read confirmation and to a canonical EAN-13 for `lastDetected`/`onDetected`, so the existing search pipeline (`detectQueryType` → `extractCnFromEan13` → `/api/cima?cn=…`) and all EAN-13 behavior stay unchanged. Non-GS1 DataMatrix payloads (e.g. `HOLA MUNDO`) are dropped silently inside the hook and never reach the search bar.

## Alternatives Considered

### Option A: Pure GS1 parser + centralized normalizer inside the existing html5-qrcode hook (chosen)

- **Approach**: Add `Html5QrcodeSupportedFormats.DATA_MATRIX` to `formatsToSupport`; add a pure `src/lib/parse-gs1.ts` (`parseGs1`, `isGs1`, `deriveCnFromGs1`) that normalizes GS separators and walks GS1 AIs in any order; normalize both EAN-13 and DataMatrix detections to `{ cn, ean13 }` before multi-read confirmation; emit the canonical EAN-13 to `onDetected`; ignore non-GS1/invalid payloads silently. Force the ZXing decoder path (`useBarCodeDetectorIfSupported: false`) for deterministic payload shape across browsers.
- **Pros**: Single engine and single detection pipeline; reuses `validateBarcodeEAN13` and `extractCnFromEan13`; confirmation compares a stable canonical value instead of raw text (GS variation across frames/decoders no longer blocks confirmation); parser is pure, decoder-agnostic, and easy to unit-test with the verified issue #37 payloads; no EAN-13 regression; no new dependency.
- **Cons**: Requires maintaining a small GS1 AI grammar table (fixed vs. variable-length AIs); forcing ZXing forgoes native `BarcodeDetector` acceleration until its GS1 output is verified.
- **Why chosen**: Smallest, testable, reversible change that satisfies all issue #37 acceptance concerns (AI order, AI `712`, prefix validation, normalization before confirmation, non-GS1 dropping) while keeping the existing search contract byte-identical.

### Option B: Positional slice parsing of GS1 strings reusing the EAN-13 gate

- **Approach**: Strip the leading GS and take fixed positions (e.g. digits 3–16 as GTIN, or regex-match the first `01` sequence) to derive an EAN-13, then feed it into the existing `/^\d{13}$/` → checksum → confirmation pipeline unchanged.
- **Pros**: Very small diff; no new parser module; confirmation keyed on the derived EAN-13 automatically handles GS variation.
- **Cons**: Breaks on variable-length AIs and non-guaranteed AI order (`<GS>010847000672723221SN999<GS>7126727232` puts `21`/`712` between/around fields); ignores AI `712` (Spain CN as NHRN), which AEMPS requires when the product code is a plain GTIN; cannot validate the `847000` prefix without explicit parsing; raw non-GS1 DataMatrix can leak toward the search bar.
- **Why not chosen**: Fails the verified real-world payloads from issue #37 and misses the mandatory AI `712` path.

### Option C: Separate native `BarcodeDetector` path or a second DataMatrix engine

- **Approach**: Use the browser's native `BarcodeDetector` (`data_matrix`) for DataMatrix where available, falling back to a separate ZXing engine or `html5-qrcode` for EAN-13.
- **Pros**: Potential native performance on supported browsers; no extra configuration of the existing engine.
- **Cons**: Inconsistent cross-browser DataMatrix support (notably Safari); two decode paths with unverified GS1 formatting differences; html5-qrcode already bundles ZXing DataMatrix support, so this reintroduces the two-engine complexity the previous change deliberately removed.
- **Why not chosen**: Adds a fallback matrix and unverifiable output shapes for no capability gain; `html5-qrcode` already reads both formats.

## Agreed Approach

Option A. Keep the single lazy-loaded `html5-qrcode` engine, enable `DATA_MATRIX` alongside `EAN_13`, and route every detection through a pure GS1 parser + normalizer before the existing multi-read confirmation. The normalizer derives the 6-digit CN with AI `712` preferred and AI `01` (only for `0847000…` valid GTINs) as fallback, validates checksums, drops non-GS1/invalid DataMatrix payloads silently, and emits the canonical EAN-13 so the search bar and CIMA pipeline require no changes.

## Key Decisions

- **Formats**: `formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13, Html5QrcodeSupportedFormats.DATA_MATRIX]`, still dynamically imported inside `startScanning`.
- **Decoder path**: force ZXing with `useBarCodeDetectorIfSupported: false` so every browser produces the same GS1 payload shape; the native `BarcodeDetector` path stays off until its DataMatrix output format is verified on device.
- **GS1 parsing**: pure `src/lib/parse-gs1.ts` (`parseGs1`, `isGs1`, `deriveCnFromGs1`) normalizes leading/embedded GS (`\u001d`) separators, walks AIs independent of order, handles fixed-length AIs (`01` = 14 digits, `17` = 6 digits, `712` = 7 digits for Spain NHRN) and variable-length AIs (`10`, `21`, terminated by GS or end of payload).
- **CN derivation**: prefer AI `712` (7 digits) — validate by reconstructing EAN-13 `847000` + NHRN with `validateBarcodeEAN13`, then slice to 6 digits; fall back to AI `01` (14 digits) only when it starts with `0847000`, drop the leading indicator `0`, and pass `validateBarcodeEAN13`, then use `extractCnFromEan13`. Non-zero indicator GTINs (e.g. `18470006727239`) stay rejected unless a valid AI `712` provides the CN.
- **Confirmation and payload**: multi-read confirmation (default 3) runs on the normalized 6-digit CN; `lastDetected` and `onDetected` receive a canonical 13-digit EAN-13 (the original EAN-13 for linear scans; the derived EAN-13 for DataMatrix, i.e. `0847000…` without the leading `0` or `847000` + AI `712` NHRN). Search flow stays `detectQueryType` → `extractCnFromEan13` → `/api/cima?cn=…`, byte-identical to today.
- **Non-GS1 DataMatrix**: dropped silently in the hook — no `lastDetected`, no `onDetected`, no name search (raw `HOLA MUNDO` must never reach the search bar).
- **Scope**: no dependency, UI, i18n, CIMA proxy, or search-pipeline changes; expiry (`17`), batch (`10`), and serial (`21`) AIs are not surfaced.

## Open Questions

- Native `BarcodeDetector` output for GS1 DataMatrix (`rawValue` with or without GS separators) is unverified; deferred behind `useBarCodeDetectorIfSupported: false` and tracked for a future change if native acceleration is wanted.
- Camera reliability for DataMatrix on real devices (iOS + Android real medicine pack) requires manual verification; tracked as a device-test checklist item, not blocking automated implementation.
- Whether to surface expiry (`17`) / batch (`10`) later (e.g. expiry warnings) — out of scope; open a separate issue if wanted.
