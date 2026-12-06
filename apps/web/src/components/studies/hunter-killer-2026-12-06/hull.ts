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
/** Selected in 02.1: ADVmk.2 hull two stops lighter, dark meshes three darker. */
const HULL_SHIFT = 2;
const DARK_SHIFT = -3;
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
  sideX: -18.5,
  sideY: 11.5,
  sideAngle: 30,
  engine: "fusion",
  aftX: -12.5,
  aftY: 6.5,
  aftLeft: "ion-point-defence",
  aftRight: "drone-launcher",
  aftBeneath: false,
};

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
    width: group === "side" ? 14 : 11,
    height: 9,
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

/** The draft in ship-local units at the selected size and colour. */
export function drawHull(ctx: CanvasRenderingContext2D) {
  ctx.save();
  // CAD (x, y), bow towards -y, to ship-local (+x forward, +y starboard).
  ctx.transform(0, K, -K, 0, MID * K, 0);
  for (const mesh of DRAFT.meshes) {
    const dark = mesh.colormap === "weapon";
    for (const face of mesh.faces) {
      const stop = face.stop + (dark ? DARK_SHIFT : HULL_SHIFT);
      ctx.fillStyle = ramps["adv-mk2"][Math.max(0, Math.min(10, stop))];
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
  options: { hull?: boolean; parts?: boolean } = {},
) {
  const { hull = true, parts = true } = options;
  const mounts = parts ? slotMounts(slots) : [];
  const side = mounts.filter((m) => m.group === "side");
  const aft = mounts.filter((m) => m.group === "aft");
  for (const m of side) drawPart(ctx, m);
  if (slots.aftBeneath) for (const m of aft) drawPart(ctx, m);
  if (hull) drawHull(ctx);
  if (!slots.aftBeneath) for (const m of aft) drawPart(ctx, m);
}
