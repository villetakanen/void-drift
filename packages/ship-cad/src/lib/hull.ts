import { shipColors } from "./colormaps";
import {
  DEFAULT_SHOULDER_WIDTH,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  type HullFace,
  heightSchema,
  SHOULDER_MAX,
  SHOULDER_MIN,
  SHOULDER_Y,
  shoulderWidthSchema,
} from "./hull-schema";

export {
  DEFAULT_HEIGHT,
  DEFAULT_SHOULDER_WIDTH,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  type HullFace,
  SHOULDER_MAX,
  SHOULDER_MIN,
  SHOULDER_Y,
  type Vertex,
} from "./hull-schema";

// Unit vector pointing port, forward and above (normalized from -2, -1, 2).
const light = { x: -2 / 3, y: -1 / 3, z: 2 / 3 };

function shadeFace(
  side: HullFace["side"],
  vertices: HullFace["vertices"],
): HullFace {
  const [a, b, c] = vertices;
  const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
  const nx = ab.y * ac.z - ab.z * ac.y;
  const ny = ab.z * ac.x - ab.x * ac.z;
  const nz = ab.x * ac.y - ab.y * ac.x;
  const dot =
    (nx * light.x + ny * light.y + nz * light.z) / Math.hypot(nx, ny, nz);

  // Subtract the flat normal's dot product so the baseline is the middle step.
  const last = shipColors.length - 1;
  const middle = last / 2;
  const shade = Math.min(
    last,
    Math.max(0, Math.round(middle - middle * (dot - light.z))),
  );
  return { side, vertices, shade, color: shipColors[shade] };
}

export function clampShoulderWidth(width: number): number {
  const finite = shoulderWidthSchema.finite().safeParse(width);
  if (finite.success) return finite.data;
  // Reject non-finite input rather than letting NaN enter geometry.
  if (!Number.isFinite(width))
    throw new RangeError("Shoulder width must be finite");
  return Math.min(SHOULDER_MAX, Math.max(SHOULDER_MIN, width));
}

export function clampSpineHeight(height: number): number {
  if (!Number.isFinite(height)) throw new RangeError("Height must be finite");
  const clamped = Math.min(HEIGHT_MAX, Math.max(HEIGHT_MIN, height));
  const snapped = Math.round(clamped / HEIGHT_STEP) * HEIGHT_STEP;
  return heightSchema.parse(snapped === 0 ? 0 : snapped);
}

export function screenToCad(
  offsetX: number,
  offsetY: number,
  width: number,
  height: number,
  scale: number,
): { x: number; y: number } {
  if (
    ![offsetX, offsetY, width, height, scale].every(Number.isFinite) ||
    scale <= 0
  ) {
    throw new RangeError(
      "Coordinates and scale must be finite and scale positive",
    );
  }
  const x = (offsetX - width / 2) / scale;
  const y = (offsetY - height / 2) / scale;
  return { x: x === 0 ? 0 : x, y: y === 0 ? 0 : y };
}

// Ordered around the perimeter; only the paired shoulders depend on width.
export function hullOutline(shoulderWidth: number): { x: number; y: number }[] {
  const width = shoulderWidthSchema.parse(shoulderWidth);
  return [
    { x: 0, y: -24 },
    { x: -width, y: SHOULDER_Y },
    { x: -7, y: 13 },
    { x: -4, y: 13 },
    { x: -4, y: 20 },
    { x: 0, y: 20 },
    { x: 4, y: 20 },
    { x: 4, y: 13 },
    { x: 7, y: 13 },
    { x: width, y: SHOULDER_Y },
  ];
}

export function hullFaces(
  height: number,
  shoulderWidth = DEFAULT_SHOULDER_WIDTH,
): HullFace[] {
  const ridge = { x: 0, y: SHOULDER_Y, z: heightSchema.parse(height) };
  const outline = hullOutline(shoulderWidth).map((point) => ({
    ...point,
    z: 0,
  }));
  // Reverse each perimeter edge to give the shared fan +z winding.
  return outline.map((point, index) =>
    shadeFace(index < outline.length / 2 ? "port" : "starboard", [
      ridge,
      outline[(index + 1) % outline.length],
      point,
    ]),
  );
}
