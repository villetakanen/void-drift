/** @returns {import("astro").AstroIntegration} */
export default function shipCad() {
  return {
    name: "@void-drift/ship-cad",
    hooks: {
      "astro:config:setup": ({ command, injectRoute }) => {
        if (command === "dev") {
          injectRoute({
            pattern: "/lab/ship-cad-selection-fixture",
            entrypoint: new URL("./ship-cad.astro", import.meta.url),
          });
        }
        injectRoute({
          pattern: "/lab/ship-cad",
          entrypoint: new URL("./ship-cad.astro", import.meta.url),
        });
      },
    },
  };
}
