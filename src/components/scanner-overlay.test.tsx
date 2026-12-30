import { useState } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import ScannerOverlay from "./scanner-overlay";

afterEach(cleanup);

const messages = {
  search: {
    formLabel: "Buscar medicamento",
    inputLabel: "Nombre del medicamento",
    placeholder: "Buscar medicamento...",
    button: "Buscar",
    buttonLoading: "Buscando...",
    error: "Error al buscar",
    emptyResults: "No se han encontrado medicamentos.",
    scanButtonLabel: "Escanear código de barras",
    scannerTitle: "Apunta al código de barras",
    scannerStatus: "Escaneando...",
    scannerDetected: "Código detectado",
    scannerPermissionDenied:
      "No se pudo acceder a la cámara. Puedes escribir el código manualmente.",
    scannerRetryLabel: "Reintentar",
    closeScannerLabel: "Cerrar escáner",
  },
};

const defaultProps = {
  open: true,
  onClose: vi.fn(),
  isScanning: true,
  lastDetected: null,
  error: null as string | null,
  startScanning: vi.fn(),
  stopScanning: vi.fn(),
};

function renderWithProvider(ui: React.ReactElement) {
  return render(
    <NextIntlClientProvider locale="es-ES" messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );
}

describe("ScannerOverlay", () => {
  it("renders as role=dialog with aria-label when open", () => {
    const { getByRole } = renderWithProvider(
      <ScannerOverlay {...defaultProps} />,
    );

    const dialog = getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-label", "Apunta al código de barras");
  });

  it("renders the scan container with the html5-qrcode mount id", () => {
    const { container } = renderWithProvider(
      <ScannerOverlay {...defaultProps} />,
    );

    expect(
      container.querySelector("#barcode-scanner-container"),
    ).toBeInTheDocument();
  });

  it("close button has aria-label from i18n and calls onClose", async () => {
    const onClose = vi.fn();
    const { getByRole } = renderWithProvider(
      <ScannerOverlay {...defaultProps} onClose={onClose} />,
    );

    const user = userEvent.setup();
    await user.click(getByRole("button", { name: "Cerrar escáner" }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("Escape key calls onClose", async () => {
    const onClose = vi.fn();
    renderWithProvider(<ScannerOverlay {...defaultProps} onClose={onClose} />);

    const user = userEvent.setup();
    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("aria-live=polite region announces detection", () => {
    const { getByRole } = renderWithProvider(
      <ScannerOverlay {...defaultProps} lastDetected="8470006543215" />,
    );

    const log = getByRole("log");
    expect(log).toHaveAttribute("aria-live", "polite");
    expect(log).toHaveTextContent("Código detectado");
  });

  it("permission-denied state shows message with retry and dismiss buttons", async () => {
    const onClose = vi.fn();
    const startScanning = vi.fn();
    const { getByRole, getByText } = renderWithProvider(
      <ScannerOverlay
        {...defaultProps}
        isScanning={false}
        error="permission_denied"
        startScanning={startScanning}
        onClose={onClose}
      />,
    );

    expect(
      getByText(
        "No se pudo acceder a la cámara. Puedes escribir el código manualmente.",
      ),
    ).toBeInTheDocument();

    const alert = getByRole("alert");
    expect(alert).toBeInTheDocument();

    expect(getByText("Reintentar")).toBeInTheDocument();

    const dismissButton = within(alert).getByRole("button", {
      name: "Cerrar escáner",
    });
    expect(dismissButton).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(dismissButton);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("status text shows while scanning", () => {
    const { getByText } = renderWithProvider(
      <ScannerOverlay {...defaultProps} isScanning={true} />,
    );

    expect(getByText("Escaneando...")).toBeInTheDocument();
  });

  it("moves focus to the close button when opened and restores it on close", async () => {
    function FocusHarness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Abrir escáner
          </button>
          <ScannerOverlay
            {...defaultProps}
            open={open}
            onClose={() => setOpen(false)}
          />
        </>
      );
    }

    const { getByRole, queryByRole } = renderWithProvider(<FocusHarness />);
    const user = userEvent.setup();
    const trigger = getByRole("button", { name: "Abrir escáner" });

    await user.click(trigger);
    const dialog = getByRole("dialog");
    const closeButton = within(dialog).getByRole("button", {
      name: "Cerrar escáner",
    });
    expect(closeButton).toHaveFocus();

    await user.click(closeButton);
    expect(queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("traps Tab and Shift+Tab focus within the overlay in permission-denied state", async () => {
    const { getByRole } = renderWithProvider(
      <ScannerOverlay
        {...defaultProps}
        isScanning={false}
        error="permission_denied"
      />,
    );
    const user = userEvent.setup();
    const dialog = getByRole("dialog");
    // In permission-denied state there are two "Cerrar escáner" buttons:
    // the top-right close button (first in DOM order) and the alert dismiss button.
    const closeButtons = within(dialog).getAllByRole("button", {
      name: "Cerrar escáner",
    });
    const closeButton = closeButtons[0];
    const retryButton = within(dialog).getByRole("button", {
      name: "Reintentar",
    });
    const alert = within(dialog).getByRole("alert");
    const dismissButton = within(alert).getByRole("button", {
      name: "Cerrar escáner",
    });

    expect(closeButton).toHaveFocus();
    await user.tab();
    expect(retryButton).toHaveFocus();
    await user.tab();
    expect(dismissButton).toHaveFocus();
    await user.tab();
    expect(closeButton).toHaveFocus();
    await user.tab({ shift: true });
    expect(dismissButton).toHaveFocus();
  });

  it("recovers focus inside the dialog when the permission-denied alert unmounts after retry", () => {
    const { getByRole, queryByRole, rerender } = renderWithProvider(
      <ScannerOverlay
        {...defaultProps}
        isScanning={false}
        error="permission_denied"
      />,
    );
    const dialog = getByRole("dialog");
    const retryButton = within(dialog).getByRole("button", {
      name: "Reintentar",
    });
    retryButton.focus();
    expect(retryButton).toHaveFocus();

    rerender(
      <NextIntlClientProvider locale="es-ES" messages={messages}>
        <ScannerOverlay {...defaultProps} isScanning={true} error={null} />
      </NextIntlClientProvider>,
    );

    expect(queryByRole("alert")).toBeNull();
    expect(
      within(dialog).getByRole("button", { name: "Cerrar escáner" }),
    ).toHaveFocus();
  });

  it("keeps focus inside the dialog when a failed retry remounts the alert", () => {
    const { getByRole, rerender } = renderWithProvider(
      <ScannerOverlay
        {...defaultProps}
        isScanning={false}
        error="permission_denied"
      />,
    );
    const dialog = getByRole("dialog");
    const retryButton = within(dialog).getByRole("button", {
      name: "Reintentar",
    });
    retryButton.focus();
    expect(retryButton).toHaveFocus();

    rerender(
      <NextIntlClientProvider locale="es-ES" messages={messages}>
        <ScannerOverlay {...defaultProps} isScanning={false} error={null} />
      </NextIntlClientProvider>,
    );
    rerender(
      <NextIntlClientProvider locale="es-ES" messages={messages}>
        <ScannerOverlay
          {...defaultProps}
          isScanning={false}
          error="permission_denied"
        />
      </NextIntlClientProvider>,
    );

    expect(within(dialog).getByRole("alert")).toBeInTheDocument();
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("keeps focus trapped when the dialog container itself is focused", async () => {
    const { getByRole } = renderWithProvider(
      <>
        <button type="button">Fuera</button>
        <ScannerOverlay
          {...defaultProps}
          isScanning={false}
          error="permission_denied"
        />
      </>,
    );
    const user = userEvent.setup();
    const dialog = getByRole("dialog");
    const alert = within(dialog).getByRole("alert");
    const closeButton = within(dialog).getAllByRole("button", {
      name: "Cerrar escáner",
    })[0];
    const dismissButton = within(alert).getByRole("button", {
      name: "Cerrar escáner",
    });

    dialog.focus();
    expect(dialog).toHaveFocus();
    await user.tab({ shift: true });
    expect(dismissButton).toHaveFocus();
    await user.tab();
    expect(closeButton).toHaveFocus();
  });
});
