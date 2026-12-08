import { parseAllFacetShadeRamps } from "../facet-shade-ramps";
import css from "../styles/facet-shade-ramps.css?raw";

/** Canvas mirror of the canonical legacy ship CSS tokens in styles/facet-shade-ramps.css. */
export const LEGACY_SHIP_SHADES = {
  "01": "#264d6b",
  "05": "#264d6b",
  "10": "#365d79",
  "20": "#365d79",
  "30": "#437e99",
  "40": "#437e99",
  "50": "#6193a9",
  "60": "#6193a9",
  "70": "#83c7d0",
  "80": "#83c7d0",
  "95": "#c8f4f0",
} as const;

/** A named stop on a facet shade ramp, darkest first. */
export type FacetStop = keyof typeof LEGACY_SHIP_SHADES;

/** A facet shade ramp authored in styles/facet-shade-ramps.css. */
export type FacetRamp =
  | "ship"
  | "weapon"
  | "equipment"
  | "adv-mk2"
  | "chrome"
  | "legacy-ship";

/**
 * Every authored ramp, derived from styles/facet-shade-ramps.css so that no
 * second copy of a value exists. Values are the authored colour literals.
 */
export const FACET_RAMPS = Object.fromEntries(
  parseAllFacetShadeRamps(css).map((ramp) => [
    ramp.id,
    Object.fromEntries(ramp.shades.map(({ label, value }) => [label, value])),
  ]),
) as Record<FacetRamp, Record<FacetStop, string>>;

/** The authored colour of a named ramp at a named stop. */
export function facetRampColor(ramp: FacetRamp, stop: FacetStop): string {
  const color = FACET_RAMPS[ramp]?.[stop];
  if (!color) throw new Error(`Unknown facet shade ${ramp} ${stop}.`);
  return color;
}
