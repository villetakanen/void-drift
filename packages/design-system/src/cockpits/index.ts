import advanceSvg from "./aegis-advance-mk2.svg?raw";
import daehanSvg from "./daehan.svg?raw";
import lhiSvg from "./lhi.svg?raw";

export const COCKPIT_IDS = [
  "daehan",
  "aegis",
  "aegis-advance-mk2",
  "lhi",
] as const;
export type CockpitId = (typeof COCKPIT_IDS)[number];
export interface CockpitViewBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export type CockpitFootprint =
  | { readonly kind: "circle"; readonly radius: number }
  | {
      readonly kind: "polygon";
      readonly points: readonly (readonly [number, number])[];
    };
export interface CockpitDefinition {
  readonly id: CockpitId;
  readonly name: string;
  readonly manufacturer: string;
  readonly referenceShips: readonly string[];
  readonly dimensions: { readonly length: number; readonly width: number };
  readonly viewBox: CockpitViewBox;
  readonly footprint: CockpitFootprint;
  readonly svg: string;
}

// Intersection of adjacent outward-offset edges gives the mitered stroke boundary.
function perimeter(
  points: readonly (readonly [number, number])[],
  offset = 0.175,
): CockpitFootprint {
  const edges = points.map(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    const dx = nx - x;
    const dy = ny - y;
    const length = Math.hypot(dx, dy);
    return {
      x: x + (dy / length) * offset,
      y: y - (dx / length) * offset,
      dx,
      dy,
    };
  });
  return {
    kind: "polygon",
    points: edges.map((edge, i) => {
      const previous = edges[(i + edges.length - 1) % edges.length];
      const cross = previous.dx * edge.dy - previous.dy * edge.dx;
      const t =
        ((edge.x - previous.x) * edge.dy - (edge.y - previous.y) * edge.dx) /
        cross;
      return [
        previous.x + t * previous.dx,
        previous.y + t * previous.dy,
      ] as const;
    }),
  };
}

// Sample the master's two cubic curves, then offset the closed outline by the
// painted stroke. The source path remains the single authority for the shape.
function advanceFootprint(svg: string): CockpitFootprint {
  const path = svg.match(/<clipPath\b[\s\S]*?<path\s+d="([^"]+)"/);
  if (!path) throw new Error("Advance cockpit outline missing");
  const match = path[1].match(
    /^M\s*([-\d.]+)\s+([-\d.]+)\s+c\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+l\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+c\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+z$/,
  );
  if (!match) throw new Error("Unexpected Advance cockpit outline");
  const n = match.slice(1).map(Number);
  let x = n[0],
    y = n[1];
  const points: [number, number][] = [[x, y]];
  const curve = (i: number) => {
    const [x0, y0] = [x, y];
    for (let step = 1; step <= 32; step++) {
      const t = step / 32,
        u = 1 - t;
      points.push([
        x0 +
          3 * u * u * t * n[i] +
          3 * u * t * t * n[i + 2] +
          t ** 3 * n[i + 4],
        y0 +
          3 * u * u * t * n[i + 1] +
          3 * u * t * t * n[i + 3] +
          t ** 3 * n[i + 5],
      ]);
    }
    x += n[i + 4];
    y += n[i + 5];
  };
  curve(2);
  x += n[8];
  y += n[9];
  points.push([x, y]);
  x += n[10];
  y += n[11];
  points.push([x, y]);
  curve(12);
  points.pop(); // The final curve ends at the starting point.
  // The authored outline is counter-clockwise; perimeter expects clockwise.
  // Cover curve sampling and approximated endpoint tangents in the footprint.
  return perimeter(points.reverse(), 0.18);
}

export function createCockpitCatalog(master: {
  svg: string;
  outline: readonly (readonly [number, number])[];
}) {
  const COCKPITS: Readonly<Record<CockpitId, CockpitDefinition>> = {
    daehan: {
      id: "daehan",
      name: "Daehan cockpit",
      manufacturer: "Daehan",
      referenceShips: ["Scout"],
      dimensions: { length: 12, width: 12 },
      viewBox: { x: -7.5, y: -7.5, width: 15, height: 15 },
      footprint: { kind: "circle", radius: 6.8 },
      svg: daehanSvg,
    },
    aegis: {
      id: "aegis",
      name: "Advance visor Mk.1",
      manufacturer: "Aegis",
      referenceShips: ["XF-1"],
      dimensions: { length: 17, width: 6 },
      viewBox: { x: -4, y: -9.5, width: 8, height: 19 },
      // Core's authored polygon runs opposite to the perimeter helper.
      footprint: perimeter([...master.outline].reverse()),
      svg: master.svg,
    },
    "aegis-advance-mk2": {
      id: "aegis-advance-mk2",
      name: "Aegis/Advance Mk.2",
      manufacturer: "Aegis",
      referenceShips: [],
      dimensions: { length: 17, width: 6 },
      viewBox: { x: -4, y: -9.5, width: 8, height: 19 },
      footprint: advanceFootprint(advanceSvg),
      svg: advanceSvg,
    },
    lhi: {
      id: "lhi",
      name: "LHI cockpit",
      manufacturer: "LHI",
      referenceShips: ["Wasp", "Fiddler"],
      dimensions: { length: 19.5, width: 6 },
      viewBox: { x: -4, y: -10.5, width: 8, height: 21 },
      footprint: perimeter([
        [0, -9.75],
        [3, -3.75],
        [3, 5.25],
        [0, 9.75],
        [-3, 5.25],
        [-3, -3.75],
      ]),
      svg: lhiSvg,
    },
  };
  const COCKPIT_LIST: readonly CockpitDefinition[] = COCKPIT_IDS.map(
    (id) => COCKPITS[id],
  );
  function getCockpit(id: CockpitId): CockpitDefinition {
    return COCKPITS[id];
  }
  return {
    COCKPITS,
    COCKPIT_LIST,
    getCockpit,
    toCockpitSvgStamp: (
      id: CockpitId,
      options?: { x?: number; y?: number; instanceId?: string },
    ) => toCockpitSvgStamp(getCockpit(id), options),
  };
}
export function isCockpitId(value: string): value is CockpitId {
  return (COCKPIT_IDS as readonly string[]).includes(value);
}
export interface CockpitSvgStamp {
  readonly id: CockpitId;
  readonly instanceId: string;
  readonly defs: string;
  readonly body: string;
  readonly group: string;
  readonly viewBox: CockpitViewBox;
}
let sequence = 0;
/**
 * Automatic IDs are unique per module instance; pass distinct instanceIds when
 * merging fragments from separate processes. Scopes authored id="...",
 * url(#...) and href="#..." references.
 */
function toCockpitSvgStamp(
  cockpit: CockpitDefinition,
  options: { x?: number; y?: number; instanceId?: string } = {},
): CockpitSvgStamp {
  const { id } = cockpit;
  const prefix = (options.instanceId ?? `cockpit-${id}`).replace(
    /[^a-zA-Z0-9_-]/g,
    "-",
  );
  const instanceId = `stamp-${prefix}-${++sequence}`;
  const defsMatch = cockpit.svg.match(/<defs\b[^>]*>([\s\S]*?)<\/defs>/);
  if (!defsMatch) throw new Error(`Cockpit ${id} has no definitions`);
  let defs = defsMatch[1];
  let body = cockpit.svg
    .replace(/^[\s\S]*?<svg\b[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(/<defs\b[^>]*>[\s\S]*?<\/defs>/, "")
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();
  const ids = [...defs.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  for (const oldId of ids) {
    const newId = `${instanceId}-${oldId}`;
    defs = defs.replaceAll(`id="${oldId}"`, `id="${newId}"`);
    for (const ref of [`url(#${oldId})`, `href="#${oldId}"`]) {
      const replacement = ref.replace(`#${oldId}`, `#${newId}`);
      defs = defs.replaceAll(ref, replacement);
      body = body.replaceAll(ref, replacement);
    }
  }
  const x = options.x ?? 0;
  const y = options.y ?? 0;
  if (!Number.isFinite(x) || !Number.isFinite(y))
    throw new RangeError("Cockpit position must be finite");
  const group = `<g data-cockpit="${id}" transform="translate(${x} ${y})">${body}</g>`;
  return {
    id,
    instanceId,
    defs: defs.trim(),
    body,
    group,
    viewBox: cockpit.viewBox,
  };
}
