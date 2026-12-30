import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type { SearchResult } from "../../src/components/search-bar";
import { A11Y_WAIVERS, filterUnwaivedViolations } from "./waivers";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function assertNoA11yViolations(page: Page, state: string) {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const unwaived = filterUnwaivedViolations(results.violations, A11Y_WAIVERS);
  const details = unwaived.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => ({
      target: node.target,
      summary: node.failureSummary,
    })),
  }));
  expect(
    unwaived,
    `Unwaived WCAG 2.1 A/AA violations on ${state}:\n${JSON.stringify(details, null, 2)}`,
  ).toEqual([]);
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

const RESULTS: SearchResult[] = [
  {
    nombre: "Ibuprofeno 600mg",
    pactivos: "IBUPROFENO",
    aineAnalysis: {
      status: "RED",
      matchedAines: [
        { name: "IBUPROFENO", family: "Propiónico", level: "RED" },
      ],
    },
  },
  {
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
  {
    nombre: "Paracetamol 650mg",
    pactivos: "paracetamol",
    aineAnalysis: { status: "GREEN", matchedAines: [] },
  },
  {
    nombre: "Desconocido",
    pactivos: "unknown",
    aineAnalysis: { status: "YELLOW", matchedAines: [] },
  },
];

test.describe("accessibility (WCAG 2.1 A/AA)", () => {
  test("home page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("¿Es un AINE?");
    await assertNoA11yViolations(page, "home");
  });

  test("results for all statuses", async ({ page }) => {
    await mockCima(page, RESULTS);
    await page.goto("/");
    await page.fill('input[type="text"]', "consulta");
    await page.click('button[type="submit"]');
    await expect(page.locator("[role='article']")).toHaveCount(4);
    await assertNoA11yViolations(page, "results (RED/AMBER/GREEN/YELLOW)");
  });

  test("empty results state", async ({ page }) => {
    await mockCima(page, []);
    await page.goto("/");
    await page.fill('input[type="text"]', "zzz");
    await page.click('button[type="submit"]');
    await expect(page.getByRole("status")).toBeVisible();
    await assertNoA11yViolations(page, "empty results");
  });

  test("scanner overlay while scanning", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: "Escanear código de barras" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText("Escaneando...")).toBeVisible();
    await assertNoA11yViolations(page, "scanner overlay (scanning)");
  });

  test("scanner overlay permission denied", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException("denied", "NotAllowedError"));
    });
    await page.goto("/");
    await page
      .getByRole("button", { name: "Escanear código de barras" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("alert")).toBeVisible();
    await assertNoA11yViolations(page, "scanner overlay (permission denied)");
  });
});
