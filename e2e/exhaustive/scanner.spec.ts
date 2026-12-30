import { test, expect, type Locator, type Page } from "@playwright/test";

test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

const SCAN_BUTTON_NAME = "Escanear código de barras";
const DIALOG_NAME = "Apunta al código de barras";
const CLOSE_BUTTON_NAME = "Cerrar escáner";
const PERMISSION_DENIED_MESSAGE =
  "No se pudo acceder a la cámara. Puedes escribir el código manualmente.";

async function mockPermissionDenied(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __getUserMediaCalls?: number };
    w.__getUserMediaCalls = 0;
    navigator.mediaDevices.getUserMedia = () => {
      w.__getUserMediaCalls = (w.__getUserMediaCalls ?? 0) + 1;
      return Promise.reject(new DOMException("denied", "NotAllowedError"));
    };
  });
}

async function getGetUserMediaCalls(page: Page): Promise<number> {
  return page.evaluate(() => {
    const w = window as unknown as { __getUserMediaCalls?: number };
    return w.__getUserMediaCalls ?? 0;
  });
}

async function expectFocusInsideDialog(
  dialog: Locator,
  scanButton: Locator,
  searchInput: Locator,
) {
  await expect
    .poll(() => dialog.evaluate((el) => el.contains(document.activeElement)))
    .toBe(true);
  await expect(scanButton).not.toBeFocused();
  await expect(searchInput).not.toBeFocused();
}

test.describe("scanner overlay", () => {
  test("opens the scanner overlay with focus inside the dialog", async ({
    page,
  }) => {
    await page.goto("/");
    const scanButton = page.getByRole("button", { name: SCAN_BUTTON_NAME });
    await scanButton.click();

    const dialog = page.getByRole("dialog", { name: DIALOG_NAME });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-label", DIALOG_NAME);

    const closeButton = dialog
      .getByRole("button", { name: CLOSE_BUTTON_NAME })
      .first();
    await expect(closeButton).toBeFocused();
    await expect(dialog.getByText("Escaneando...")).toBeVisible({
      timeout: 15000,
    });
  });

  test("traps Tab and Shift+Tab focus within the overlay", async ({ page }) => {
    await mockPermissionDenied(page);
    await page.goto("/");
    const scanButton = page.getByRole("button", { name: SCAN_BUTTON_NAME });
    const searchInput = page.locator('input[type="text"]');
    await scanButton.click();

    const dialog = page.getByRole("dialog", { name: DIALOG_NAME });
    await expect(dialog).toBeVisible();
    const alert = dialog.getByRole("alert");
    await expect(alert).toBeVisible();

    const closeButton = dialog
      .getByRole("button", { name: CLOSE_BUTTON_NAME })
      .first();
    const retryButton = alert.getByRole("button", { name: "Reintentar" });
    const dismissButton = alert.getByRole("button", {
      name: CLOSE_BUTTON_NAME,
    });

    await expect(closeButton).toBeFocused();
    await expectFocusInsideDialog(dialog, scanButton, searchInput);

    await page.keyboard.press("Tab");
    await expect(retryButton).toBeFocused();
    await expectFocusInsideDialog(dialog, scanButton, searchInput);

    await page.keyboard.press("Tab");
    await expect(dismissButton).toBeFocused();
    await expectFocusInsideDialog(dialog, scanButton, searchInput);

    await page.keyboard.press("Tab");
    await expect(closeButton).toBeFocused();
    await expectFocusInsideDialog(dialog, scanButton, searchInput);

    await page.keyboard.press("Shift+Tab");
    await expect(dismissButton).toBeFocused();
    await expectFocusInsideDialog(dialog, scanButton, searchInput);
  });

  test("closes via the close button and restores focus to the scanner button", async ({
    page,
  }) => {
    await page.goto("/");
    const scanButton = page.getByRole("button", { name: SCAN_BUTTON_NAME });
    await scanButton.click();

    const dialog = page.getByRole("dialog", { name: DIALOG_NAME });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Escaneando...")).toBeVisible({
      timeout: 15000,
    });

    const closeButton = dialog
      .getByRole("button", { name: CLOSE_BUTTON_NAME })
      .first();
    await closeButton.click();

    await expect(dialog).toHaveCount(0);
    await expect(scanButton).toBeFocused();
    await expect(page.locator("video")).toHaveCount(0);
  });

  test("closes via Escape and restores focus to the scanner button", async ({
    page,
  }) => {
    await page.goto("/");
    const scanButton = page.getByRole("button", { name: SCAN_BUTTON_NAME });
    await scanButton.click();

    const dialog = page.getByRole("dialog", { name: DIALOG_NAME });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Escaneando...")).toBeVisible({
      timeout: 15000,
    });

    await page.keyboard.press("Escape");

    await expect(dialog).toHaveCount(0);
    await expect(scanButton).toBeFocused();
  });

  test("shows permission-denied alert and supports retry and dismiss", async ({
    page,
  }) => {
    await mockPermissionDenied(page);
    await page.goto("/");
    const scanButton = page.getByRole("button", { name: SCAN_BUTTON_NAME });
    const searchInput = page.locator('input[type="text"]');
    await scanButton.click();

    const dialog = page.getByRole("dialog", { name: DIALOG_NAME });
    await expect(dialog).toBeVisible();
    const alert = dialog.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(PERMISSION_DENIED_MESSAGE);

    const retryButton = alert.getByRole("button", { name: "Reintentar" });
    const dismissButton = alert.getByRole("button", {
      name: CLOSE_BUTTON_NAME,
    });
    await expect(retryButton).toBeVisible();
    await expect(dismissButton).toBeVisible();

    await expect.poll(() => getGetUserMediaCalls(page)).toBeGreaterThan(0);
    const callsBefore = await getGetUserMediaCalls(page);

    await retryButton.click();
    await expect
      .poll(() => getGetUserMediaCalls(page))
      .toBeGreaterThan(callsBefore);
    await expect(alert).toBeVisible();
    await expect(retryButton).toBeVisible();
    await expectFocusInsideDialog(dialog, scanButton, searchInput);

    await dismissButton.click();
    await expect(dialog).toHaveCount(0);
    await expect(scanButton).toBeFocused();
  });
});
