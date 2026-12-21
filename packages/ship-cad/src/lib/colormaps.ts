import { parseFacetShadeRamps } from "@void-drift/design-system/facet-shade-ramps";
import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";

// Design System stops run darkest to lightest; CAD steps run in reverse.
const ramps = parseFacetShadeRamps(css);
export const rampStops = ramps[0].shades.map((shade) => shade.label).reverse();

function colors(id: (typeof ramps)[number]["id"]): string[] {
  const ramp = ramps.find((entry) => entry.id === id);
  if (!ramp) throw new Error(`Missing facet shade ramp: ${id}`);
  return ramp.shades.map((shade) => shade.value).reverse();
}

export const shipColors = colors("ship");
export const colormaps = {
  ship: { label: "Ship", colors: shipColors },
  weapon: { label: "Weapon", colors: colors("weapon") },
  equipment: { label: "Equipment", colors: colors("equipment") },
  "adv-mk2": { label: "ADVmk.2", colors: colors("adv-mk2") },
  chrome: { label: "Chrome", colors: colors("chrome") },
} as const;
