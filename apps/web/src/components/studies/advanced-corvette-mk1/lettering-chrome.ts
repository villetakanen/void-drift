import {
  type FacetStop,
  facetRampColor,
} from "@void-drift/design-system/canvas";
import medium from "./pivot-medium.svg.txt?raw";

// Authored hull fills map to chrome two stops lighter than their material.
const chromeByHull: Record<string, FacetStop> = {
  "oklch(23% 0.054 284)": "30",
  "oklch(32% 0.072 272)": "40",
  "oklch(41% 0.085 260)": "50",
  "oklch(50% 0.090 248)": "60",
  "oklch(59% 0.078 226)": "70",
  "oklch(68% 0.068 195)": "80",
  "lch(14.8% 4.3 258.6)": "30",
  "lch(22.1% 4.6 259.2)": "50",
  "lch(29.4% 4.9 259.8)": "70",
  "lch(33.0% 5.0 260.1)": "80",
};

let facets: { path: Path2D; chrome: string }[] | undefined;

/** Draw outlined lettering in the bow-up, unshifted ShipCAD coordinates. */
export function drawChrome(
  ctx: CanvasRenderingContext2D,
  paint: (ctx: CanvasRenderingContext2D) => void,
): void {
  facets ??= Array.from(
    medium.matchAll(/<path\s+[^>]*d="([^"]+)"[^>]*fill="([^"]+)"[^>]*\/>/g),
    (match) => {
      const chrome = chromeByHull[match[2]];
      if (!chrome) throw new Error(`Unknown Corvette hull fill: ${match[2]}`);
      return {
        path: new Path2D(match[1]),
        chrome: facetRampColor("chrome", chrome),
      };
    },
  );

  // Match drawHull's paint order so later facets replace lettering on covered
  // facets. Each clip is installed before paint applies its text transforms.
  for (const facet of facets) {
    ctx.save();
    try {
      ctx.clip(facet.path);
      ctx.fillStyle = facet.chrome;
      paint(ctx);
    } finally {
      ctx.restore();
    }
  }
}
