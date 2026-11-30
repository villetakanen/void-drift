// Host examples are explicit composition inputs, not dependencies on the shell.
export default function designSystemDocs({ examples }) {
  return {
    name: "@void-drift/design-system-docs",
    hooks: {
      "astro:config:setup": ({ injectRoute, updateConfig }) => {
        injectRoute({
          pattern: "/lab/ds/[...slug]",
          entrypoint: new URL("./routes/design-system.astro", import.meta.url),
        });
        updateConfig({
          vite: {
            resolve: {
              alias: Object.entries(examples).map(([name, replacement]) => ({
                find: `@ds-host/${name}`,
                replacement,
              })),
            },
          },
        });
      },
    },
  };
}
