# GS1 DataMatrix Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **No new test marker:** a task that changes no behavior (config or version values, generated code, docs) has no RED step. Mark its step `No new test: <why>` and name the existing command that verifies it. The exemption is granted at plan review, not by the implementer.

**Goal:** Add GS1 DataMatrix scanning to the existing html5-qrcode camera scanner, deriving the 6-digit CIMA CN and emitting the canonical 13-digit EAN-13 while keeping the EAN-13 flow unchanged.

**Architecture:** Enable `DATA_MATRIX` alongside `EAN_13` in `useBarcodeScanner` and force the ZXing decoder path (`useBarCodeDetectorIfSupported: false`). A pure module `src/lib/parse-gs1.ts` parses GS1 AI streams (GS separators, any AI order) and derives `{ cn, ean13 }` preferring AI `712`, falling back to validated `0847000…` AI `01`. The hook normalizes every detection (EAN-13 or GS1 DataMatrix) to that canonical pair, confirms on the 6-digit CN, and emits the canonical EAN-13 to the unchanged search pipeline.

**Tech Stack:** React 19, TypeScript, `html5-qrcode` 2.3.9, Vitest + Testing Library, Next.js 16.

**Spec:** `openspec/changes/datamatrix-support/specs/barcode-scanner/spec.md`
**Design:** `openspec/changes/datamatrix-support/design.md`
**Proposal:** `openspec/changes/datamatrix-support/proposal.md`

**Branch:** `t3/datamatrix-support` (already checked out in this worktree).

## Global Constraints

- Conventional Commits (`feat:`, `refactor:`, `test:`).
- Work stays on branch `t3/datamatrix-support`.
- Pre-commit gates (lint-staged: `eslint --fix` + `prettier --write`; husky) must pass.
- Coverage must not decrease: `npm run test:coverage` (thresholds: lines 80, branches 80).
- Every implementation task has a preceding failing-test step (TDD). Parser is pure and decoder-agnostic: no React or barcode-library imports in `src/lib/parse-gs1.ts`.
- No new dependencies: `html5-qrcode@^2.3.9` already bundles DataMatrix.
- SearchBar, scanner overlay, i18n messages, CIMA proxy, and `query-detection.ts` stay unchanged.

## Review Focus

- **GS1 AI stream order and variable-length fields:** payloads start with GS (`\u001d`), use GS before variable-length AIs (`10`, `21`), and AI order is not guaranteed — `parseGs1` must parse them in any order and from fixed-length `01`/`17`/`712` boundaries (Task 1 tests).
- **CN derivation precedence and prefix validation:** AI `712` must win over AI `01`; non-zero indicator GTINs and foreign (non-`0847000`) prefixes must be rejected; an invalid AI `712` checksum must not fall through to AI `01` (Task 1 tests).
- **GS formatting variation across frames:** the same product decoded with leading GS present/absent or different AI ordering must confirm together on the canonical CN (Task 2 test).
- **Non-GS1 / malformed DataMatrix leakage:** `HOLA MUNDO` or invalid GS1 must be dropped silently inside the hook and never reach `onDetected`, `lastDetected`, or the search bar (Task 2 tests).
- **Engine format and decoder configuration:** `formatsToSupport` must include both `EAN_13` and `DATA_MATRIX`, and the `Html5Qrcode` constructor must receive `useBarCodeDetectorIfSupported: false` (Task 2 test).

---

## Task 1: Add pure GS1 DataMatrix parser

**Files:**

- Create: `src/lib/parse-gs1.ts`
- Test: `src/lib/parse-gs1.test.ts`

**Interfaces:**

- Consumes: `validateBarcodeEAN13` from `src/lib/validate-barcode.ts`, `extractCnFromEan13` from `src/lib/query-detection.ts`.
- Produces:
  - `export function parseGs1(text: string): Record<string, string> | null` — normalized AI map for supported AIs (`01`, `17`, `10`, `21`, `712`), `null` on invalid/unknown/truncated input.
  - `export function isGs1(text: string): boolean` — `true` when `parseGs1(text)` succeeds.
  - `export function deriveCnFromGs1(text: string): { cn: string; ean13: string } | null`.

- [x] **Step 1: Write the failing parser tests**

Create `src/lib/parse-gs1.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { deriveCnFromGs1, isGs1, parseGs1 } from "./parse-gs1";

const GS = "\u001d";
const PAYLOAD = `${GS}01084700067272321727123110LOT123${GS}21SN999`;
const PAYLOAD_712 = `${GS}010847000672723221SN999${GS}7126727232`;
const PAYLOAD_NO_GS = `01084700067272321727123110LOT123${GS}21SN999`;
const PAYLOAD_REORDERED = `${GS}7126727232${GS}010847000672723221SN999`;

describe("parseGs1", () => {
  it("parses template, lot, and serial payloads terminated by GS", () => {
    expect(parseGs1(PAYLOAD)).toEqual({
      "01": "08470006727232",
      "17": "271231",
      "10": "LOT123",
      "21": "SN999",
    });
  });

  it("parses AIs in any order and without a leading GS", () => {
    expect(parseGs1(PAYLOAD_REORDERED)).toEqual({
      "01": "08470006727232",
      "21": "SN999",
      "712": "6727232",
    });
    expect(parseGs1(PAYLOAD_NO_GS)).toEqual({
      "01": "08470006727232",
      "17": "271231",
      "10": "LOT123",
      "21": "SN999",
    });
  });

  it("returns null for truncated, malformed, or unknown-AI payloads", () => {
    expect(parseGs1(`${GS}01084`)).toBeNull();
    expect(parseGs1("HOLA MUNDO")).toBeNull();
    expect(parseGs1(`${GS}9908470006727232`)).toBeNull();
  });
});

describe("isGs1", () => {
  it("distinguishes GS1 payloads from plain text", () => {
    expect(isGs1(`${GS}0108470006727232`)).toBe(true);
    expect(isGs1("HOLA MUNDO")).toBe(false);
  });
});

describe("deriveCnFromGs1", () => {
  it("derives canonical EAN-13 and CN from AI 01 payload", () => {
    expect(deriveCnFromGs1(PAYLOAD)).toEqual({
      cn: "672723",
      ean13: "8470006727232",
    });
  });

  it("prefers and validates AI 712", () => {
    expect(deriveCnFromGs1(PAYLOAD_712)).toEqual({
      cn: "672723",
      ean13: "8470006727232",
    });
  });

  it("uses AI 712 when AI 01 indicator is non-zero", () => {
    expect(
      deriveCnFromGs1(`${GS}011847000672723921SN999${GS}7126727232`),
    ).toEqual({ cn: "672723", ean13: "8470006727232" });
  });

  it("rejects invalid AI 712 checksum", () => {
    expect(deriveCnFromGs1(`${GS}7126727233`)).toBeNull();
  });

  it("rejects non-zero indicator GTIN without AI 712", () => {
    expect(deriveCnFromGs1(`${GS}01184700067272391727123110LOT1`)).toBeNull();
  });

  it("rejects foreign GTIN prefix", () => {
    expect(deriveCnFromGs1(`${GS}0105901234123457`)).toBeNull();
  });

  it("rejects malformed GS1 payloads without throwing", () => {
    expect(deriveCnFromGs1(`${GS}01084`)).toBeNull();
    expect(deriveCnFromGs1("HOLA MUNDO")).toBeNull();
  });
});
```

- [x] **Step 2: Run the parser tests to confirm RED**

Run: `npx vitest run src/lib/parse-gs1.test.ts`
Expected: FAIL — cannot resolve module `./parse-gs1`.

- [x] **Step 3: Implement `src/lib/parse-gs1.ts`**

Export the three functions from the Interfaces block. Implementation rules the tests leave open:

- Constants: `const GS = "\u001d";`, `const FIXED_LENGTHS: Record<string, number> = { "01": 14, "17": 6, "712": 7 };`, `const VARIABLE_AIS = new Set(["10", "21"]);`.
- `parseGs1(text: string)`: strip leading `GS` characters; walk the string with an index. At each position skip any `GS`. Match AI `"712"` first (3 chars), otherwise match a supported 2-digit AI (`"01"`, `"17"`, `"10"`, `"21"`); unknown AI or too-short input returns `null`. For fixed AIs read the exact length, requiring digits and no embedded `GS`; for variable AIs read until the next `GS` or end, requiring non-empty value. Store in a plain object keyed by AI string and continue until end of string. Return the map (or `null` if no AIs were parsed).
- `isGs1(text: string)`: return `parseGs1(text) !== null`.
- `deriveCnFromGs1(text: string)`: parse first; if `null` return `null`. If `"712"` exists: require `/^\d{7}$/`, build `ean13 = "847000" + nhrn`, require `validateBarcodeEAN13(ean13)`, return `{ cn: nhrn.slice(0, 6), ean13 }` (do not fall through to `"01"` when `"712"` is present but invalid). Otherwise require `"01"` to match `/^\d{14}$/` and start with `"0847000"`; build `ean13 = ai01.slice(1)`; require `validateBarcodeEAN13(ean13)`; take `cn = extractCnFromEan13(ean13)`; return `{ cn, ean13 }` if `cn` is non-null, else `null`.

- [x] **Step 4: Run parser tests to confirm GREEN**

Run: `npx vitest run src/lib/parse-gs1.test.ts`
Expected: PASS, all cases green.

- [x] **Step 5: Lint and typecheck**

Run: `npm run lint` and `npx tsc --noEmit`
Expected: exit 0.

- [x] **Commit:** `feat(scanner): add GS1 DataMatrix parser`

---

## Task 2: Enable DataMatrix and canonical CN confirmation in `useBarcodeScanner`

**Files:**

- Modify: `src/hooks/use-barcode-scanner.test.ts`
- Modify: `src/hooks/use-barcode-scanner.ts`

**Interfaces:**

- Consumes: `deriveCnFromGs1(text: string): { cn: string; ean13: string } | null` from `src/lib/parse-gs1.ts` (Task 1); `validateBarcodeEAN13` from `src/lib/validate-barcode.ts`; `extractCnFromEan13` from `src/lib/query-detection.ts`.
- Produces: unchanged hook public API (`useBarcodeScanner(containerId, options)` returning `{ isSupported, isScanning, lastDetected, error, startScanning, stopScanning }`) and `SCANNER_CONTAINER_ID`; `lastDetected`/`onDetected` emit canonical 13-digit EAN-13 for both formats.

- [x] **Step 1: Update the hook test mock and add failing DataMatrix tests**

In `src/hooks/use-barcode-scanner.test.ts`:

1. Change the mocked enum to `const Html5QrcodeSupportedFormats = { EAN_13: 1, DATA_MATRIX: 2 };`.
2. Replace the `"starts html5-qrcode with EAN_13 format"` test with:

```ts
it("starts html5-qrcode with EAN_13 and DATA_MATRIX formats and forces ZXing", async () => {
  const { result } = await setupScannerMock();

  await act(async () => {
    await result.current.startScanning();
  });

  expect(Html5Qrcode).toHaveBeenCalledWith(
    "test-container",
    expect.objectContaining({
      formatsToSupport: [1, 2], // EAN_13, DATA_MATRIX
      useBarCodeDetectorIfSupported: false,
    }),
  );
});
```

3. Add these DataMatrix tests (using `invokeDetection`; `const GS = "\u001d";`):

```ts
const DM_PAYLOAD = `${GS}01084700067272321727123110LOT123${GS}21SN999`;
const DM_712 = `${GS}010847000672723221SN999${GS}7126727232`;

it("confirms a valid GS1 DataMatrix and emits canonical EAN-13", async () => {
  const onDetected = vi.fn();
  const { result } = await setupScannerMock({ onDetected });

  await act(async () => {
    await result.current.startScanning();
  });

  invokeDetection(DM_PAYLOAD);
  invokeDetection(DM_PAYLOAD);
  invokeDetection(DM_PAYLOAD);

  expect(result.current.lastDetected).toBe("8470006727232");
  expect(onDetected).toHaveBeenCalledWith("8470006727232");
  expect(result.current.isScanning).toBe(false);
});

it("uses AI 712 from a GS1 DataMatrix", async () => {
  const { result } = await setupScannerMock();

  await act(async () => {
    await result.current.startScanning();
  });

  invokeDetection(DM_712);
  invokeDetection(DM_712);
  invokeDetection(DM_712);

  expect(result.current.lastDetected).toBe("8470006727232");
});

it("confirms GS formatting variations of the same product together", async () => {
  const { result } = await setupScannerMock();

  await act(async () => {
    await result.current.startScanning();
  });

  invokeDetection(DM_PAYLOAD);
  invokeDetection(DM_PAYLOAD.replace(GS, ""));
  expect(result.current.lastDetected).toBeNull();

  invokeDetection(DM_712);
  expect(result.current.lastDetected).toBe("8470006727232");
});

it("ignores non-GS1 DataMatrix content silently and keeps scanning", async () => {
  const onDetected = vi.fn();
  const { result } = await setupScannerMock({ onDetected });

  await act(async () => {
    await result.current.startScanning();
  });

  invokeDetection("HOLA MUNDO");

  expect(result.current.lastDetected).toBeNull();
  expect(onDetected).not.toHaveBeenCalled();
  expect(result.current.isScanning).toBe(true);
});

it("ignores invalid GS1 DataMatrix and continues to a valid barcode", async () => {
  const onDetected = vi.fn();
  const { result } = await setupScannerMock({ onDetected });

  await act(async () => {
    await result.current.startScanning();
  });

  invokeDetection(`${GS}01184700067272391727123110LOT1`);
  expect(result.current.lastDetected).toBeNull();
  expect(result.current.isScanning).toBe(true);

  invokeDetection(`${GS}0105901234123457`);
  expect(result.current.lastDetected).toBeNull();
  expect(result.current.isScanning).toBe(true);

  invokeDetection("8470006543214");
  invokeDetection("8470006543214");
  invokeDetection("8470006543214");

  expect(result.current.lastDetected).toBe("8470006543214");
  expect(onDetected).toHaveBeenCalledWith("8470006543214");
});
```

Keep all existing EAN-13 tests unchanged.

- [x] **Step 2: Run the hook tests to confirm RED**

Run: `npx vitest run src/hooks/use-barcode-scanner.test.ts`
Expected: FAIL — constructor call does not include `DATA_MATRIX` or `useBarCodeDetectorIfSupported: false`; DataMatrix payloads are ignored by the existing `/^\d{13}$/` gate.

- [x] **Step 3: Update `src/hooks/use-barcode-scanner.ts`**

Import `deriveCnFromGs1` from `@/lib/parse-gs1` and `extractCnFromEan13` from `@/lib/query-detection`. Add the normalizer:

```ts
interface CanonicalBarcode {
  cn: string;
  ean13: string;
}

function normalizeBarcode(decodedText: string): CanonicalBarcode | null {
  if (/^\d{13}$/.test(decodedText)) {
    if (!validateBarcodeEAN13(decodedText)) return null;
    const cn = extractCnFromEan13(decodedText);
    return cn ? { cn, ean13: decodedText } : null;
  }
  return deriveCnFromGs1(decodedText);
}
```

In `startScanning`, construct `Html5Qrcode` with:

```ts
const scanner = new Html5Qrcode(containerId, {
  formatsToSupport: [
    Html5QrcodeSupportedFormats.EAN_13,
    Html5QrcodeSupportedFormats.DATA_MATRIX,
  ],
  useBarCodeDetectorIfSupported: false,
  verbose: false,
});
```

Replace the `onSuccess` body's validation/confirmation block with canonical CN normalization:

```ts
(decodedText: string) => {
  const normalized = normalizeBarcode(decodedText);
  if (!normalized) return;
  if (confirmCodeRef.current === normalized.cn) confirmCountRef.current += 1;
  else {
    confirmCodeRef.current = normalized.cn;
    confirmCountRef.current = 1;
  }
  if (confirmCountRef.current < confirmationThresholdRef.current) return;
  setLastDetected(normalized.ean13);
  onDetectedRef.current?.(normalized.ean13);
  void stopScanning();
};
```

Keep `confirmCountRef`/`confirmCodeRef` refs and reset-on-`startScanning` behavior; they now track the canonical 6-digit CN.

- [x] **Step 4: Run the hook and component tests to confirm GREEN**

Run: `npx vitest run src/hooks/use-barcode-scanner.test.ts src/components/search-bar.test.tsx src/components/scanner-overlay.test.tsx`
Expected: PASS, all cases green (existing EAN-13, overlay, and search-flow behavior unchanged).

- [x] **Step 5: Full automated verification**

Run: `npm run test:coverage` and `npx tsc --noEmit` and `npm run lint` and `npm run build`
Expected: all exit 0; coverage does not decrease below thresholds (lines 80, branches 80).

- [x] **Step 6: Manual device smoke test**

On iOS and Android devices, scan a real medicine box GS1 DataMatrix and an EAN-13 pack.
Expected: overlay shows live feed, valid scan flashes green and auto-closes, the canonical 13-digit EAN-13 populates the search input, and the CIMA result loads. `No new test: manual device check; automated parser and hook coverage is in Tasks 1-2.` If no physical device is available in this environment, mark this checkbox deferred (`[~]`) and record it in `verify.md` §7.
Completed on real iOS + Android devices (2026-12-31): Spanish medicine GS1 DataMatrix and EAN-13 scan correctly through overlay → canonical EAN-13 → CIMA result; non-GS1 DataMatrix (`HOLA MUNDO`) is silently ignored and scanning recovers. PASS (see `verify.md` §7).

- [x] **Commit:** `feat(scanner): scan GS1 DataMatrix barcodes`

---

## Task 3: Push and Create PR

- [x] **Step 1: Push branch to remote**

Run: `git push -u origin t3/datamatrix-support`
Expected: exit 0.

- [x] **Step 2: Create pull request via gh CLI**

Run: `gh pr create --base main --head t3/datamatrix-support --title "feat(scanner): support GS1 DataMatrix scanning" --body "Adds GS1 DataMatrix scanning alongside EAN-13, deriving the 6-digit CIMA CN (AI 712 preferred, validated 0847000 AI 01 fallback) and emitting the canonical EAN-13 to the existing search pipeline. Closes #37."`
Expected: prints the PR URL and exit 0.
