import { defineConfig, devices } from "@playwright/test";

const useProductionServer = !!process.env.CI || !!process.env.PW_PROD_SERVER;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      scale: "css",
      maxDiffPixelRatio: 0.01,
    },
  },
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "smoke",
      testIgnore: [/visual\//, /a11y\//],
      use: { ...devices["Desktop Chrome"] },
      fullyParallel: false,
      workers: 1,
      timeout: 30000,
    },
    {
      name: "exhaustive",
      testIgnore: [/visual\//, /a11y\//],
      use: { ...devices["Desktop Chrome"] },
      fullyParallel: true,
      // Keep exhaustive serial in CI: all tests share one production server on the
      // shared ubuntu-latest CI runner, so parallel workers contend and risk timeouts.
      workers: process.env.CI ? 1 : undefined,
    },
    {
      name: "visual",
      testDir: "./e2e/visual",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 720 },
        deviceScaleFactor: 1,
      },
      fullyParallel: false,
      workers: 1,
      timeout: 30000,
    },
    {
      name: "a11y",
      testDir: "./e2e/a11y",
      use: {
        ...devices["Desktop Chrome"],
        permissions: ["camera"],
        launchOptions: {
          args: [
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
          ],
        },
      },
      fullyParallel: false,
      workers: 1,
      timeout: 30000,
    },
  ],
  webServer: {
    command: useProductionServer ? "npm run start" : "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !useProductionServer,
  },
});
