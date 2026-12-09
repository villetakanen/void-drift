import {
  type BuildMount,
  drawNonEngineFitting,
  ENGINE_ACCENT,
  ENGINE_ART,
  FIGHTER,
  PARTS,
  type PartId,
  PartIdSchema,
  slotAccepts,
} from "@void-drift/mode-a";
import { MK2_ART } from "./mk2-experiment";

/**
 * Where the Mk.2's three mirrored slot pairs sit, in ship-local hull units:
 * +x forward, +y starboard, origin as the Fighter's (nose at x 48). Offsets
 * `...Y` are the distance out from the centreline, port is its negative.
 */
export interface Mk2Slots {
  sideX: number;
  sideY: number;
  /** Degrees; the port engine turns by this, the starboard one by its negative. */
  sideAngle: number;
  /** One linked engine choice for both side slots. */
  engine: PartId;
  aftX: number;
  aftY: number;
  aftLeft: PartId | null;
  aftRight: PartId | null;
  hullX: number;
  hullY: number;
  hullLeft: PartId | null;
  hullRight: PartId | null;
  /** Aft parts drawn beneath the hull; the Fighter draws them above. */
  aftBeneath: boolean;
}

/**
 * The Fighter's slots, which the Mk.2 keeps: `FIGHTER` for the side and hull
 * pairs, `buildMounts` in the game's build-renderer for the aft pair (x -22 plus the +5 the game adds to Fighter aft mounts,
 * 5 out), and `starterLoadout("fighter")` for the parts.
 */
export const FIGHTER_SLOTS: Mk2Slots = {
  sideX: FIGHTER.sideX,
  sideY: FIGHTER.arm,
  sideAngle: Math.round((FIGHTER.angle * 180) / Math.PI),
  engine: "ion",
  aftX: -17,
  aftY: 5,
  aftLeft: "ion",
  aftRight: "ion",
  hullX: FIGHTER.hullMounts[1][0],
  hullY: FIGHTER.hullMounts[1][1],
  hullLeft: "battery",
  hullRight: null,
  aftBeneath: false,
};

/** Selected in 02.7, with the parts fitted when it was selected. */
export const SELECTED_SLOTS: Mk2Slots = {
  sideX: -13.5,
  sideY: 15.5,
  sideAngle: 26,
  engine: "ion",
  aftX: -14,
  aftY: 6,
  aftLeft: "ion-point-defence",
  aftRight: "ion",
  hullX: 12,
  hullY: 10.5,
  hullLeft: "light-ion-cannon",
  hullRight: "drone-launcher",
  aftBeneath: false,
};

function mount(
  key: string,
  group: BuildMount["group"],
  x: number,
  y: number,
  angle: number,
  part: PartId | null,
): BuildMount {
  return {
    key,
    type:
      group === "side"
        ? "engine"
        : group === "hull"
          ? "equipment"
          : "universal",
    label: key,
    x,
    y,
    angle,
    part,
    group,
    index: 0,
    width: group === "side" ? 14 : 11,
    height: 9,
    // The Fighter draws side and hull-mount parts beneath its hull.
    underHull: group !== "aft",
  };
}

/** The six mounts in the game's order: side, hull, aft; port before starboard. */
export function mk2Mounts(slots: Mk2Slots): BuildMount[] {
  const angle = (slots.sideAngle * Math.PI) / 180;
  return [
    mount("left", "side", slots.sideX, -slots.sideY, angle, slots.engine),
    mount("right", "side", slots.sideX, slots.sideY, -angle, slots.engine),
    mount("hull-0", "hull", slots.hullX, -slots.hullY, 0, slots.hullLeft),
    mount("hull-1", "hull", slots.hullX, slots.hullY, 0, slots.hullRight),
    mount("aft-0", "aft", slots.aftX, -slots.aftY, 0, slots.aftLeft),
    mount("aft-1", "aft", slots.aftX, slots.aftY, 0, slots.aftRight),
  ];
}

/** Side engines the Fighter can fit, from the precedent. */
export const SIDE_ENGINES = [
  { id: "ion", label: "Light ion" },
  { id: "heavy-ion", label: "Heavy ion" },
  { id: "fusion", label: "Fission" },
] as const;

const option = (id: PartId) => ({ id, label: PARTS[id].name });
/** Aft slots are universal in the game; these are the precedent's choices. */
export const AFT_PARTS: readonly { id: PartId | ""; label: string }[] = [
  { id: "", label: "Empty" },
  { id: "ion", label: "Light ion engine" },
  { id: "drone-launcher", label: "Drone Launcher" },
  { id: "ion-point-defence", label: "Ion point defence" },
  { id: "light-ion-cannon", label: "Light Ion Cannon" },
  { id: "plasma-rifle", label: "Plasma rifle" },
];
/** Hull mounts are equipment slots: everything the game accepts there but engines. */
export const HULL_PARTS: readonly { id: PartId | ""; label: string }[] = [
  { id: "", label: "Empty" },
  ...PartIdSchema.options
    .filter((id) => slotAccepts("equipment", PARTS[id].category))
    .map(option),
];

/** One fitted part at its mount, in the game's own artwork. */
export function drawMk2Part(ctx: CanvasRenderingContext2D, m: BuildMount) {
  if (!m.part) return;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.angle);
  if (PARTS[m.part].category === "E") {
    // Pose 1 to port, 2 to starboard, 3 for a straight aft engine.
    const pose = m.key === "left" ? 1 : m.key === "right" ? 2 : 3;
    ctx.translate(PARTS[m.part].mount, 0);
    for (const face of ENGINE_ART[m.part][pose]) {
      ctx.fillStyle =
        face.color === "currentColor"
          ? m.part === "fusion"
            ? ENGINE_ACCENT.fusion
            : ENGINE_ACCENT.plasma
          : face.color;
      ctx.beginPath();
      face.points.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
    }
  } else drawNonEngineFitting(ctx, m);
  ctx.restore();
}

/** Rasterises the hull artwork once. Never call per frame. */
export function loadMk2Hull(): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const raster = document.createElement("canvas");
      raster.width = Math.ceil(MK2_ART.width * MK2_ART.pixelsPerUnit);
      raster.height = Math.ceil(MK2_ART.length * MK2_ART.pixelsPerUnit);
      raster
        .getContext("2d")
        ?.drawImage(image, 0, 0, raster.width, raster.height);
      resolve(raster);
    };
    image.onerror = () => reject(new Error(`Could not load ${MK2_ART.src}`));
    image.src = MK2_ART.src;
  });
}

/** The artwork in ship-local units: a quarter turn about the nose at x 48. */
export function drawMk2Hull(
  ctx: CanvasRenderingContext2D,
  raster: HTMLCanvasElement,
) {
  ctx.save();
  ctx.translate(MK2_ART.nose, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(raster, MK2_ART.left, 0, MK2_ART.width, MK2_ART.length);
  ctx.restore();
}

/** Hull and parts in the Fighter's layer order. */
export function drawMk2Ship(
  ctx: CanvasRenderingContext2D,
  slots: Mk2Slots,
  raster: HTMLCanvasElement | null,
  options: { hull?: boolean } = {},
) {
  const { hull = true } = options;
  const mounts = mk2Mounts(slots);
  const beneath = (m: BuildMount) => m.group !== "aft" || slots.aftBeneath;
  for (const m of mounts) if (beneath(m)) drawMk2Part(ctx, m);
  if (hull && raster) drawMk2Hull(ctx, raster);
  for (const m of mounts) if (!beneath(m)) drawMk2Part(ctx, m);
}
