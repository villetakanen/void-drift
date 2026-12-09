import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

// Runes modules (`*.svelte.ts`) need the Svelte compiler, so their tests, named
// `*.svelte.test.ts`, run in this project. The root config runs it alongside
// the plain unit tests and excludes these files from them.
export default defineConfig({
  // The plugin is typed against Vite 8 and Vitest runs on Vite 7; at runtime
  // they are compatible, so only the types need bridging.
  plugins: [svelte() as never],
  // Resolve Svelte's client runtime, where $state and $derived are live.
  resolve: { conditions: ["browser"] },
  test: {
    name: "ship-cad-svelte",
    environment: "node",
    css: { include: [/(?:^|[/\\])facet-shade-ramps\.css(?:\?.*)?$/] },
    include: ["src/**/*.svelte.test.ts"],
  },
});
