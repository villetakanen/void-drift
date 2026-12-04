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
          // Runes tests need the Svelte plugin; they run in their own project.
          exclude: [...configDefaults.exclude, "**/*.svelte.test.ts"],
        },
      },
      "packages/ship-cad",
    ],
  },
});
