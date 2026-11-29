/** @returns {import("astro").AstroIntegration} */
export default function shipCad() {
  return {
    name: "@void-drift/ship-cad",
    hooks: {
      "astro:config:setup": ({ injectRoute }) => {
        injectRoute({
          pattern: "/lab/ship-cad",
          entrypoint: new URL("./ship-cad.astro", import.meta.url),
        });
      },
    },
  };
}
