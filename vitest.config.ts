import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          globals: true,
          environment: "node",
          css: { include: [/(?:^|[/\\])facet-shade-ramps\.css(?:\?.*)?$/] },
          include: ["packages/**/*.test.ts", "apps/web/src/**/*.test.ts"],
          exclude: [
            ...configDefaults.exclude,
            // Runes and browser tests each have a separate Svelte setup.
            "**/*.svelte.test.ts",
            "**/*.browser.test.ts",
          ],
        },
      },
      "packages/ship-cad",
    ],
  },
});
