import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";

const publicFile = (name: string) =>
  fs.readFileSync(path.join(process.cwd(), "public", name));

test.describe("favicon and project icon assets", () => {
  test("serves the project favicon.ico and icon.svg", async ({ request }) => {
    const ico = await request.get("/favicon.ico");
    expect(ico.status()).toBe(200);
    expect(ico.headers()["content-type"]).toMatch(/image/);
    expect(Buffer.from(await ico.body())).toEqual(publicFile("favicon.ico"));

    const svg = await request.get("/icon.svg");
    expect(svg.status()).toBe(200);
    expect(svg.headers()["content-type"]).toContain("image/svg+xml");
    expect(await svg.text()).toBe(publicFile("icon.svg").toString("utf8"));
  });

  test("declares project icon links on home and results states", async ({
    page,
  }) => {
    await page.route("/api/cima*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          resultados: [
            {
              nombre: "Paracetamol 650mg",
              pactivos: "paracetamol",
              aineAnalysis: { status: "GREEN", matchedAines: [] },
            },
          ],
        }),
      });
    });

    await page.goto("/");
    const iconHrefs = () =>
      page
        .locator('head link[rel="icon"]')
        .evaluateAll((links) => links.map((link) => link.getAttribute("href")));

    expect(await iconHrefs()).toEqual(
      expect.arrayContaining(["/icon.svg", "/favicon.ico"]),
    );

    await page.fill('input[type="text"]', "paracetamol");
    await page.click('button[type="submit"]');
    await page.waitForSelector("[role='article']", { timeout: 10000 });

    expect(await iconHrefs()).toEqual(
      expect.arrayContaining(["/icon.svg", "/favicon.ico"]),
    );
  });
});
