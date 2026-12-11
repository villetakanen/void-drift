import { readFileSync } from "node:fs";
import path from "node:path";
import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import svelte from "@astrojs/svelte";
import sentry from "@sentry/astro/integration";
import { sentryVitePlugin } from "@sentry/bundler-plugins/vite";
import designSystemDocs from "@void-drift/design-system-docs/astro";
import shipCad from "@void-drift/ship-cad/astro";
import { defineConfig } from "astro/config";
import { generatedWrapperMap } from "./src/lib/generated-wrapper-map.mjs";
import { sentryBrowserConfig } from "./src/lib/sentry-build-config.mjs";

const rootPackage = JSON.parse(
  readFileSync(path.resolve("../../package.json"), "utf-8"),
);

const verificationPort = process.env.VOID_DRIFT_VERIFY_PORT;
const sentryStampOnly = {
  authToken: "",
  telemetry: false,
  release: { name: "", inject: false, create: false, finalize: false },
  sourcemaps: { upload: false, injectDebugIds: true, delete: false },
};
const preserveWorkerSourceMaps = {
  name: "void-drift-worker-source-maps",
  generateBundle: {
    order: "post",
    handler(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk" || !chunk.map) continue;
        const map = bundle[chunk.sourcemapFileName ?? `${chunk.fileName}.map`];
        if (map?.type !== "asset" || typeof map.source !== "string") continue;
        // Vite emits the worker map from the chunk after Sentry stamps the map asset.
        const stampedMap = map.source;
        chunk.map.toString = () => stampedMap;
      }
    },
  },
};
// Vite can re-emit a worker's original map into the main bundle after the
// worker plugins run, overwriting the stamped worker map.
const stampEmittedWorkerMaps = {
  name: "void-drift-emitted-worker-maps",
  generateBundle: {
    order: "post",
    handler(_options, bundle) {
      for (const asset of Object.values(bundle)) {
        const wrapperMap = generatedWrapperMap(asset);
        if (wrapperMap) {
          asset.code += `\n//# debugId=${wrapperMap.debug_id}\n`;
          this.emitFile({
            type: "asset",
            fileName: `${asset.fileName}.map`,
            source: JSON.stringify(wrapperMap),
          });
        }
        if (
          asset.type !== "asset" ||
          !/\.worker[-.].*\.js$/.test(asset.fileName)
        )
          continue;
        const code = String(asset.source);
        const debugId = code.match(/^\/\/# debugId=([a-f0-9-]{36})$/m)?.[1];
        const map = bundle[`${asset.fileName}.map`];
        if (!debugId || map?.type !== "asset") continue;
        const sourceMap = JSON.parse(String(map.source));
        sourceMap.debug_id = debugId;
        map.source = JSON.stringify(sourceMap);
      }
    },
  },
};
const rosterPreview = {
  name: "void-drift-roster-preview",
  hooks: {
    "astro:config:setup": (options) => {
      if (
        options.command === "dev" &&
        process.env.VOID_DRIFT_SHARED_PREVIEW === "1"
      ) {
        options.updateConfig({
          vite: { define: { __ROSTER_CANDIDATE__: "true" } },
        });
      }
    },
  },
};
const browserReporting = {
  name: "void-drift-browser-reporting",
  hooks: {
    "astro:config:setup": async (options) => {
      if (options.command !== "build") return;
      const config = sentryBrowserConfig(process.env);
      if (!config) return;
      options.updateConfig({
        vite: {
          define: { __SENTRY_BROWSER_CONFIG__: JSON.stringify(config) },
          plugins: [stampEmittedWorkerMaps],
          worker: {
            plugins: () => [
              sentryVitePlugin(sentryStampOnly),
              preserveWorkerSourceMaps,
            ],
          },
        },
      });
      await sentry({
        ...sentryStampOnly,
        enabled: { client: true, server: false },
        bundleSizeOptimizations: { excludeTracing: true },
      }).hooks["astro:config:setup"]?.(options);
    },
  },
};

// https://astro.build/config
export default defineConfig({
  site: "https://void-drift-alpha.web.app",
  devToolbar: { enabled: false },
  // Preserve the existing MDX parser and rendered content during the upgrade.
  markdown: { processor: unified() },
  envDir: "../../",
  integrations: [
    svelte(),
    mdx(),
    shipCad(),
    designSystemDocs({
      examples: Object.fromEntries(
        Object.entries({
          Controls: "src/components/Controls.svelte",
          GameFieldBackdrop: "src/components/GameFieldBackdrop.svelte",
          LabEngines: "src/components/lab/LabEngines.svelte",
          LabWeaponArtwork: "src/components/lab/LabWeaponArtwork.svelte",
          LabTypographyMain: "src/components/lab/LabTypographyMain.svelte",
          InstrumentPartsExample:
            "src/components/lab/InstrumentPartsExample.svelte",
          artwork: "src/components/lab/design-system-artwork.ts",
          styles: "src/styles.css",
        }).map(([name, file]) => [name, path.resolve(file)]),
      ),
    }),
    rosterPreview,
    browserReporting,
  ],
  vite: {
    // Release preparation uploads the maps and removes them before hosting.
    build: {
      sourcemap:
        process.env.PUBLIC_SENTRY_ENABLED === "true" ? "hidden" : false,
    },
    // Verification owns a stable candidate; other local servers must not reload it.
    cacheDir: verificationPort
      ? path.resolve(
          "../../node_modules/.cache/void-drift-vite",
          verificationPort,
        )
      : undefined,
    server: {
      strictPort:
        Boolean(verificationPort) ||
        process.env.VOID_DRIFT_SHARED_PREVIEW === "1",
      ...(verificationPort && { hmr: false }),
    },
    resolve: {
      alias: {
        "@void-drift/core": path.resolve("../../packages/core/src"),
        "@void-drift/mode-a": path.resolve("../../packages/mode-a/src"),
      },
    },
    define: {
      __APP_VERSION__: JSON.stringify(rootPackage.version),
      __ROSTER_CANDIDATE__: "false",
    },
    ssr: {
      noExternal: ["@void-drift/mode-a"],
    },
  },
  server: {
    port: 4321,
    host: true,
  },
});
