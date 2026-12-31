import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup, waitFor } from "@testing-library/react";
import { act } from "react";
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import userEvent from "@testing-library/user-event";

Element.prototype.scrollIntoView = vi.fn();

vi.mock("@/hooks/use-barcode-scanner", () => ({
  SCANNER_CONTAINER_ID: "barcode-scanner-container",
  useBarcodeScanner: () => ({
    isSupported: false,
    isScanning: false,
    lastDetected: null,
    error: null,
    startScanning: vi.fn(),
    stopScanning: vi.fn(),
  }),
}));

afterEach(cleanup);

const messages = {
  search: {
    formLabel: "Buscar medicamento",
    inputLabel: "Nombre del medicamento",
    placeholder:
      "Buscar medicamento por nombre, código nacional o código de barras...",
    button: "Buscar",
    buttonLoading: "Buscando...",
    error: "Error al buscar",
    emptyResults:
      "No se han encontrado medicamentos con ese nombre. Comprueba que está bien escrito.",
    scanButtonLabel: "Escanear código de barras",
    scannerTitle: "Apunta al código de barras",
    scannerStatus: "Escaneando...",
    scannerDetected: "Código detectado",
    scannerPermissionDenied: "No se pudo acceder a la cámara.",
    closeScannerLabel: "Cerrar escáner",
  },
};

function renderWithProvider(ui: React.ReactElement) {
  return render(
    <NextIntlClientProvider locale="es-ES" messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );
}

async function fill(input: Element, value: string) {
  const user = userEvent.setup();
  await user.click(input);
  await user.keyboard(value);
}

async function submit(form: Element) {
  await userEvent.click(form.querySelector('button[type="submit"]')!);
}

describe("SearchBar", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("renders form with aria-label from translations", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { container } = renderWithProvider(<SearchBar />);
    const form = container.querySelector("form");
    expect(form).toHaveAttribute("aria-label", "Buscar medicamento");
  });

  it("renders search input with aria-label from translations", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { container } = renderWithProvider(<SearchBar />);
    const input = container.querySelector('input[type="text"]');
    expect(input).toHaveAttribute("aria-label", "Nombre del medicamento");
  });

  it("renders input with h-12 (hero size) by default", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { container } = renderWithProvider(<SearchBar />);
    const input = container.querySelector('input[type="text"]');
    expect(input).toHaveClass("h-12");
  });

  it("uses shadcn Input component", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { container } = renderWithProvider(<SearchBar />);
    const input = container.querySelector('input[data-slot="input"]');
    expect(input).toBeInTheDocument();
  });

  it("uses shadcn Button component", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { container } = renderWithProvider(<SearchBar />);
    const button = container.querySelector('button[data-slot="button"]');
    expect(button).toBeInTheDocument();
  });

  it("renders search button with translated text", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { getByRole } = renderWithProvider(<SearchBar />);
    const button = getByRole("button", { name: /buscar/i });
    expect(button).toBeInTheDocument();
  });

  it("renders EmptyResults when API returns empty resultados array", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { container, getByRole } = renderWithProvider(<SearchBar />);
    const input = container.querySelector('input[type="text"]')!;
    const form = container.querySelector("form")!;

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ resultados: [] }),
    });

    await fill(input, "xyz");
    await submit(form);

    const status = getByRole("status");
    expect(status).toBeInTheDocument();
    expect(status.textContent).toContain("No se han encontrado medicamentos");
  });

  it("does not render EmptyResults when results are found", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { container, queryByRole } = renderWithProvider(<SearchBar />);
    const input = container.querySelector('input[type="text"]')!;
    const form = container.querySelector("form")!;

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          resultados: [
            {
              nombre: "Ibuprofeno",
              pactivos: "IBUPROFENO",
              aineAnalysis: { status: "RED", matchedAines: [] },
            },
          ],
        }),
    });

    await fill(input, "ibuprofeno");
    await submit(form);

    expect(queryByRole("status")).not.toBeInTheDocument();
  });

  it("does not render EmptyResults when error occurs", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { container, queryByRole, getByRole } = renderWithProvider(
      <SearchBar />,
    );
    const input = container.querySelector('input[type="text"]')!;
    const form = container.querySelector("form")!;

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({ error: "Error al consultar la API de CIMA" }),
    });

    await fill(input, "xyz");
    await submit(form);

    expect(queryByRole("status")).not.toBeInTheDocument();
    expect(getByRole("alert")).toBeInTheDocument();
  });

  it("hides EmptyResults during loading", async () => {
    const { default: SearchBar } = await import("./search-bar");
    const { container, queryByRole } = renderWithProvider(<SearchBar />);
    const input = container.querySelector('input[type="text"]')!;
    const form = container.querySelector("form")!;

    let resolvePromise: (value: unknown) => void;
    const pendingPromise = new Promise((resolve) => {
      resolvePromise = resolve;
    });

    global.fetch = vi.fn().mockReturnValue(pendingPromise);

    await fill(input, "xyz");
    await submit(form);

    expect(queryByRole("status")).not.toBeInTheDocument();

    resolvePromise!({
      ok: true,
      json: () => Promise.resolve({ resultados: [] }),
    });

    await waitFor(() => {
      expect(queryByRole("status")).toBeInTheDocument();
    });
  });

  describe("query type routing", () => {
    it("routes 6-digit CN query to /api/cima?cn=<query>", async () => {
      const { default: SearchBar } = await import("./search-bar");
      const { container } = renderWithProvider(<SearchBar />);
      const input = container.querySelector('input[type="text"]')!;
      const form = container.querySelector("form")!;

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            resultados: [
              {
                nombre: "Med",
                pactivos: "PA",
                aineAnalysis: { status: "GREEN" },
              },
            ],
          }),
      });

      await fill(input, "654321");
      await submit(form);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?cn=654321");
      });
    });

    it("routes 7-digit CN query to /api/cima?cn=<query>", async () => {
      const { default: SearchBar } = await import("./search-bar");
      const { container } = renderWithProvider(<SearchBar />);
      const input = container.querySelector('input[type="text"]')!;
      const form = container.querySelector("form")!;

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            resultados: [
              {
                nombre: "Med",
                pactivos: "PA",
                aineAnalysis: { status: "GREEN" },
              },
            ],
          }),
      });

      await fill(input, "7654321");
      await submit(form);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?cn=7654321");
      });
    });

    it("extracts CN from EAN-13 and routes to /api/cima?cn=<extractedCN>", async () => {
      const { default: SearchBar } = await import("./search-bar");
      const { container } = renderWithProvider(<SearchBar />);
      const input = container.querySelector('input[type="text"]')!;
      const form = container.querySelector("form")!;

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            resultados: [
              {
                nombre: "Med",
                pactivos: "PA",
                aineAnalysis: { status: "GREEN" },
              },
            ],
          }),
      });

      await fill(input, "8470006543215");
      await submit(form);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?cn=654321");
      });
    });

    it("routes alphanumeric name query to /api/cima?nombre=<query>", async () => {
      const { default: SearchBar } = await import("./search-bar");
      const { container } = renderWithProvider(<SearchBar />);
      const input = container.querySelector('input[type="text"]')!;
      const form = container.querySelector("form")!;

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            resultados: [
              {
                nombre: "Ibuprofeno",
                pactivos: "IBUPROFENO",
                aineAnalysis: { status: "RED", matchedAines: [] },
              },
            ],
          }),
      });

      await fill(input, "ibuprofeno");
      await submit(form);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          "/api/cima?nombre=ibuprofeno",
        );
      });
    });
  });

  describe("CN fallback behavior", () => {
    it("retries with nombre when CN query returns 404", async () => {
      const { default: SearchBar } = await import("./search-bar");
      const { container } = renderWithProvider(<SearchBar />);
      const input = container.querySelector('input[type="text"]')!;
      const form = container.querySelector("form")!;

      global.fetch = vi
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
          json: () => Promise.resolve({ error: "Not found" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              resultados: [
                {
                  nombre: "Med",
                  pactivos: "PA",
                  aineAnalysis: { status: "GREEN" },
                },
              ],
            }),
        });

      await fill(input, "654321");
      await submit(form);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?cn=654321");
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?nombre=654321");
      });
    });

    it("retries with nombre when CN query returns empty resultados", async () => {
      const { default: SearchBar } = await import("./search-bar");
      const { container } = renderWithProvider(<SearchBar />);
      const input = container.querySelector('input[type="text"]')!;
      const form = container.querySelector("form")!;

      global.fetch = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ resultados: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              resultados: [
                {
                  nombre: "Med",
                  pactivos: "PA",
                  aineAnalysis: { status: "GREEN" },
                },
              ],
            }),
        });

      await fill(input, "654321");
      await submit(form);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?cn=654321");
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?nombre=654321");
      });
    });

    it("does not retry when CN query succeeds with results", async () => {
      const { default: SearchBar } = await import("./search-bar");
      const { container } = renderWithProvider(<SearchBar />);
      const input = container.querySelector('input[type="text"]')!;
      const form = container.querySelector("form")!;

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            resultados: [
              {
                nombre: "Med",
                pactivos: "PA",
                aineAnalysis: { status: "GREEN" },
              },
            ],
          }),
      });

      await fill(input, "654321");
      await submit(form);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?cn=654321");
      });
    });

    it("shows empty state when CN fallback also returns empty", async () => {
      const { default: SearchBar } = await import("./search-bar");
      const { container, getByRole } = renderWithProvider(<SearchBar />);
      const input = container.querySelector('input[type="text"]')!;
      const form = container.querySelector("form")!;

      global.fetch = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ resultados: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ resultados: [] }),
        });

      await fill(input, "654321");
      await submit(form);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(2);
        const status = getByRole("status");
        expect(status).toBeInTheDocument();
        expect(status.textContent).toContain(
          "No se han encontrado medicamentos",
        );
      });
    });

    it("shows empty state for name query with no fallback", async () => {
      const { default: SearchBar } = await import("./search-bar");
      const { container, getByRole } = renderWithProvider(<SearchBar />);
      const input = container.querySelector('input[type="text"]')!;
      const form = container.querySelector("form")!;

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ resultados: [] }),
      });

      await fill(input, "xyz");
      await submit(form);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?nombre=xyz");
        const status = getByRole("status");
        expect(status).toBeInTheDocument();
        expect(status.textContent).toContain(
          "No se han encontrado medicamentos",
        );
      });
    });
  });

  describe("barcode scanner integration", () => {
    beforeEach(() => {
      vi.resetModules();
      Object.defineProperty(navigator, "mediaDevices", {
        value: { getUserMedia: vi.fn() },
        writable: true,
        configurable: true,
      });
    });

    afterEach(() => {
      vi.doUnmock("@/hooks/use-barcode-scanner");
      delete (navigator as unknown as Record<string, unknown>).mediaDevices;
    });

    it("renders BarcodeScannerButton next to input when camera is supported", async () => {
      vi.doMock("@/hooks/use-barcode-scanner", () => ({
        SCANNER_CONTAINER_ID: "barcode-scanner-container",
        useBarcodeScanner: () => ({
          isSupported: true,
          isScanning: false,
          lastDetected: null,
          error: null,
          startScanning: vi.fn(),
          stopScanning: vi.fn(),
        }),
      }));

      const { default: SearchBar } = await import("./search-bar");
      const { getByRole } = renderWithProvider(<SearchBar />);
      expect(
        getByRole("button", { name: /escanear código de barras/i }),
      ).toBeInTheDocument();
    });

    it("opens ScannerOverlay when scan button is tapped", async () => {
      let capturedArg: unknown;
      vi.doMock("@/hooks/use-barcode-scanner", () => ({
        SCANNER_CONTAINER_ID: "barcode-scanner-container",
        useBarcodeScanner: (containerId: unknown) => {
          capturedArg = containerId;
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

      const { default: SearchBar } = await import("./search-bar");
      const { getByRole } = renderWithProvider(<SearchBar />);
      const scanButton = getByRole("button", {
        name: /escanear código de barras/i,
      });
      await userEvent.click(scanButton);
      expect(getByRole("dialog")).toBeInTheDocument();
      expect(capturedArg).toBe("barcode-scanner-container");
    });

    it("detected barcode populates search input and auto-submits", async () => {
      let capturedOnDetected: ((code: string) => void) | undefined;
      vi.doMock("@/hooks/use-barcode-scanner", () => ({
        SCANNER_CONTAINER_ID: "barcode-scanner-container",
        useBarcodeScanner: (
          _ref?: unknown,
          options?: { onDetected?: (code: string) => void },
        ) => {
          capturedOnDetected = options?.onDetected;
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

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            resultados: [
              {
                nombre: "Med",
                pactivos: "PA",
                aineAnalysis: { status: "GREEN" },
              },
            ],
          }),
      });

      const { default: SearchBar } = await import("./search-bar");
      const { container } = renderWithProvider(<SearchBar />);

      act(() => {
        capturedOnDetected!("8470006543215");
      });

      const input = container.querySelector(
        'input[type="text"]',
      ) as HTMLInputElement;
      await waitFor(() => {
        expect(input.value).toBe("8470006543215");
      });

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith("/api/cima?cn=654321");
      });
    });

    it("updates the URL with the detected barcode and runs the search", async () => {
      let capturedOnDetected: ((code: string) => void) | undefined;
      vi.doMock("@/hooks/use-barcode-scanner", () => ({
        SCANNER_CONTAINER_ID: "barcode-scanner-container",
        useBarcodeScanner: (
          _ref?: unknown,
          options?: { onDetected?: (code: string) => void },
        ) => {
          capturedOnDetected = options?.onDetected;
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

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ resultados: [] }),
      });
      const pushState = vi.spyOn(window.history, "pushState");
      try {
        const { default: SearchBar } = await import("./search-bar");
        renderWithProvider(<SearchBar />);

        act(() => {
          capturedOnDetected!("8470006543215");
        });

        expect(pushState).toHaveBeenCalledWith(null, "", "/?q=8470006543215");
        expect(window.location.search).toBe("?q=8470006543215");
        await waitFor(() => {
          expect(global.fetch).toHaveBeenCalledWith("/api/cima?cn=654321");
        });
      } finally {
        pushState.mockRestore();
      }
    });

    it("resets scanner state when overlay closes", async () => {
      vi.doMock("@/hooks/use-barcode-scanner", () => ({
        SCANNER_CONTAINER_ID: "barcode-scanner-container",
        useBarcodeScanner: () => ({
          isSupported: true,
          isScanning: false,
          lastDetected: null,
          error: null,
          startScanning: vi.fn(),
          stopScanning: vi.fn(),
        }),
      }));

      const { default: SearchBar } = await import("./search-bar");
      const { getByRole, queryByRole } = renderWithProvider(<SearchBar />);
      const scanButton = getByRole("button", {
        name: /escanear código de barras/i,
      });
      await userEvent.click(scanButton);
      expect(getByRole("dialog")).toBeInTheDocument();

      const closeButton = getByRole("button", { name: /cerrar escáner/i });
      await userEvent.click(closeButton);

      await waitFor(() => {
        expect(queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("hides scan button on unsupported devices", async () => {
      vi.doMock("@/hooks/use-barcode-scanner", () => ({
        SCANNER_CONTAINER_ID: "barcode-scanner-container",
        useBarcodeScanner: () => ({
          isSupported: false,
          isScanning: false,
          lastDetected: null,
          error: null,
          startScanning: vi.fn(),
          stopScanning: vi.fn(),
        }),
      }));

      delete (navigator as unknown as Record<string, unknown>).mediaDevices;

      const { default: SearchBar } = await import("./search-bar");
      const { queryByRole } = renderWithProvider(<SearchBar />);
      expect(
        queryByRole("button", { name: /escanear código de barras/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe("URL query persistence", () => {
    it("auto-runs the search for an initial query from the URL", async () => {
      const { default: SearchBar } = await import("./search-bar");
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ resultados: [] }),
      });
      const { container } = renderWithProvider(
        <SearchBar initialQuery="ibuprofeno" />,
      );
      const input = container.querySelector(
        'input[type="text"]',
      ) as HTMLInputElement;
      expect(input.value).toBe("ibuprofeno");
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          "/api/cima?nombre=ibuprofeno",
        );
      });
    });

    it("updates the URL with the trimmed raw query without full navigation", async () => {
      const { default: SearchBar } = await import("./search-bar");
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ resultados: [] }),
      });
      const pushState = vi.spyOn(window.history, "pushState");
      try {
        const { container } = renderWithProvider(<SearchBar />);
        const input = container.querySelector(
          'input[type="text"]',
        ) as HTMLInputElement;
        const form = container.querySelector("form")!;

        await fill(input, "  ibuprofeno  ");
        await submit(form);

        expect(pushState).toHaveBeenCalledWith(null, "", "/?q=ibuprofeno");
        expect(window.location.search).toBe("?q=ibuprofeno");
        expect(input.value).toBe("ibuprofeno");
      } finally {
        pushState.mockRestore();
      }
    });

    it("restores query and reruns search on popstate to a URL with q", async () => {
      const { default: SearchBar } = await import("./search-bar");
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            resultados: [
              {
                nombre: "Ibuprofeno",
                pactivos: "IBUPROFENO",
                aineAnalysis: { status: "RED", matchedAines: [] },
              },
            ],
          }),
      });
      const { container, findAllByText } = renderWithProvider(<SearchBar />);

      window.history.pushState({}, "", "/?q=ibuprofeno");
      await act(async () => {
        window.dispatchEvent(new PopStateEvent("popstate"));
      });

      const input = container.querySelector(
        'input[type="text"]',
      ) as HTMLInputElement;
      expect(input.value).toBe("ibuprofeno");
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          "/api/cima?nombre=ibuprofeno",
        );
      });
      expect(await findAllByText("Ibuprofeno")).not.toHaveLength(0);
    });

    it("ignores a stale response that resolves after navigating away", async () => {
      const { default: SearchBar } = await import("./search-bar");
      let resolveFirst: (value: unknown) => void = () => {};
      const firstResponse = new Promise((resolve) => {
        resolveFirst = resolve;
      });
      global.fetch = vi.fn().mockReturnValueOnce(firstResponse);

      const { container, queryByText, getByRole } = renderWithProvider(
        <SearchBar initialQuery="ibuprofeno" />,
      );
      const form = container.querySelector("form")!;
      expect(form).toHaveAttribute("aria-busy", "true");

      window.history.pushState({}, "", "/");
      await act(async () => {
        window.dispatchEvent(new PopStateEvent("popstate"));
      });
      expect(form).toHaveAttribute("aria-busy", "false");

      await act(async () => {
        resolveFirst({
          ok: true,
          json: () =>
            Promise.resolve({
              resultados: [
                {
                  nombre: "Medicamento obsoleto",
                  pactivos: "PA",
                  aineAnalysis: { status: "GREEN" },
                },
              ],
            }),
        });
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(queryByText("Medicamento obsoleto")).not.toBeInTheDocument();
      expect(getByRole("button", { name: /buscar/i })).not.toBeDisabled();
      expect(
        (container.querySelector('input[type="text"]') as HTMLInputElement)
          .value,
      ).toBe("");
    });

    it("clears input and results on popstate to a URL without q", async () => {
      const { default: SearchBar } = await import("./search-bar");
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            resultados: [
              {
                nombre: "Ibuprofeno",
                pactivos: "IBUPROFENO",
                aineAnalysis: { status: "RED", matchedAines: [] },
              },
            ],
          }),
      });
      const { container, findAllByText, queryAllByText } = renderWithProvider(
        <SearchBar initialQuery="ibuprofeno" />,
      );
      expect(await findAllByText("Ibuprofeno")).not.toHaveLength(0);

      window.history.pushState({}, "", "/");
      await act(async () => {
        window.dispatchEvent(new PopStateEvent("popstate"));
      });

      const input = container.querySelector(
        'input[type="text"]',
      ) as HTMLInputElement;
      expect(input.value).toBe("");
      await waitFor(() => {
        expect(queryAllByText("Ibuprofeno")).toHaveLength(0);
      });
    });
  });
});
