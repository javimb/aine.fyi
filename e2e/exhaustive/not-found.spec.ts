import { test, expect, type Page } from "@playwright/test";

const EMPTY_RESULTS_MESSAGE = "No se han encontrado medicamentos";

const GREEN_RESULT = {
  nombre: "Paracetamol 650mg",
  pactivos: "paracetamol",
  aineAnalysis: { status: "GREEN", matchedAines: [] },
};

async function submitSearch(page: Page, query: string) {
  await page.fill('input[type="text"]', query);
  await page.click('button[type="submit"]');
}

// Scope alerts to <main> so the Next.js dev tools overlay alert, which only
// exists in dev mode, is not matched.
function appAlerts(page: Page) {
  return page.locator("main").getByRole("alert");
}

test.describe("empty results and not-found states", () => {
  test("empty result set renders accessible empty-results status without errors", async ({
    page,
  }) => {
    await page.route("/api/cima*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ resultados: [] }),
      });
    });

    await page.goto("/");
    await submitSearch(page, "zzz");

    const status = page.getByRole("status");
    await expect(status).toBeVisible();
    await expect(status).toContainText(EMPTY_RESULTS_MESSAGE);
    await expect(page.locator("[role='article']")).toHaveCount(0);
    await expect(appAlerts(page)).toHaveCount(0);
  });

  test("CN 404 falls back to name search and renders results", async ({
    page,
  }) => {
    const requestedUrls: string[] = [];

    await page.route("/api/cima*", async (route) => {
      const url = new URL(route.request().url());
      requestedUrls.push(url.pathname + url.search);

      if (url.searchParams.has("cn")) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "not found" }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ resultados: [GREEN_RESULT] }),
      });
    });

    await page.goto("/");
    await submitSearch(page, "123456");

    const card = page.locator("[role='article']").first();
    await expect(card).toBeVisible();
    await expect(card).toContainText(GREEN_RESULT.nombre);
    await expect(card).toContainText("LIBRE DE AINE");
    await expect(appAlerts(page)).toHaveCount(0);

    expect(requestedUrls).toHaveLength(2);
    expect(requestedUrls[0]).toContain("?cn=123456");
    expect(requestedUrls[1]).toContain("?nombre=123456");
  });

  test("CN 404 with empty name fallback renders empty-results status", async ({
    page,
  }) => {
    await page.route("/api/cima*", async (route) => {
      const url = new URL(route.request().url());

      if (url.searchParams.has("cn")) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "not found" }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ resultados: [] }),
      });
    });

    await page.goto("/");
    await submitSearch(page, "123456");

    const status = page.getByRole("status");
    await expect(status).toBeVisible();
    await expect(status).toContainText(EMPTY_RESULTS_MESSAGE);
    await expect(page.locator("[role='article']")).toHaveCount(0);
    await expect(appAlerts(page)).toHaveCount(0);
  });

  test("unknown route returns 404 and renders not-found page", async ({
    page,
  }) => {
    const response = await page.goto("/ruta-inexistente");

    expect(response?.status()).toBe(404);
    // Next.js default not-found copy is asserted; document title is
    // intentionally not checked because the layout title persists in dev.
    await expect(
      page.getByRole("heading", { name: "404", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "This page could not be found.",
        level: 2,
      }),
    ).toBeVisible();
  });
});
