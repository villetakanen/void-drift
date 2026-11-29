import launcher from "../../../../../packages/mode-a/src/lib/art/weapons/drone-launcher.svg?raw";
import master from "../../../../../packages/mode-a/src/lib/art/weapons/plasma-rifle.svg?raw";

const files = import.meta.glob(
  "../../../../../packages/mode-a/src/lib/art/engines/*.svg",
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;
export const masters = Object.fromEntries(
  Object.values(files).map((svg) => [
    svg.match(/data-part="([^"]+)"/)?.[1] ?? "",
    svg,
  ]),
);
export { launcher, master };
