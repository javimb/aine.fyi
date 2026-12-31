import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

const Html5QrcodeSupportedFormats = { EAN_13: 1, DATA_MATRIX: 2 };

describe("useBarcodeScanner", () => {
  let mockScanner: {
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    clear: ReturnType<typeof vi.fn>;
  };
  const Html5Qrcode = vi.fn(() => mockScanner);
  let originalMediaDevices: PropertyDescriptor | undefined;
  let originalUserAgent: PropertyDescriptor | undefined;

  beforeEach(() => {
    vi.resetModules();
    mockScanner = {
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn().mockResolvedValue(undefined),
      clear: vi.fn(),
    };

    originalMediaDevices = Object.getOwnPropertyDescriptor(
      navigator,
      "mediaDevices",
    );
    originalUserAgent = Object.getOwnPropertyDescriptor(navigator, "userAgent");
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: vi.fn() },
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (originalMediaDevices) {
      Object.defineProperty(navigator, "mediaDevices", originalMediaDevices);
    } else {
      delete (navigator as unknown as Record<string, unknown>).mediaDevices;
    }
    if (originalUserAgent) {
      Object.defineProperty(navigator, "userAgent", originalUserAgent);
    } else {
      delete (navigator as unknown as Record<string, unknown>).userAgent;
    }
  });

  function mockNoGetUserMedia() {
    Object.defineProperty(navigator, "mediaDevices", {
      value: undefined,
      writable: true,
      configurable: true,
    });
  }

  function setUserAgent(userAgent: string) {
    Object.defineProperty(navigator, "userAgent", {
      value: userAgent,
      configurable: true,
    });
  }

  async function setupScannerMock(options?: {
    onDetected?: (code: string) => void;
    confirmationThreshold?: number;
  }) {
    vi.doMock("html5-qrcode", () => ({
      Html5Qrcode,
      Html5QrcodeSupportedFormats,
    }));

    const { useBarcodeScanner } = await import("./use-barcode-scanner");
    return renderHook(() => useBarcodeScanner("test-container", options));
  }

  function invokeDetection(code: string, callIndex = 0) {
    const onSuccess = mockScanner.start.mock.calls[callIndex][2] as (
      t: string,
    ) => void;
    act(() => onSuccess(code));
  }

  it("returns isSupported=false when getUserMedia is unavailable", async () => {
    mockNoGetUserMedia();

    vi.doMock("html5-qrcode", () => ({
      Html5Qrcode,
      Html5QrcodeSupportedFormats,
    }));

    const { useBarcodeScanner } = await import("./use-barcode-scanner");
    const { result } = renderHook(() => useBarcodeScanner("test-container"));

    await waitFor(() => {
      expect(result.current.isSupported).toBe(false);
    });
  });

  it("sets isScanning=true after startScanning succeeds", async () => {
    const { result } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    expect(result.current.isScanning).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it("sets lastDetected on valid 13-digit barcode and stops scanning", async () => {
    const { result } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    invokeDetection("8470006543214");
    invokeDetection("8470006543214");
    invokeDetection("8470006543214");

    expect(result.current.lastDetected).toBe("8470006543214");
    expect(result.current.isScanning).toBe(false);
  });

  it("ignores detection of non-13-digit codes", async () => {
    const { result } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    invokeDetection("12345");

    expect(result.current.lastDetected).toBeNull();
  });

  it("ignores a 13-digit code that fails EAN-13 checksum validation", async () => {
    const { result } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    invokeDetection("8470006543219");
    invokeDetection("8470006543219");
    invokeDetection("8470006543219");

    expect(result.current.lastDetected).toBeNull();
    expect(result.current.isScanning).toBe(true);
  });

  it("does not confirm a code until N consecutive identical detections", async () => {
    const { result } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    invokeDetection("8470006543214");
    expect(result.current.lastDetected).toBeNull();

    invokeDetection("8470006543214");
    expect(result.current.lastDetected).toBeNull();

    invokeDetection("8470006543214");
    expect(result.current.lastDetected).toBe("8470006543214");
    expect(result.current.isScanning).toBe(false);
  });

  it("sets error state when camera permission is denied", async () => {
    mockScanner.start.mockRejectedValueOnce(new Error("NotAllowedError"));

    const { result } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    expect(result.current.error).toBe("permission_denied");
    expect(result.current.isScanning).toBe(false);
  });

  it("stops and clears html5-qrcode on stopScanning", async () => {
    const { result } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    await act(async () => {
      await result.current.stopScanning();
    });

    expect(mockScanner.stop).toHaveBeenCalled();
    expect(mockScanner.clear).toHaveBeenCalled();
    expect(result.current.isScanning).toBe(false);
  });

  it("does not go live when stopped while start is still in flight", async () => {
    let resolveStart!: () => void;
    mockScanner.start.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveStart = resolve;
        }),
    );

    const { result } = await setupScannerMock();

    let startPromise!: Promise<void>;
    act(() => {
      startPromise = result.current.startScanning();
    });

    await waitFor(() => {
      expect(mockScanner.start).toHaveBeenCalled();
    });

    await act(async () => {
      await result.current.stopScanning();
    });

    act(() => {
      resolveStart();
    });
    await act(async () => {
      await startPromise;
    });

    expect(result.current.isScanning).toBe(false);
    expect(mockScanner.stop).toHaveBeenCalled();
    expect(mockScanner.clear).toHaveBeenCalled();
  });

  it("stops and clears html5-qrcode on unmount", async () => {
    const { result, unmount } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    unmount();

    await waitFor(() => {
      expect(mockScanner.stop).toHaveBeenCalled();
      expect(mockScanner.clear).toHaveBeenCalled();
    });
  });

  it("calls onDetected callback when a barcode is detected", async () => {
    const onDetected = vi.fn();

    const { result } = await setupScannerMock({ onDetected });

    await act(async () => {
      await result.current.startScanning();
    });

    invokeDetection("8470006543214");
    invokeDetection("8470006543214");
    invokeDetection("8470006543214");

    expect(onDetected).toHaveBeenCalledWith("8470006543214");
    expect(result.current.lastDetected).toBe("8470006543214");
  });

  it("resets confirmation counter when a different code is detected mid-sequence", async () => {
    const { result } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    invokeDetection("8470006543214");

    invokeDetection("5901234123457");
    expect(result.current.lastDetected).toBeNull();

    invokeDetection("5901234123457");
    expect(result.current.lastDetected).toBeNull();

    invokeDetection("5901234123457");
    expect(result.current.lastDetected).toBe("5901234123457");
  });

  it("supports a custom confirmation threshold", async () => {
    const { result } = await setupScannerMock({ confirmationThreshold: 2 });

    await act(async () => {
      await result.current.startScanning();
    });

    invokeDetection("8470006543214");
    expect(result.current.lastDetected).toBeNull();

    invokeDetection("8470006543214");
    expect(result.current.lastDetected).toBe("8470006543214");
  });

  it("resets confirmation state on new scan session", async () => {
    const { result } = await setupScannerMock();

    await act(async () => {
      await result.current.startScanning();
    });

    const firstCb = mockScanner.start.mock.calls[0][2] as (t: string) => void;
    act(() => firstCb("8470006543214"));

    await act(async () => {
      await result.current.stopScanning();
    });

    await act(async () => {
      await result.current.startScanning();
    });

    const secondCb = mockScanner.start.mock.calls[
      mockScanner.start.mock.calls.length - 1
    ][2] as (t: string) => void;

    act(() => secondCb("8470006543214"));
    expect(result.current.lastDetected).toBeNull();
  });

  const GS = "\u001d";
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

  it("uses rear camera on mobile and default on desktop", async () => {
    setUserAgent(
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    );

    const mobile = await setupScannerMock();
    await act(async () => {
      await mobile.result.current.startScanning();
    });
    expect(mockScanner.start.mock.calls[0][1].videoConstraints).toEqual({
      facingMode: "environment",
    });

    setUserAgent(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    );

    const desktop = await setupScannerMock();
    await act(async () => {
      await desktop.result.current.startScanning();
    });
    expect(
      mockScanner.start.mock.calls[mockScanner.start.mock.calls.length - 1][1]
        .videoConstraints,
    ).toEqual({});
  });
});
