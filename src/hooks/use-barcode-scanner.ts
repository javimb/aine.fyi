"use client";

import {
  useState,
  useRef,
  useCallback,
  useEffect,
  useSyncExternalStore,
} from "react";

import { validateBarcodeEAN13 } from "@/lib/validate-barcode";
import { deriveCnFromGs1 } from "@/lib/parse-gs1";
import { extractCnFromEan13 } from "@/lib/query-detection";

interface UseBarcodeScannerOptions {
  onDetected?: (code: string) => void;
  confirmationThreshold?: number;
}

interface UseBarcodeScannerReturn {
  isSupported: boolean;
  isScanning: boolean;
  lastDetected: string | null;
  error: string | null;
  startScanning: () => Promise<void>;
  stopScanning: () => void;
}

export const SCANNER_CONTAINER_ID = "barcode-scanner-container";

interface ScannerHandle {
  stop: () => Promise<void>;
  clear: () => void;
}

const emptySubscribe = () => () => {};

function getIsSupportedSnapshot() {
  return (
    typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia
  );
}

function getServerSnapshot() {
  return false;
}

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

export function useBarcodeScanner(
  containerId: string,
  options?: UseBarcodeScannerOptions,
): UseBarcodeScannerReturn {
  const isSupported = useSyncExternalStore(
    emptySubscribe,
    getIsSupportedSnapshot,
    getServerSnapshot,
  );

  const [isScanning, setIsScanning] = useState(false);
  const [lastDetected, setLastDetected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scannerRef = useRef<ScannerHandle | null>(null);
  const sessionRef = useRef(0);
  const confirmCountRef = useRef(0);
  const confirmCodeRef = useRef<string | null>(null);
  const onDetectedRef = useRef(options?.onDetected);
  const confirmationThresholdRef = useRef(options?.confirmationThreshold ?? 3);

  useEffect(() => {
    onDetectedRef.current = options?.onDetected;
    confirmationThresholdRef.current = options?.confirmationThreshold ?? 3;
  });

  const stopScanning = useCallback(async () => {
    sessionRef.current += 1;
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

    const session = ++sessionRef.current;

    const { Html5Qrcode, Html5QrcodeSupportedFormats } =
      await import("html5-qrcode");
    if (session !== sessionRef.current) return;
    const scanner = new Html5Qrcode(containerId, {
      formatsToSupport: [
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.DATA_MATRIX,
      ],
      useBarCodeDetectorIfSupported: false,
      verbose: false,
    });
    scannerRef.current = scanner;

    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry/i.test(
      navigator.userAgent,
    );
    const videoConstraints: MediaTrackConstraints = isMobile
      ? { facingMode: "environment" }
      : {};

    try {
      // `cameraIdOrConfig` must be truthy; the actual facing-mode selection is
      // driven by `videoConstraints` in the camera-scan config below.
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, videoConstraints },
        (decodedText: string) => {
          const normalized = normalizeBarcode(decodedText);
          if (!normalized) return;
          if (confirmCodeRef.current === normalized.cn)
            confirmCountRef.current += 1;
          else {
            confirmCodeRef.current = normalized.cn;
            confirmCountRef.current = 1;
          }
          if (confirmCountRef.current < confirmationThresholdRef.current)
            return;
          setLastDetected(normalized.ean13);
          onDetectedRef.current?.(normalized.ean13);
          void stopScanning();
        },
        () => {
          /* per-frame decode miss; ignore */
        },
      );
      if (session !== sessionRef.current) {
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
        return;
      }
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

  return {
    isSupported,
    isScanning,
    lastDetected,
    error,
    startScanning,
    stopScanning,
  };
}
