import svg from "../../assets/ships/aegis.svg?raw";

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
