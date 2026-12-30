"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SCANNER_CONTAINER_ID } from "@/hooks/use-barcode-scanner";

interface ScannerOverlayProps {
  open: boolean;
  onClose: () => void;
  isScanning: boolean;
  lastDetected: string | null;
  error: string | null;
  startScanning: () => void;
  stopScanning: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function ScannerOverlay({
  open,
  onClose,
  isScanning,
  lastDetected,
  error,
  startScanning,
  stopScanning,
}: ScannerOverlayProps) {
  const t = useTranslations("search");
  const flashRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      startScanning();
    }
    return () => {
      if (open) stopScanning();
    };
  }, [open, startScanning, stopScanning]);

  useEffect(() => {
    if (lastDetected !== null) {
      if (flashRef.current) {
        flashRef.current.classList.add("bg-green-500/30");
        setTimeout(() => {
          flashRef.current?.classList.remove("bg-green-500/30");
        }, 300);
      }
      const timeout = setTimeout(onClose, 300);
      return () => clearTimeout(timeout);
    }
  }, [lastDetected, onClose]);

  useEffect(() => {
    if (!open) return;
    if (document.activeElement instanceof HTMLElement) {
      previouslyFocusedRef.current = document.activeElement;
    }
    const dialog = dialogRef.current;
    if (!dialog) return;
    const firstFocusable =
      dialog.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    (firstFocusable ?? dialog).focus();
    return () => {
      previouslyFocusedRef.current?.focus();
      previouslyFocusedRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    // Conditional UI (e.g. the permission alert unmounting on retry) can drop
    // focus to <body>; pull it back inside while the dialog is still open.
    if (dialog.contains(document.activeElement)) return;
    const firstFocusable =
      dialog.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    (firstFocusable ?? dialog).focus();
  }, [open, error, isScanning]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusable.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const isInside =
        active !== null && active !== dialog && dialog.contains(active);
      if (e.shiftKey) {
        if (!isInside || active === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (!isInside || active === last) {
        e.preventDefault();
        first.focus();
      }
    }
    if (open) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-label={t("scannerTitle")}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black"
    >
      <div className="absolute inset-0">
        <div
          id={SCANNER_CONTAINER_ID}
          className="h-full w-full [&>video]:h-full [&>video]:w-full [&>video]:object-cover"
        />
      </div>

      <div
        ref={flashRef}
        className="pointer-events-none fixed inset-0 transition-colors duration-300"
      />

      <div className="absolute right-4 top-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("closeScannerLabel")}
          onClick={onClose}
        >
          <X className="size-6 text-white" />
        </Button>
      </div>

      <div className="z-10 flex flex-col items-center gap-4 p-4">
        <p className="text-lg font-semibold text-white">{t("scannerTitle")}</p>

        <div className="h-48 w-64 border-2 border-dashed border-white/50" />

        {isScanning && (
          <p className="text-sm text-white/80">{t("scannerStatus")}</p>
        )}

        {error === "permission_denied" && (
          <div
            role="alert"
            className="flex flex-col items-center gap-2 text-center"
          >
            <p className="text-white">{t("scannerPermissionDenied")}</p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startScanning}
              >
                {t("scannerRetryLabel")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-white"
                onClick={onClose}
              >
                {t("closeScannerLabel")}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div role="log" aria-live="polite" className="sr-only">
        {lastDetected !== null && t("scannerDetected")}
      </div>
    </div>
  );
}
