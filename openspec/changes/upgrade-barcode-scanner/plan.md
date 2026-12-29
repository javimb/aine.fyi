# Upgrade Barcode Scanner Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **No new test marker:** a task that changes no behavior (config or version values, generated code, docs) has no RED step. Mark its step `No new test: <why>` and name the existing command that verifies it. The exemption is granted at plan review, not by the implementer.

**Goal:** Replace the `@ericblade/quagga2` barcode engine with `html5-qrcode`, scoped to EAN-13, while preserving existing scanning behavior and UX.

**Architecture:** The `useBarcodeScanner` hook binds a headless `Html5Qrcode` instance to the scanner overlay's scan container by element id, configured with `formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13]`. Detections flow through the unchanged 3-gate validation pipeline (`/^\d{13}$/` regex → `validateBarcodeEAN13` checksum → multi-read confirmation) into the existing CIMA search pipeline. The library is lazy-loaded via dynamic import and torn down with `stop()` + `clear()`.

**Tech Stack:** React 19, TypeScript, `html5-qrcode` 2.3.9, Vitest + Testing Library, Next.js 16.

**Spec:** `openspec/changes/upgrade-barcode-scanner/specs/barcode-scanner/spec.md`
**Design:** `openspec/changes/upgrade-barcode-scanner/design.md`
**Proposal:** `openspec/changes/upgrade-barcode-scanner/proposal.md`

**Branch:** `upgrade-barcode-scanner` (already checked out in this worktree).

## Global Constraints

- Conventional Commits (`feat:`, `chore:`, `refactor:`).
- Work stays on branch `upgrade-barcode-scanner`.
- Pre-commit gates (lint-staged: `eslint --fix` + `prettier --write`; husky) must pass.
- Coverage must not decrease: `npm run test:coverage`.
- Every implementation task has a preceding failing-test step (TDD), except steps explicitly marked `No new test`.

## Review Focus

- **Engine format config:** `start()` must receive `formatsToSupport: [EAN_13]`; a pinned test (Task 2) guards against other formats leaking in and causing false reads.
- **Camera config mobile vs desktop:** mobile must request the rear camera (`{ facingMode: "environment" }`), desktop unconstrained; a pinned test (Task 2) prevents silently defaulting to the front camera.
- **Permission-denied maps to `permission_denied`:** `Html5Qrcode.start()` rejects on a denied camera; the hook must translate that rejection to the `permission_denied` error state, not rethrow (Task 2).
- **Teardown leaves no dangling camera/DOM:** `stopScanning` and unmount must each call `stop()` then `clear()`, so the camera releases and the injected `<video>` is removed (Task 2).
- **Overlay container keeps its id:** after dropping `containerRef`, the scan container div must carry `SCANNER_CONTAINER_ID`, or html5-qrcode mounts its `<video>` in the wrong element and scanning breaks (Task 3).

---

## Task 1: Add `html5-qrcode` dependency

**Files:**

- Modify: `package.json` (add `html5-qrcode` to `dependencies`)

- [ ] **Step 1: Add the dependency.** Add `"html5-qrcode": "^2.3.9"` to the `dependencies` map in `package.json` (keep `@ericblade/quagga2` for now — the hook still uses it until Task 2).

`No new test: adding an unused dependency changes no behavior.`

- [ ] **Step 2: Install and update the lockfile.**

Run: `npm install`
Expected: exit 0; `package-lock.json` now includes `html5-qrcode`.

- [ ] **Step 3: Confirm the app still builds with the old engine intact.**

Run: `npm run build`
Expected: exit 0.

- [ ] **Commit:** `chore(deps): add html5-qrcode`

---

## Task 2: Rewrite `useBarcodeScanner` on `html5-qrcode`

**Files:**

- Modify: `src/hooks/use-barcode-scanner.test.ts` (port mock + tests)
- Modify: `src/hooks/use-barcode-scanner.ts` (rewrite)

**Interfaces:**

- Produces: `export const SCANNER_CONTAINER_ID = "barcode-scanner-container";`
- Produces: `export function useBarcodeScanner(containerId: string, options?: UseBarcodeScannerOptions): UseBarcodeScannerReturn`
- `UseBarcodeScannerOptions` (`{ onDetected?, confirmationThreshold? }`) and `UseBarcodeScannerReturn` (`{ isSupported, isScanning, lastDetected, error, startScanning, stopScanning }`) keep their existing shapes unchanged.

- [ ] **Step 1: Port the test module to mock `html5-qrcode`.**

Replace the `@ericblade/quagga2` mock with an `html5-qrcode` mock. The decoder no longer exposes `onDetected`; the hook passes an `onSuccess(decodedText)` callback to `start()` as its 3rd argument. Use this shared harness:

```ts
const mockScanner = {
  start: vi.fn().mockResolvedValue(undefined),
  stop: vi.fn().mockResolvedValue(undefined),
  clear: vi.fn(),
};
const Html5Qrcode = vi.fn(() => mockScanner);
const Html5QrcodeSupportedFormats = { EAN_13: 1 };

vi.doMock("html5-qrcode", () => ({ Html5Qrcode, Html5QrcodeSupportedFormats }));

function invokeDetection(code: string, callIndex = 0) {
  const onSuccess = mockScanner.start.mock.calls[callIndex][2] as (
    t: string,
  ) => void;
  act(() => onSuccess(code));
}
```

In `beforeEach`, stub `navigator.mediaDevices = { getUserMedia: vi.fn() }` so `isSupported` is `true` (the hook still gates `startScanning` on it, but no longer calls `getUserMedia` itself). Keep `mockNoGetUserMedia` for the `isSupported=false` test. Drop the old `mockGetUserMedia`/`trackStopSpy` stream machinery.

Update hook call sites to pass a container id: `renderHook(() => useBarcodeScanner("test-container", options?))`.

Port every existing `it(...)` case 1:1, translating `onDetectedCb({ codeResult: { code } })` → `invokeDetection(code)`:

- "stops QuaggaJS and releases camera tracks" → assert `mockScanner.stop` and `mockScanner.clear` called.
- "stops camera tracks on unmount" → assert `mockScanner.stop` / `mockScanner.clear` called on `unmount()`.
- "sets error state when camera permission is denied" → set `mockScanner.start.mockRejectedValueOnce(new Error("NotAllowedError"))`.
- "resets confirmation state on new scan session" → grab `mockScanner.start.mock.calls[last][2]` as the new `onSuccess`.

Add two new cases (spec: "Barcode detection and validation", "Rear camera preference on mobile"):

```ts
it("starts html5-qrcode with EAN_13 format", async () => {
  // after startScanning():
  expect(mockScanner.start).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ formatsToSupport: [1] }), // EAN_13
    expect.any(Function),
    expect.any(Function),
  );
});

it("uses rear camera on mobile and default on desktop", async () => {
  // mobile: stub navigator.userAgent to an iPhone UA, startScanning()
  expect(mockScanner.start.mock.calls[0][0]).toEqual({
    facingMode: "environment",
  });
  // desktop: stub a desktop UA, new session, startScanning()
  expect(mockScanner.start.mock.lastCall[0]).toBeUndefined();
});
```

- [ ] **Step 2: Run the test file to confirm RED.**

Run: `npx vitest run src/hooks/use-barcode-scanner.test.ts`
Expected: FAIL — the hook still imports `@ericblade/quagga2` and calls `useBarcodeScanner()` without the now-required `containerId`.

- [ ] **Step 3: Rewrite `useBarcodeScanner` in `src/hooks/use-barcode-scanner.ts`.**

Keep the `useSyncExternalStore` `isSupported` block, the refs, and the 3-gate validation exactly as today. Replace the quagga wiring with the html5-qrcode wiring below (the only algorithm the tests do not determine):

```ts
export const SCANNER_CONTAINER_ID = "barcode-scanner-container";

interface ScannerHandle {
  stop: () => Promise<void>;
  clear: () => void;
}

// inside the hook:
const scannerRef = useRef<ScannerHandle | null>(null);

const stopScanning = useCallback(async () => {
  setIsScanning(false);
  const scanner = scannerRef.current;
  scannerRef.current = null;
  if (!scanner) return;
  try {
    await scanner.stop();
  } catch {
    /* ignore teardown errors */
  }
  try {
    scanner.clear();
  } catch {
    /* ignore teardown errors */
  }
}, []);

const startScanning = useCallback(async () => {
  if (!isSupported) return;
  setError(null);
  setLastDetected(null);
  confirmCountRef.current = 0;
  confirmCodeRef.current = null;

  const { Html5Qrcode, Html5QrcodeSupportedFormats } =
    await import("html5-qrcode");
  const scanner = new Html5Qrcode(containerId);
  scannerRef.current = scanner;

  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry/i.test(
    navigator.userAgent,
  );
  const cameraConfig = isMobile ? { facingMode: "environment" } : undefined;

  try {
    await scanner.start(
      cameraConfig,
      { fps: 10, formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13] },
      (decodedText: string) => {
        const code = decodedText;
        if (!/^\d{13}$/.test(code)) return;
        if (!validateBarcodeEAN13(code)) return;
        if (confirmCodeRef.current === code) confirmCountRef.current += 1;
        else {
          confirmCodeRef.current = code;
          confirmCountRef.current = 1;
        }
        if (confirmCountRef.current < confirmationThresholdRef.current) return;
        setLastDetected(code);
        onDetectedRef.current?.(code);
        void stopScanning();
      },
      () => {
        /* per-frame decode miss; ignore */
      },
    );
    setIsScanning(true);
  } catch {
    setError("permission_denied");
    void stopScanning();
  }
}, [isSupported, containerId, stopScanning]);

useEffect(
  () => () => {
    void stopScanning();
  },
  [stopScanning],
);
```

Remove the now-unused `streamRef`, `releaseTracks`, `quaggaRef`, and the manual `getUserMedia` call. Keep `UseBarcodeScannerOptions` / `UseBarcodeScannerReturn` unchanged.

- [ ] **Step 4: Run the test file to confirm GREEN.**

Run: `npx vitest run src/hooks/use-barcode-scanner.test.ts`
Expected: PASS, all cases green.

- [ ] **Step 5: Lint and typecheck.**

Run: `npm run lint` and `npx tsc --noEmit`
Expected: exit 0.

- [ ] **Commit:** `feat(scanner): replace quagga2 with html5-qrcode`

---

## Task 3: Wire the container id through the overlay and remove quagga2

**Files:**

- Modify: `src/components/scanner-overlay.tsx` (drop `containerRef` prop → `id={SCANNER_CONTAINER_ID}`)
- Modify: `src/components/scanner-overlay.test.tsx` (drop `containerRef`/`createRef`)
- Modify: `src/components/search-bar.tsx` (pass `SCANNER_CONTAINER_ID`, remove `scannerContainerRef`)
- Modify: `src/components/search-bar.test.tsx` (pin the id argument)
- Modify: `package.json` (remove `@ericblade/quagga2`)

**Interfaces:**

- Consumes: `SCANNER_CONTAINER_ID`, `useBarcodeScanner(containerId, options)` from Task 2.

- [ ] **Step 1: Add the failing wiring test.**

In `src/components/search-bar.test.tsx`, in the "opens ScannerOverlay when scan button is tapped" case, capture the hook's first argument and assert the id:

```ts
let capturedArg: unknown;
vi.doMock("@/hooks/use-barcode-scanner", () => ({
  useBarcodeScanner: (arg: unknown) => {
    capturedArg = arg;
    return {
      isSupported: true,
      isScanning: false,
      lastDetected: null,
      error: null,
      startScanning: vi.fn(),
      stopScanning: vi.fn(),
    };
  },
}));
// after render:
expect(capturedArg).toBe("barcode-scanner-container");
```

- [ ] **Step 2: Run to confirm RED.**

Run: `npx vitest run src/components/search-bar.test.tsx`
Expected: FAIL — `capturedArg` is a ref object, not the id string.

- [ ] **Step 3: Update `scanner-overlay.tsx`, `scanner-overlay.test.tsx`, `search-bar.tsx`, and `package.json`.**

In `scanner-overlay.tsx`: remove `containerRef` from `ScannerOverlayProps` and its destructuring; change the scan container div from `ref={containerRef}` to `id={SCANNER_CONTAINER_ID}` (import `SCANNER_CONTAINER_ID` from `@/hooks/use-barcode-scanner`). The left-over `[&>canvas]` Tailwind selectors are now dead (html5-qrcode injects only a `<video>`); removing them is optional.

In `scanner-overlay.test.tsx`: remove the `createRef` import and the `containerRef` field in `defaultProps`.

In `search-bar.tsx`: remove `scannerContainerRef` and its `useRef`; call `useBarcodeScanner(SCANNER_CONTAINER_ID, { onDetected: handleBarcodeDetected })`; remove the `containerRef={scannerContainerRef}` prop from `<ScannerOverlay>`.

In `package.json`: remove `"@ericblade/quagga2"` from `dependencies`.

`No new test for the package.json removal: deleting the now-unused dependency changes no behavior; verified by the full test/build below.`

- [ ] **Step 4: Run component tests GREEN and install.**

Run: `npx vitest run src/components/search-bar.test.tsx src/components/scanner-overlay.test.tsx` then `npm install`
Expected: component tests PASS; `package-lock.json` drops `@ericblade/quagga2`.

- [ ] **Step 5: Full verification.**

Run: `npm run test:coverage` and `npm run build` and `npm run lint`
Expected: all exit 0; coverage does not decrease from baseline.

- [ ] **Commit:** `refactor(scanner): bind overlay container by id and drop quagga2`

---

## Task 4: Push and Create PR

- [ ] **Step 1: Push branch to remote.**

Run: `git push -u origin upgrade-barcode-scanner`
Expected: exit 0.

- [ ] **Step 2: Create pull request via gh CLI.**

Run: `gh pr create --base main --head upgrade-barcode-scanner --title "feat(scanner): migrate barcode engine to html5-qrcode" --body "Replace @ericblade/quagga2 with html5-qrcode for EAN-13 scanning. DataMatrix support deferred to issue #37."`
Expected: prints the PR URL and exit 0.
