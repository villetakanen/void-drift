import { defineConfig } from "@playwright/test";
import { verificationUrls } from "./packages/core/src/lib/schemas/verification-ports.mjs";

const baseURL = verificationUrls().browser;
const pushEvidence = process.env.VOID_DRIFT_PUSH_EVIDENCE;

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [
    ["list"],
    [
      "html",
      {
        open: "never",
        ...(pushEvidence && { outputFolder: `${pushEvidence}/browser-report` }),
      },
    ],
  ],
  ...(pushEvidence && {
    outputDir: `${pushEvidence}/browser-results`,
    webServer: {
      command: `pnpm --filter web dev --ignore-lock --host 127.0.0.1 --port ${new URL(baseURL).port}`,
      url: `${baseURL}/lab`,
      reuseExistingServer: false,
      env: { VOID_DRIFT_VERIFY_PORT: new URL(baseURL).port },
    },
  }),
  use: {
    baseURL,
    viewport: { width: 1280, height: 720 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    {
      name: "mode-a",
      testDir: "./packages/mode-a/tests/e2e",
      use: { browserName: "chromium" },
    },
  ],
});
