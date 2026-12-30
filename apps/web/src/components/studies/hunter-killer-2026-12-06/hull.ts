import { parseFacetShadeRamps } from "@void-drift/design-system/facet-shade-ramps";
import css from "@void-drift/design-system/styles/facet-shade-ramps.css?raw";
import {
  type BuildMount,
  drawNonEngineFitting,
  ENGINE_ACCENT,
  ENGINE_ART,
  FIGHTER,
  PARTS,
  type PartId,
} from "@void-drift/mode-a";
import { HUNTER_KILLER_DRAFT as DRAFT } from "./draft";

const ramps = Object.fromEntries(
  parseFacetShadeRamps(css).map((ramp) => [
    ramp.id,
    ramp.shades.map((shade) => shade.value),
  ]),
);
/** Selected in 02.1: ADVmk.2 hull two stops lighter than the draft. */
const HULL_SHIFT = 2;
/** Selected in 02.1: the draft drawn as wide as the Fighter's hull. */
const K = (2 * FIGHTER.width) / DRAFT.width;
/** Ship-local +x is forward; the origin is the middle of the draft's length. */
const MID = (DRAFT.bow + DRAFT.stern) / 2;
export const BOW = (MID - DRAFT.bow) * K;

export interface SlotPlacement {
  sideX: number;
  sideY: number;
  sideAngle: number;
  engine: PartId;
  aftX: number;
  aftY: number;
  aftLeft: PartId | null;
  aftRight: PartId | null;
  aftBeneath: boolean;
}
/** Selected in 02.2. */
export const SELECTED_SLOTS: SlotPlacement = {
  sideX: -12.025,
  sideY: 7.475,
  sideAngle: 30,
  engine: "fusion",
  aftX: -8.125,
  aftY: 4.225,
  aftLeft: "ion-point-defence",
  aftRight: "drone-launcher",
  aftBeneath: false,
};

/**
 * Selected in 02.3, forward pair first. The angle runs from aft towards
 * outboard: 0° pushes the bow aft, 90° sideways.
 */
export const SELECTED_STABILIZERS = [
  { x: 10.075, y: 2.6, angle: 68 },
  { x: 6.5, y: 3.9, angle: 68 },
];

/** Selected in 02.4: Light ion side engines sit further forward, angled wider. */
export const LIGHT_ION_SIDE = { sideX: -9.425, sideY: 7.15, sideAngle: 35 };
/** The selected slots with one of the side engines fitted. */
export function slotsFor(engine: PartId): SlotPlacement {
  return {
    ...SELECTED_SLOTS,
    ...(engine === "ion" ? LIGHT_ION_SIDE : {}),
    engine,
  };
}

function mount(
  key: string,
  group: "side" | "aft",
  x: number,
  y: number,
  angle: number,
  part: PartId | null,
): BuildMount {
  return {
    key,
    type: group === "side" ? "engine" : "weapon",
    label: key,
    x,
    y,
    angle,
    part,
    group,
    index: 0,
    width: group === "side" ? 9.1 : 7.15,
    height: 5.85,
  };
}
export function slotMounts(slots: SlotPlacement): BuildMount[] {
  const angle = (slots.sideAngle * Math.PI) / 180;
  return [
    mount("left", "side", slots.sideX, -slots.sideY, angle, slots.engine),
    mount("right", "side", slots.sideX, slots.sideY, -angle, slots.engine),
    mount("aft-0", "aft", slots.aftX, -slots.aftY, 0, slots.aftLeft),
    mount("aft-1", "aft", slots.aftX, slots.aftY, 0, slots.aftRight),
  ];
}

/** A ramp and a shift of every face's shade stop, per mesh group. */
export interface HullColouring {
  /** Hull and spine meshes. */
  hull: readonly [ramp: string, shift: number];
  /** The planes beneath the hull and the two wedges. */
  dark: readonly [ramp: string, shift: number];
}
/** Selected in 02.1 (hull) and 02.5 (dark meshes stay gunmetal). */
export const SELECTED_COLOURING: HullColouring = {
  hull: ["adv-mk2", HULL_SHIFT],
  dark: ["weapon", 0],
};

/** The draft in ship-local units at the selected size. */
export function drawHull(
  ctx: CanvasRenderingContext2D,
  colouring: HullColouring = SELECTED_COLOURING,
) {
  ctx.save();
  // CAD (x, y), bow towards -y, to ship-local (+x forward, +y starboard).
  ctx.transform(0, K, -K, 0, MID * K, 0);
  for (const mesh of DRAFT.meshes) {
    const [ramp, shift] =
      mesh.colormap === "weapon" ? colouring.dark : colouring.hull;
    for (const face of mesh.faces) {
      ctx.fillStyle = ramps[ramp][Math.max(0, Math.min(10, face.stop + shift))];
      ctx.beginPath();
      for (const tri of face.tris) {
        ctx.moveTo(tri[0], tri[1]);
        ctx.lineTo(tri[2], tri[3]);
        ctx.lineTo(tri[4], tri[5]);
        ctx.closePath();
      }
      ctx.fill();
    }
  }
  ctx.restore();
}

/** One fitted part at its mount, in the game's own artwork. */
export function drawPart(ctx: CanvasRenderingContext2D, m: BuildMount) {
  if (!m.part) return;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.angle);
  if (PARTS[m.part].category === "E") {
    // The game's side-engine lighting: pose 1 to port, pose 2 to starboard.
    const faces = ENGINE_ART[m.part][m.key === "left" ? 1 : 2];
    ctx.translate(PARTS[m.part].mount, 0);
    for (const face of faces) {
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

/** Hull with its fitted parts in the Fighter's layer order. */
export function drawFittedHull(
  ctx: CanvasRenderingContext2D,
  slots: SlotPlacement,
  options: { hull?: boolean; parts?: boolean; colouring?: HullColouring } = {},
) {
  const { hull = true, parts = true } = options;
  const mounts = parts ? slotMounts(slots) : [];
  const side = mounts.filter((m) => m.group === "side");
  const aft = mounts.filter((m) => m.group === "aft");
  for (const m of side) drawPart(ctx, m);
  if (slots.aftBeneath) for (const m of aft) drawPart(ctx, m);
  if (hull) drawHull(ctx, options.colouring);
  if (!slots.aftBeneath) for (const m of aft) drawPart(ctx, m);
}
