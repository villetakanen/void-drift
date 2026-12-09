import svg from "../../assets/ships/aegis.svg?raw";
import mk2Svg from "../../assets/ships/aegis-advance-mk2.svg?raw";

// The master is a closed polygon of absolute M/L commands in bow-up units.
// Reject other SVG path syntax rather than silently rendering a different shape.
function outlineFromSvg(
  source: string,
): readonly (readonly [number, number])[] {
  const path = source.match(
    /<path\s+id="cockpit-aegis-outline"\s+d="([^"]+)"\s*\/>/,
  );
  if (!path) throw new Error("Aegis visor outline missing");
  const number = "[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?";
  const pair = `${number}\\s+${number}`;
  if (!new RegExp(`^M\\s+${pair}(?:\\s+L\\s+${pair}){2,}\\s+Z$`).test(path[1]))
    throw new Error("Aegis visor outline must be a closed M/L polygon");
  const values = path[1].match(new RegExp(number, "g"))?.map(Number) ?? [];
  if (!values.every(Number.isFinite))
    throw new Error("Invalid Aegis visor coordinate");
  return Array.from(
    { length: values.length / 2 },
    (_, i) => [values[i * 2], values[i * 2 + 1]] as const,
  );
}

/** Standalone SVG and its authored centerline polygon, in bow-up ship units. */
export const AEGIS_VISOR_SVG = svg;
export const AEGIS_VISOR_OUTLINE = outlineFromSvg(svg);

type Point = readonly [number, number];
type Mk2Segment =
  | {
      readonly kind: "cubic";
      readonly control1: Point;
      readonly control2: Point;
      readonly end: Point;
    }
  | { readonly kind: "line"; readonly end: Point };

// Read the deliberately constrained authored relative c/l path once at module load.
function mk2Outline(source: string): {
  start: Point;
  segments: readonly Mk2Segment[];
} {
  const path = source.match(
    /<path\s+id="cockpit-aegis-advance-mk2-outline"\s+d="([^"]+)"\s*\/>/,
  );
  if (!path) throw new Error("Advance Mk.2 outline missing");
  const number = "[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?";
  const pair = `${number}\\s+${number}`;
  if (
    !new RegExp(
      `^M\\s+${pair}\\s+c\\s+${pair}\\s+${pair}\\s+${pair}\\s+l\\s+${pair}\\s+${pair}\\s+c\\s+${pair}\\s+${pair}\\s+${pair}\\s+z$`,
    ).test(path[1])
  )
    throw new Error("Unexpected Advance Mk.2 outline");
  const n = path[1].match(new RegExp(number, "g"))?.map(Number) ?? [];
  if (!n.every(Number.isFinite))
    throw new Error("Invalid Advance Mk.2 coordinate");
  return {
    start: [n[0], n[1]],
    segments: [
      {
        kind: "cubic",
        control1: [n[2], n[3]],
        control2: [n[4], n[5]],
        end: [n[6], n[7]],
      },
      { kind: "line", end: [n[8], n[9]] },
      { kind: "line", end: [n[10], n[11]] },
      {
        kind: "cubic",
        control1: [n[12], n[13]],
        control2: [n[14], n[15]],
        end: [n[16], n[17]],
      },
    ],
  };
}

/** Standalone master and closed outline in bow-up units (-y forward, +x starboard).
 * Segment control points and endpoints are SVG-native offsets relative to the
 * segment's start; close the final endpoint to start as in the authored path.
 */
export const AEGIS_VISOR_MK2_SVG = mk2Svg;
export const AEGIS_VISOR_MK2_OUTLINE = mk2Outline(mk2Svg);

/** Clockwise sampled centerline for the catalog's painted-perimeter offset. */
export const AEGIS_VISOR_MK2_FOOTPRINT_INPUT: readonly Point[] = (() => {
  let [x, y] = AEGIS_VISOR_MK2_OUTLINE.start;
  const points: Point[] = [[x, y]];
  for (const segment of AEGIS_VISOR_MK2_OUTLINE.segments) {
    if (segment.kind === "cubic") {
      const [x0, y0] = [x, y];
      for (let step = 1; step <= 32; step++) {
        const t = step / 32,
          u = 1 - t;
        points.push([
          x0 +
            3 * u * u * t * segment.control1[0] +
            3 * u * t * t * segment.control2[0] +
            t ** 3 * segment.end[0],
          y0 +
            3 * u * u * t * segment.control1[1] +
            3 * u * t * t * segment.control2[1] +
            t ** 3 * segment.end[1],
        ]);
      }
    }
    x += segment.end[0];
    y += segment.end[1];
    if (segment.kind === "line") points.push([x, y]);
  }
  points.pop(); // The final curve ends at the starting point.
  return points.reverse();
})();
