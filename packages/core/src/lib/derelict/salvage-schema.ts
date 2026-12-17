import { z } from "zod";

export const SalvagePhysicalStateSchema = z.object({
  /** Carrier identity on an encounter drone contact. */
  carrierId: z.number().int().optional(),
  initialHull: z.number().positive().optional(),
  releasedMask: z.number().int().min(0).max(255).optional(),
  shardIndex: z.number().int().min(0).max(7).optional(),
  previousRotation: z.number().optional(),
  /** A wreck's signed spin in radians per second; absent means the shared default. */
  spin: z.number().optional(),
  suppressShipContact: z.boolean().optional(),
});
export type SalvagePhysicalState = z.infer<typeof SalvagePhysicalStateSchema>;
export const SalvageBodySchema = SalvagePhysicalStateSchema.extend({
  id: z.number().int(),
  group: z.number().int(),
  kind: z.enum(["wreck", "fragment", "cell", "ship"]),
  x: z.number(),
  y: z.number(),
  previousX: z.number(),
  previousY: z.number(),
  sweepEndX: z.number().optional(),
  sweepEndY: z.number().optional(),
  vx: z.number(),
  vy: z.number(),
  radius: z.number().positive(),
  hull: z.number(),
  /** Seconds left; required for a wreck and a cell, absent for a shard. */
  life: z.number().optional(),
  rotation: z.number(),
}).refine(
  (body) =>
    body.kind === "fragment" || body.kind === "ship" || body.life !== undefined,
  {
    message: "A wreck and a cell need a life",
    path: ["life"],
  },
);
export const DestructionCauseSchema = z.enum([
  "player-weapon",
  "player-ram",
  "environment",
  "expiry",
  "exit",
]);
export type DestructionCause = z.infer<typeof DestructionCauseSchema>;
export const SalvageConfigSchema = z.object({
  wreck: z.object({
    hull: z.number().positive(),
    radius: z.number().positive(),
    life: z.number().positive(),
    contact: z.number().positive(),
  }),
  fragment: z.object({
    count: z.literal(8),
    hull: z.number().positive(),
    radius: z.number().positive(),
    contact: z.number().positive(),
    speed: z.number().positive(),
  }),
  cell: z.object({
    energy: z.number().positive(),
    radius: z.number().positive(),
    life: z.number().positive(),
  }),
});
export const SALVAGE = SalvageConfigSchema.parse({
  wreck: { hull: 85, radius: 18, life: 120, contact: 30 },
  fragment: { count: 8, hull: 12, radius: 5, contact: 5, speed: 60 },
  cell: { energy: 30, radius: 6, life: 20 },
});

/** Positive finite damage delivered through the shared combat operation. */
export const DamageAmountSchema = z.number().finite().positive();
