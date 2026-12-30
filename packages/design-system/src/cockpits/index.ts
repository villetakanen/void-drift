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
  offset = 0.11375,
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

export function createCockpitCatalog(master: {
  svg: string;
  outline: readonly (readonly [number, number])[];
  mk2: { svg: string; footprintInput: readonly (readonly [number, number])[] };
}) {
  const COCKPITS: Readonly<Record<CockpitId, CockpitDefinition>> = {
    daehan: {
      id: "daehan",
      name: "Daehan cockpit",
      manufacturer: "Daehan",
      referenceShips: ["Scout"],
      dimensions: { length: 7.8, width: 7.8 },
      viewBox: { x: -4.875, y: -4.875, width: 9.75, height: 9.75 },
      footprint: { kind: "circle", radius: 4.42 },
      svg: daehanSvg,
    },
    aegis: {
      id: "aegis",
      name: "Advance visor Mk.1",
      manufacturer: "Aegis",
      referenceShips: ["XF-1"],
      dimensions: { length: 11.05, width: 3.9 },
      viewBox: { x: -2.6, y: -6.175, width: 5.2, height: 12.35 },
      // Core's authored polygon runs opposite to the perimeter helper.
      footprint: perimeter([...master.outline].reverse()),
      svg: master.svg,
    },
    "aegis-advance-mk2": {
      id: "aegis-advance-mk2",
      name: "Aegis/Advance Mk.2",
      manufacturer: "Aegis",
      referenceShips: [],
      dimensions: { length: 11.05, width: 3.9 },
      viewBox: { x: -2.6, y: -6.175, width: 5.2, height: 12.35 },
      footprint: perimeter(master.mk2.footprintInput, 0.117),
      svg: master.mk2.svg,
    },
    lhi: {
      id: "lhi",
      name: "LHI cockpit",
      manufacturer: "LHI",
      referenceShips: ["Wasp", "Fiddler"],
      dimensions: { length: 12.675, width: 3.9 },
      viewBox: { x: -2.6, y: -6.825, width: 5.2, height: 13.65 },
      footprint: perimeter([
        [0, -6.3375],
        [1.95, -2.4375],
        [1.95, 3.4125],
        [0, 6.3375],
        [-1.95, 3.4125],
        [-1.95, -2.4375],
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
