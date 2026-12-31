import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import messages from "../../messages/es-ES.json";

const publicFile = (name: string) =>
  fs.readFileSync(path.join(process.cwd(), "public", name));

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

const pngSize = (bytes: Buffer) => {
  expect(bytes.subarray(0, 8)).toEqual(PNG_SIGNATURE);
  expect(bytes.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
};

test.describe("site metadata and web manifest", () => {
  test("serves manifest and committed icon/preview PNG assets with expected dimensions", async ({
    request,
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    expect(manifestRes.headers()["content-type"]).toContain("json");
    expect(await manifestRes.json()).toMatchObject({
      name: messages.app.title,
      short_name: "AINE",
      description: messages.app.description,
      start_url: "/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#2563eb",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    });

    for (const [name, size] of [
      ["icon-192.png", { width: 192, height: 192 }],
      ["icon-512.png", { width: 512, height: 512 }],
      ["og-image.png", { width: 1200, height: 630 }],
    ] as const) {
      const res = await request.get(`/${name}`);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("image/png");
      const body = Buffer.from(await res.body());
      expect(body).toEqual(publicFile(name));
      expect(pngSize(body)).toEqual(size);
    }
  });

  test("emits canonical, robots, Open Graph, Twitter, and manifest head tags on the home page", async ({
    page,
  }) => {
    await page.goto("/");
    const content = async (selector: string) => {
      const locator = page.locator(selector);
      await expect(locator).toHaveCount(1);
      return locator.getAttribute("content");
    };
    const href = async (selector: string) => {
      const locator = page.locator(selector);
      await expect(locator).toHaveCount(1);
      return locator.getAttribute("href");
    };

    expect(await href('head link[rel="canonical"]')).toBe("https://aine.fyi");
    expect(await href('head link[rel="manifest"]')).toBe(
      "/manifest.webmanifest",
    );
    expect(await content('head meta[name="robots"]')).toBe("index, follow");
    expect(await content('head meta[property="og:url"]')).toBe(
      "https://aine.fyi",
    );
    expect(await content('head meta[property="og:type"]')).toBe("website");
    expect(await content('head meta[property="og:site_name"]')).toBe(
      messages.app.title,
    );
    expect(await content('head meta[property="og:title"]')).toBe(
      messages.app.title,
    );
    expect(await content('head meta[property="og:description"]')).toBe(
      messages.app.description,
    );
    expect(await content('head meta[property="og:image"]')).toBe(
      "https://aine.fyi/og-image.png",
    );
    expect(await content('head meta[property="og:image:width"]')).toBe("1200");
    expect(await content('head meta[property="og:image:height"]')).toBe("630");
    expect(await content('head meta[property="og:image:alt"]')).toBe(
      messages.app.title,
    );
    expect(await content('head meta[property="og:image:type"]')).toBe(
      "image/png",
    );
    expect(await content('head meta[property="og:locale"]')).toBe("es_ES");
    expect(await content('head meta[name="twitter:card"]')).toBe(
      "summary_large_image",
    );
    expect(await content('head meta[name="twitter:title"]')).toBe(
      messages.app.title,
    );
    expect(await content('head meta[name="twitter:description"]')).toBe(
      messages.app.description,
    );
    expect(await content('head meta[name="twitter:image"]')).toBe(
      "https://aine.fyi/og-image.png",
    );
  });
});
