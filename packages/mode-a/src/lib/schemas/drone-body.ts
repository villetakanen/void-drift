import { z } from "zod";
import { DRONE_ART } from "../drone-art-envelope";
import { STABILIZER_STRENGTH } from "./ion";
import { PARTS } from "./loadout";

export const DroneBodySchema = z
  .object({
    mass: z.number().finite().positive(),
    baseSpeed: z.number().finite().positive(),
    maxTurn: z.number().finite().positive(),
    inertia: z.number().finite().positive(),
    stabilizer: z
      .object({
        x: z.number().finite(),
        y: z.number().finite().positive(),
        fx: z.number().finite(),
        fy: z.number().finite(),
        lever: z.number().finite().positive(),
        standardShare: z.number().finite().positive(),
      })
      .strict()
      .readonly(),
    engine: z
      .object({
        position: z.literal("centre"),
        thrust: z.number().finite().positive(),
        speedContribution: z.number().finite().positive(),
      })
      .strict()
      .readonly(),
  })
  .strict()
  .readonly();

export type DroneBody = z.infer<typeof DroneBodySchema>;

// Art is nose-up and centred at half its 9.39426 source-unit length.
// Use the Fighter's forward normalized x position on the drone's bow edge;
// the force is the inward bow normal. Box inertia uses the art envelope.
const scale = DRONE_ART.scale;
const nose = (DRONE_ART.length / 2) * scale;
const stern = -nose;
const width = 2 * DRONE_ART.halfWidth * scale;
const x = stern + ((34 - -18) / (48 - -18)) * (nose - stern);
const bowX = (DRONE_ART.length / 2 - DRONE_ART.bowY) * scale;
const bowY = DRONE_ART.bowHalfWidth * scale;
const y = (bowY * (nose - x)) / (nose - bowX);
const edge = Math.hypot(nose - bowX, bowY);
const fx = -bowY / edge;
const fy = (nose - bowX) / edge;
const lever = x * fy + y * fx;
const mass = 9;
const inertia = (mass * ((nose - stern) ** 2 + width ** 2)) / 12;
const standardShare =
  (((610 * Math.PI) / 180) * inertia) /
  (PARTS.ion.thrust * STABILIZER_STRENGTH * lever);

export const DRONE_BODY = DroneBodySchema.parse({
  mass,
  baseSpeed: 330,
  maxTurn: 195,
  inertia,
  stabilizer: { x, y, fx, fy, lever, standardShare },
  engine: {
    position: "centre",
    thrust: PARTS.ion.thrust * 0.22,
    speedContribution: 32,
  },
});
