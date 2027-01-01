import { COLOR } from "@void-drift/core";
import {
  type BuildMount,
  buildSlotLinks,
  drawNonEngineFitting,
  drawSlot,
  drawStabilizerSlits,
  PARTS,
  type PartId,
  PartIdSchema,
  PLAYER_ROSTER,
  slotAccepts,
} from "@void-drift/mode-a";
import { z } from "zod";
import { drawEngine, drawHull } from "./corvette-art";
import { type CorvetteEngine, CorvetteEngineSchema } from "./corvette-engine";
import { CORVETTE_DEFAULT, CORVETTE_DEFAULT_ENGINE_LAYERS } from "./propulsion";

// Study proposals, not a production chassis or fitting decision. Coordinates
// are hull units from the pivot, +x forward and pair y positive outboard.
export const SlotTypeSchema = z.enum(["equipment", "universal", "support"]);
export const LayerSchema = z.enum(["below", "above"]);
const fitting = PartIdSchema.nullable();
const pairSchema = z
  .object({
    x: z.number().finite(),
    y: z.number().finite().nonnegative(),
    layer: LayerSchema,
    type: SlotTypeSchema,
    port: fitting,
    starboard: fitting,
  })
  .strict();
const centreSchema = z
  .object({
    x: z.number().finite(),
    layer: LayerSchema,
    type: SlotTypeSchema,
    part: fitting,
  })
  .strict();
const rankedCompatible = (
  type: z.infer<typeof SlotTypeSchema>,
  part: PartId | null,
) =>
  part === null ||
  (PLAYER_ROSTER.partClass(part) === "scored" &&
    slotAccepts(type, PARTS[part].category));
export const CorvetteSlotsSchema = z
  .object({
    total: z.union([z.literal(8), z.literal(9), z.literal(10)]),
    forward: pairSchema,
    aft: pairSchema,
    third: pairSchema,
    centre: centreSchema,
  })
  .strict()
  .superRefine((state, ctx) => {
    for (const key of ["forward", "aft", "third"] as const) {
      for (const side of ["port", "starboard"] as const) {
        if (!rankedCompatible(state[key].type, state[key][side]))
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key, side],
            message: "Part must be ranked and compatible",
          });
      }
    }
    if (!rankedCompatible(state.centre.type, state.centre.part))
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["centre", "part"],
        message: "Part must be ranked and compatible",
      });
  });
export type CorvetteSlots = z.infer<typeof CorvetteSlotsSchema>;
export type SlotType = z.infer<typeof SlotTypeSchema>;
export type GroupKey = "forward" | "aft" | "third" | "centre";

/** Fresh editable state; hidden centre and third pair are retained on layout changes. */
export function defaultCorvetteSlots(): CorvetteSlots {
  return CorvetteSlotsSchema.parse({
    total: 10,
    forward: {
      x: 26.325,
      y: 4.55,
      layer: "below",
      type: "equipment",
      port: "light-ion-cannon",
      starboard: "light-ion-cannon",
    },
    aft: {
      x: 0.975,
      y: 9.75,
      layer: "above",
      type: "equipment",
      port: "ion-point-defence",
      starboard: "ion-point-defence",
    },
    third: {
      x: -6.825,
      y: 4.225,
      layer: "above",
      type: "universal",
      port: "drone-launcher",
      starboard: "heavy-well",
    },
    centre: { x: -5.2, layer: "above", type: "support", part: "gravity-coil" },
  });
}

export function activeGroups(state: CorvetteSlots): GroupKey[] {
  return [
    "forward",
    "aft",
    ...(state.total === 10 ? ["third" as const] : []),
    ...(state.total === 9 ? ["centre" as const] : []),
  ];
}
export function allowedParts(type: SlotType): PartId[] {
  return PartIdSchema.options.filter((id) => rankedCompatible(type, id));
}
/** Change type without discarding still-compatible independent fittings. */
export function changeSlotType(
  state: CorvetteSlots,
  key: GroupKey,
  type: SlotType,
): CorvetteSlots {
  const group = state[key];
  const next =
    key === "centre"
      ? {
          ...state.centre,
          type,
          part: rankedCompatible(type, state.centre.part)
            ? state.centre.part
            : null,
        }
      : {
          ...group,
          type,
          port: rankedCompatible(type, state[key].port)
            ? state[key].port
            : null,
          starboard: rankedCompatible(type, state[key].starboard)
            ? state[key].starboard
            : null,
        };
  return CorvetteSlotsSchema.parse({ ...state, [key]: next });
}

/** Includes vacant physical mounts; port is negative ship-local y. */
export function physicalMounts(state: CorvetteSlots): BuildMount[] {
  return activeGroups(state).flatMap((key, index): BuildMount[] => {
    const group = state[key];
    const base = {
      type: group.type,
      label: key,
      x: group.x,
      angle: 0,
      group: "hull" as const,
      index,
      width: 7.15,
      height: 5.85,
      underHull: group.layer === "below",
    };
    if (key === "centre")
      return [{ ...base, key, y: 0, part: state.centre.part }];
    const pair = state[key];
    return [
      { ...base, key: `${key}-port`, y: -pair.y, part: pair.port },
      { ...base, key: `${key}-starboard`, y: pair.y, part: pair.starboard },
    ];
  });
}
export function fittedMass(state: CorvetteSlots): number {
  return (
    CORVETTE_DEFAULT.bareMass +
    4 * PARTS.ion.mass +
    physicalMounts(state).reduce(
      (sum, mount) => sum + (mount.part ? PARTS[mount.part].mass : 0),
      0,
    )
  );
}

export const corvetteEngineMounts = (
  engines: readonly [CorvetteEngine, CorvetteEngine],
) =>
  CORVETTE_DEFAULT.sidePairs.flatMap((pair, index) =>
    [-1, 1].map((side) => ({
      key: `fixed-${index}-${side}`,
      ...(side === 1 ? { linkedTo: `fixed-${index}--1` } : {}),
      type: "engine" as const,
      label: "Light ion",
      x: pair.x,
      y: side * pair.y,
      angle: (-side * pair.angle * Math.PI) / 180,
      part: engines[index],
      group: "side" as const,
      index,
      width: 9.1,
      height: 5.85,
      underHull: CORVETTE_DEFAULT_ENGINE_LAYERS[index] === "Below hull",
    })),
  );

/** Draw at the current ship-local transform, without controls or guides. */
export function drawCorvetteSlots(
  ctx: CanvasRenderingContext2D,
  state: CorvetteSlots,
  guides = false,
  selected: GroupKey = "forward",
  empty = false,
  engines: readonly [CorvetteEngine, CorvetteEngine] = ["ion", "ion"],
  stabilizerPairs = 3,
  afterHullFaces?: (ctx: CanvasRenderingContext2D) => void,
): void {
  const fixedEngines = corvetteEngineMounts(engines);
  const mounts = [...fixedEngines, ...physicalMounts(state)].map((mount) =>
    empty ? { ...mount, part: null } : mount,
  );
  const palette = { dark: COLOR.void, lime: COLOR.selected, ivory: COLOR.text };
  if (guides) {
    ctx.save();
    ctx.globalAlpha = 0.7;
    drawHull(ctx);
    ctx.restore();
    const lines = Object.fromEntries(
      fixedEngines
        .filter((mount) => mount.linkedTo)
        .map((mount) => [mount.key, mount.x - 8]),
    );
    for (const { primary, points } of buildSlotLinks(
      "corvette-mk1",
      mounts,
      lines,
    )) {
      ctx.save();
      ctx.strokeStyle = primary.part ? palette.lime : palette.dark;
      ctx.lineWidth = 1 / 7;
      ctx.setLineDash([4 / 7, 4 / 7]);
      ctx.beginPath();
      points.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }
    mounts.forEach((mount, index) => {
      ctx.save();
      ctx.translate(mount.x, mount.y);
      ctx.rotate(mount.angle);
      const active = mount.label === selected;
      drawSlot(ctx, mount, index + 1, active, palette, true);
      if (mount.part) {
        if (PARTS[mount.part].category === "E") {
          ctx.restore();
          drawEngine(ctx, {
            ...mount,
            part: CorvetteEngineSchema.parse(mount.part),
          });
          ctx.save();
          ctx.translate(mount.x, mount.y);
          ctx.rotate(mount.angle);
        } else drawNonEngineFitting(ctx, mount);
      }
      drawSlot(ctx, mount, index + 1, active, palette);
      ctx.restore();
    });
    return;
  }
  const drawLayer = (below: boolean) => {
    for (const mount of mounts) {
      if (!mount.part || mount.underHull !== below) continue;
      if (PARTS[mount.part].category === "E") {
        drawEngine(ctx, {
          ...mount,
          part: CorvetteEngineSchema.parse(mount.part),
        });
      } else {
        ctx.save();
        ctx.translate(mount.x, mount.y);
        ctx.rotate(mount.angle);
        drawNonEngineFitting(ctx, mount);
        ctx.restore();
      }
    }
  };
  drawLayer(true);
  drawHull(ctx, afterHullFaces);
  drawLayer(false);
  for (const pair of CORVETTE_DEFAULT.stabilizerPairs.slice(
    0,
    stabilizerPairs,
  )) {
    const angle = (pair.angle * Math.PI) / 180;
    drawStabilizerSlits(ctx, {
      x: pair.x,
      y: pair.y,
      fx: -Math.cos(angle),
      fy: Math.sin(angle),
    });
  }
}
