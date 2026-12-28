import { fileURLToPath } from "node:url";
import svelte from "@astrojs/svelte";
import { playwright } from "@vitest/browser-playwright";
import { getViteConfig } from "astro/config";
import type { TestUserConfig } from "vitest/config";

const root = new URL("./", import.meta.url);
const config = {
  root: fileURLToPath(root),
  test: {
    include: [
      "src/components/camera.browser.test.ts",
      "src/components/thrust-pads.browser.test.ts",
      "src/components/lab/mount-planner/*.browser.test.ts",
      "../../packages/design-system/src/**/*.browser.test.ts",
      "../../packages/mode-a/src/**/*.browser.test.ts",
      "../../packages/ship-cad/src/**/*.browser.test.ts",
    ],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }],
      screenshotDirectory: fileURLToPath(
        new URL("../../artifacts/vitest-browser", root),
      ),
      viewport: { width: 1280, height: 720 },
    },
  } satisfies TestUserConfig,
};

export default getViteConfig(config, {
  root: config.root,
  configFile: false,
  devToolbar: { enabled: false },
  integrations: [svelte()],
});
