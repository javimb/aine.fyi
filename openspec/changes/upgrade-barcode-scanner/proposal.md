## Why

The camera scanner is built on `@ericblade/quagga2`, a quaggaJS fork that cannot read DataMatrix — the 2D barcode on modern EU medicine packs. Rather than add a second engine later, we are swapping to `html5-qrcode`, a maintained ZXing-based library that decodes EAN-13 today and DataMatrix in a future change (tracked in GitHub issue #37). This change keeps EAN-13 behavior identical for users while retiring the aging engine.

## What Changes

**Barcode decode engine**

- From: `@ericblade/quagga2` decoding EAN-13 via `readers: ["ean_reader"]`.
- To: `html5-qrcode` decoding EAN-13 via `formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13]`.
- Reason: a single maintained engine that also supports DataMatrix later.
- Impact: non-breaking for users; internal implementation change.

**Camera lifecycle wiring**

- From: manual `getUserMedia` + `Quagga.init`/`start`/`onDetected`, with manual video/canvas removal and track release.
- To: `Html5Qrcode.start()` / `stop()` / `clear()`, bound to the overlay's scan container by element id.
- Reason: the library handles camera setup, permission, frame scheduling, and DOM cleanup.
- Impact: non-breaking; simplifies the hook.

**Scanner spec wording**

- From: requirements that name QuaggaJS (e.g., "initialize QuaggaJS with `{ decoder: { readers: ["ean_reader"] }, locate: true, frequency: 10 }`", "live camera feed from QuaggaJS", "QuaggaJS SHALL be stopped").
- To: the same requirements restated against `html5-qrcode` (e.g., `formatsToSupport: [EAN_13]`, "live camera feed from html5-qrcode", "html5-qrcode SHALL be stopped and cleared"), with the EAN-13 validation, multi-read confirmation, permission handling, and UX/a11y behavior preserved.
- Reason: the spec currently encodes the engine by name; the engine is changing.
- Impact: spec-only; no user behavior changes.

**Dependencies**

- From: `@ericblade/quagga2` `^1.12.1`.
- To: `html5-qrcode` `^2.3.9` (lazy-loaded via dynamic import).

## Capabilities

### New Capabilities

None — this change keeps the existing EAN-13 scanning capability and does not introduce a new one.

### Modified Capabilities

- `barcode-scanner`: the engine referenced by name in the requirements changes from QuaggaJS to `html5-qrcode` (its initialization config and cleanup wording). EAN-13 validation, multi-read confirmation, camera permission handling, overlay UX, accessibility, and CIMA search propagation requirements are unchanged.

## Impact

- **Dependencies:** remove `@ericblade/quagga2`; add `html5-qrcode@^2.3.9` (dynamic import).
- **Code:** rewrite `src/hooks/use-barcode-scanner.ts`; add a stable id to the overlay scan container in `src/components/scanner-overlay.tsx`; update `src/components/search-bar.tsx` to pass the container id.
- **Tests:** port `src/hooks/use-barcode-scanner.test.ts` and the barcode-scanner cases in `src/components/search-bar.test.tsx` to a mocked `html5-qrcode`.
- **No changes:** CIMA proxy/API, search pipeline, i18n, result rendering, and server code.
