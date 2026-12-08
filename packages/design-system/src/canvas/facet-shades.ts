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

/**
 * Canvas mirror of the `weapon` and `adv-mk2` ramps authored in
 * styles/facet-shade-ramps.css, which is canonical. A design-system test
 * detects drift between the two.
 */
export const FACET_RAMPS = {
  weapon: {
    "01": "lch(7.5% 4.0 258.0)",
    "05": "lch(11.1% 4.2 258.3)",
    "10": "lch(14.8% 4.3 258.6)",
    "20": "lch(18.5% 4.5 258.9)",
    "30": "lch(22.1% 4.6 259.2)",
    "40": "lch(25.8% 4.8 259.5)",
    "50": "lch(29.4% 4.9 259.8)",
    "60": "lch(33.0% 5.0 260.1)",
    "70": "lch(36.7% 5.2 260.4)",
    "80": "lch(40.4% 5.3 260.7)",
    "95": "lch(44.0% 5.5 261.0)",
  },
  "adv-mk2": {
    "01": "oklch(5% 0.015 304)",
    "05": "oklch(14% 0.034 294)",
    "10": "oklch(23% 0.054 284)",
    "20": "oklch(32% 0.072 272)",
    "30": "oklch(41% 0.085 260)",
    "40": "oklch(50% 0.090 248)",
    "50": "oklch(59% 0.078 226)",
    "60": "oklch(68% 0.068 195)",
    "70": "oklch(77% 0.062 162)",
    "80": "oklch(86% 0.050 125)",
    "95": "oklch(95% 0.032 98)",
  },
} as const satisfies Record<string, Record<FacetStop, string>>;

export type FacetRamp = keyof typeof FACET_RAMPS;

/** The mirrored colour of a named ramp at a named stop. */
export function facetRampColor(ramp: FacetRamp, stop: FacetStop): string {
  return FACET_RAMPS[ramp][stop];
}
