import { fileURLToPath } from "node:url";

// Host examples are explicit composition inputs, not dependencies on the shell.
export default function designSystemDocs({ examples }) {
  const local = (file) => fileURLToPath(new URL(file, import.meta.url));
  const pages = [
    "actions.astro",
    "choices.astro",
    "component-frame.mdx",
    "documents-grid.mdx",
    "engines.astro",
    "flight-controls.astro",
    "game-field-backdrop.astro",
    "index.mdx",
    "initials.mdx",
    "instrument-parts.mdx",
    "page-header.mdx",
    "parts.astro",
    "slider.astro",
    "tabs.astro",
    "toolbar.mdx",
    "tray.mdx",
    "weapons.astro",
  ];
  return {
    name: "@void-drift/design-system-docs",
    hooks: {
      "astro:config:setup": ({ injectRoute, updateConfig }) => {
        for (const page of pages) {
          const name = page.replace(/\.(astro|mdx)$/, "");
          injectRoute({
            pattern: name === "index" ? "/lab/ds" : `/lab/ds/${name}`,
            entrypoint: new URL(
              page.endsWith(".mdx")
                ? `./routes/ds-${name}.astro`
                : `./pages/ds/${page}`,
              import.meta.url,
            ),
          });
        }
        for (const page of [
          "tokens.astro",
          "typography.astro",
          "surfaces.mdx",
          "logomark.astro",
        ]) {
          injectRoute({
            pattern: `/lab/${page.replace(/\.(astro|mdx)$/, "")}`,
            entrypoint: new URL(
              page.endsWith(".mdx")
                ? `./routes/${page.replace(/\.mdx$/, "")}.astro`
                : `./pages/${page}`,
              import.meta.url,
            ),
          });
        }
        updateConfig({
          vite: {
            resolve: {
              alias: [
                {
                  find: "@ds-docs/layout",
                  replacement: local("./layouts/DesignSystemLayout.astro"),
                },
                {
                  find: "@ds-docs/catalog-component",
                  replacement: local("./components/DesignSystemCatalog.astro"),
                },
                ...[
                  "ComponentFrame",
                  "LabPageHeader",
                  "LabSlider",
                  "LabTokens",
                  "LabActions",
                  "LabChoices",
                  "LabTabs",
                  "LabToolbar",
                  "LabSurfaces",
                ].map((name) => ({
                  find: `@ds-docs/${name}`,
                  replacement: local(`./components/${name}.svelte`),
                })),
                ...Object.entries(examples).map(([name, replacement]) => ({
                  find: `@ds-host/${name}`,
                  replacement,
                })),
              ],
            },
          },
        });
      },
    },
  };
}
