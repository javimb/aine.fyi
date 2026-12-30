import { test, expect, type Page } from "@playwright/test";
import type { SearchResult } from "../../src/components/search-bar";

async function gotoHome(page: Page) {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("h1")).toContainText("¿Es un AINE?");
}

async function mockCima(page: Page, resultados: SearchResult[]) {
  await page.route("/api/cima*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ resultados }),
    });
  });
}

const RESULT_FIXTURES = {
  RED: {
    nombre: "Ibuprofeno 600mg",
    pactivos: "IBUPROFENO",
    aineAnalysis: {
      status: "RED",
      matchedAines: [
        { name: "IBUPROFENO", family: "Propiónico", level: "RED" },
      ],
    },
  },
  AMBER: {
    nombre: "Aspirina 500mg",
    pactivos: "ACIDO ACETILSALICILICO",
    aineAnalysis: {
      status: "AMBER",
      matchedAines: [
        {
          name: "ACIDO ACETILSALICILICO",
          family: "Salicilato",
          level: "AMBER",
        },
      ],
    },
  },
  GREEN: {
    nombre: "Paracetamol 650mg",
    pactivos: "paracetamol",
    aineAnalysis: { status: "GREEN", matchedAines: [] },
  },
  YELLOW: {
    nombre: "Desconocido",
    pactivos: "unknown",
    aineAnalysis: { status: "YELLOW", matchedAines: [] },
  },
} satisfies Record<string, SearchResult>;

test.describe("visual regression", () => {
  test("home page", async ({ page }) => {
    await gotoHome(page);
    await expect(page).toHaveScreenshot("home.png", { fullPage: true });
  });

  test("empty search state", async ({ page }) => {
    await mockCima(page, []);
    await gotoHome(page);
    await page.fill('input[type="text"]', "zzz");
    await page.click('button[type="submit"]');
    await expect(page.getByRole("status")).toBeVisible();
    await expect(page).toHaveScreenshot("empty-search.png", {
      fullPage: true,
    });
  });

  for (const [status, fixture] of Object.entries(RESULT_FIXTURES)) {
    test(`${status} result state`, async ({ page }) => {
      await mockCima(page, [fixture]);
      await gotoHome(page);
      await page.fill('input[type="text"]', "consulta");
      await page.click('button[type="submit"]');
      await expect(page.locator("[role='article']")).toBeVisible();
      await expect(page).toHaveScreenshot(
        `result-${status.toLowerCase()}.png`,
        { fullPage: true },
      );
    });
  }
});
