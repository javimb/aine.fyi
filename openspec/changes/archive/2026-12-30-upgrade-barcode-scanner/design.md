## Context

The app's search box has a camera-based barcode scanner for EAN-13 medication codes. Today it is built on `@ericblade/quagga2` (a quaggaJS fork):

- `src/hooks/use-barcode-scanner.ts` manages the full camera lifecycle manually — `navigator.mediaDevices.getUserMedia`, dynamic `import("@ericblade/quagga2")`, `Quagga.init({ readers: ["ean_reader"], locate: true, frequency: 10 })`, `Quagga.start()`, and `Quagga.onDetected(...)`.
- Detections pass through a 3-gate validation pipeline: `/^\d{13}$/` regex → `validateBarcodeEAN13` (EAN-13 checksum, `src/lib/validate-barcode.ts`) → multi-read confirmation (`confirmCountRef`, default threshold 3).
- A validated code is handed to `onDetected`, which flows through `detectQueryType` → `extractCnFromEan13` (`src/lib/query-detection.ts`, slices the 6-digit Código Nacional from positions 7–12) → `/api/cima?cn=…`.
- `src/components/scanner-overlay.tsx` renders the overlay UI (viewfinder, status, permission-denied state, green flash on success, `aria-live` announcement); `src/components/barcode-scanner-button.tsx` gates visibility on `navigator.mediaDevices?.getUserMedia`.

The goal of this change is to replace the decode engine with `html5-qrcode` (a ZXing-based library), keeping behavior identical for EAN-13. This is a precursor to a future DataMatrix change (tracked in GitHub issue #37), but this change deliberately ships EAN-13 only.

## Goals / Non-Goals

**Goals:**

- Replace `@ericblade/quagga2` with `html5-qrcode` as the only barcode engine.
- Preserve all user-visible EAN-13 scanning behavior: button visibility gating, overlay open/close, camera permission handling (denied → retry/dismiss), detection validation (regex → checksum → multi-read), auto-close with green flash, screen-reader announcement, Escape/close and focus trap, rear-camera preference on mobile, and camera cleanup on close/unmount.
- Drop the `@ericblade/quagga2` dependency; add `html5-qrcode`.
- Keep the existing CIMA search pipeline (`detectQueryType` → `extractCnFromEan13` → `/api/cima?cn=…`) unchanged.

**Non-Goals:**

- DataMatrix (or any format other than EAN-13) scanning — deferred to GitHub issue #37.
- Any change to the search pipeline, result rendering, or CIMA proxy.
- A UI redesign of the overlay; the existing look and a11y behavior stay.
- Manual file/photo scanning, torch/flash controls, or camera device selection UI.

## Decisions

1. **Engine: `html5-qrcode` 2.3.9, low-level `Html5Qrcode` class (not `Html5QrcodeScanner`).** Reason: `Html5Qrcode` is the headless API over our existing custom overlay UI — `Html5QrcodeScanner` renders its own full UI and would conflict with the existing overlay, viewfinder, and i18n strings. Alternatives considered: `Html5QrcodeScanner` (too much built-in UI); native `BarcodeDetector` (inconsistent cross-browser DataMatrix/format support; see brainstorm) — rejected.

2. **Bind `Html5Qrcode` to the overlay's scan container by element id.** Reason: `Html5Qrcode` needs a DOM element id to mount its video element. The overlay's scan container `<div>` (currently only a ref) will get a stable id, and `useBarcodeScanner` will receive that id instead of (or alongside) the ref. The existing `[&>video]` full-bleed CSS sizing on that container continues to apply to the video the library injects.

3. **Lazy-load the library inside `startScanning` (dynamic `import("html5-qrcode")`), same as today.** Reason: `html5-qrcode` adds meaningful weight; it must not load on the initial page for users who never scan. The `isSupported` flag used to gate button visibility stays a lightweight synchronous `navigator.mediaDevices?.getUserMedia` check (`useSyncExternalStore`), avoiding pulling the library at module load.

4. **Configure `formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13]`.** Reason: targeting only EAN-13 narrows the decoder and avoids false reads from other formats. When the DataMatrix change lands, `[EAN_13, DATA_MATRIX]` becomes a one-line addition.

5. **Replace manual camera wiring with `Html5Qrcode.start()`.** `start(cameraConfig, { fps: 10, formatsToSupport, aspectRatio }, onSuccess, onError)` handles `getUserMedia`, frame scheduling, and decode internally. On mobile, `cameraConfig = { facingMode: "environment" }`; on desktop, pass the default/unconstrained camera config — mirroring the current rear-vs-default behavior. A rejected `start()` (e.g., permission denied) maps to the existing `permission_denied` error state.

6. **Keep the 3-gate validation pipeline unchanged, driven by `onSuccess`.** `onSuccess(decodedText)` fires per successful decode; feed it through the same `/^\d{13}$/` → `validateBarcodeEAN13` → multi-read confirmation logic (`confirmCountRef` / `confirmCodeRef`, default threshold 3) before calling `onDetected` and stopping. Rationale: the accuracy guarantees are independent of the engine; reusing them means no behavior regression and cheap test backfill.

7. **Cleanup via `Html5Qrcode.stop()` then `clear()`.** `stop()` releases the camera stream; `clear()` removes the injected DOM. Called on `stopScanning()` and on unmount, replacing the current `Quagga.stop()` + manual `querySelectorAll("video, canvas").remove()` + `releaseTracks()`.

8. **Remove `@ericblade/quagga2` from `package.json`; add `html5-qrcode@^2.3.9`.** Single engine going forward.

## Risks / Trade-offs

- **[Bundle size increase] → Mitigation:** `html5-qrcode` is larger than quagga2. Kept behind a dynamic import (Decision 3) so it never loads unless a scan is started. Trade-off accepted to gain a maintained, multi-format engine.
- **[Decode cadence differs from quagga2] → Mitigation:** html5-qrcode's ZXing decoder returns per-frame successful decodes; the multi-read confirmation (threshold 3) still provides the false-positive filter. Behavior parity is covered by the existing hook test suite, rewritten against a mocked `html5-qrcode` module.
- **[DOM/lifecycle mismatch] → Mitigation:** html5-qrcode mounts its own `<video>`; ensure `stop()`+`clear()` runs on close/unmount and that the overlay's id-based container keeps its full-bleed CSS. Tests assert the video element is cleaned up.
- **[Camera-permission failure timing] → Mitigation:** `start()` rejects asynchronously; map rejection to `permission_denied` and surface the existing retry/dismiss UI. A dedicated test covers the denied case.
- **[Library API/testability] → Mitigation:** mock the `html5-qrcode` module in unit tests (mirroring the existing quagga2 mocking approach), asserting `start`, `stop`, and `clear` calls and the `onSuccess` handler wiring.
- **[Coverage gate] → Mitigation:** the `use-barcode-scanner` and component tests are ported to the new mock, keeping coverage at or above current levels (this repo requires coverage not to decrease).

## Migration Plan

1. Add `html5-qrcode` dependency; remove `@ericblade/quagga2`.
2. Rewrite `src/hooks/use-barcode-scanner.ts` to use `Html5Qrcode` (id-based binding, `start`/`stop`/`clear`, `onSuccess` → existing validation pipeline). Keep the public hook API (`isSupported`, `isScanning`, `lastDetected`, `error`, `startScanning`, `stopScanning`) and the options contract (`onDetected`, `confirmationThreshold`) stable.
3. Give the overlay scan container a stable id; update `scanner-overlay.tsx` and `search-bar.tsx` to pass the id.
4. Port/rewrite `src/hooks/use-barcode-scanner.test.ts` and `src/components/search-bar.test.tsx` barcode-scanner cases against a mocked `html5-qrcode`.
5. Re-run unit tests, lint, typecheck, and the Playwright smoke suite; confirm coverage does not decrease.
6. No data migration or server changes. Rollback is a git revert of the hook + dependency changes (behavior is self-contained to the scanner).

## Open Questions

- None blocking. DataMatrix-related open questions (sample codes, GTIN indicator-digit handling, extra AIs, device reliability) are tracked in GitHub issue #37.
