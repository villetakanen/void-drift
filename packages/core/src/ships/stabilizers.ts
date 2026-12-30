import { z } from "zod";

// Pairs and their outlets are ordered as emitted: front to rear, -y then +y.
// side is the outlet selected relative to the first pair for a given burn.
// forceYSide multiplies the selected outlet's side and fy to obtain force Y.
export const StabilizerPairSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite().nonnegative(),
  fx: z.number().finite(),
  fy: z.number().finite(),
  side: z.union([z.literal(-1), z.literal(1)]),
  forceYSide: z.union([z.literal(-1), z.literal(1)]),
});
export const StabilizerGroupSchema = z.object({
  installation: z.enum(["optional", "built-in"]),
  energy: z.enum(["group", "per-pair"]),
  // Effective inertia per mass is calibrated to the production turn response with WU levers.
  inertiaPerMass: z.number().finite().positive(),
  pairs: z.array(StabilizerPairSchema).nonempty(),
});
export type StabilizerPair = z.infer<typeof StabilizerPairSchema>;
export type StabilizerGroup = z.infer<typeof StabilizerGroupSchema>;

const fighterEdge = Math.hypot(66, 20);
const angle = (degrees: number) => (degrees * Math.PI) / 180;

/** Independent of artwork; forceYSide preserves the legacy LHI force convention. */
export const FIGHTER_MK1_STABILIZERS = {
  installation: "optional",
  energy: "per-pair",
  inertiaPerMass: 461.2833333333333,
  pairs: [
    {
      x: 22.1,
      y: 1.625,
      fx: -20 / fighterEdge,
      fy: 66 / fighterEdge,
      side: 1,
      forceYSide: -1,
    },
  ],
} as const satisfies StabilizerGroup;
export const SCOUT_STABILIZERS = {
  installation: "optional",
  energy: "per-pair",
  inertiaPerMass: 247.86666666666667,
  pairs: [
    {
      x: -7.696,
      y: 3.276,
      fx: -Math.cos(angle(67)),
      fy: Math.sin(angle(67)),
      side: 1,
      forceYSide: -1,
    },
  ],
} as const satisfies StabilizerGroup;
export const CORVETTE_STABILIZERS = {
  installation: "optional",
  energy: "per-pair",
  inertiaPerMass: 564.4166666666667,
  pairs: [
    {
      x: -12.948,
      y: 7.371,
      fx: -Math.cos(angle(63)),
      fy: Math.sin(angle(63)),
      side: 1,
      forceYSide: -1,
    },
  ],
} as const satisfies StabilizerGroup;
export const WASP_STABILIZERS = {
  installation: "built-in",
  energy: "group",
  inertiaPerMass: 202.9625,
  pairs: [
    {
      x: 12.025,
      y: 2.86,
      fx: -Math.sin(angle(8.5)),
      fy: Math.cos(angle(8.5)),
      side: 1,
      forceYSide: 1,
    },
    {
      x: -8.775,
      y: 3.185,
      fx: Math.sin(angle(10)),
      fy: Math.cos(angle(10)),
      side: -1,
      forceYSide: 1,
    },
  ],
} as const satisfies StabilizerGroup;
export const FIDDLER_STABILIZERS = {
  installation: "built-in",
  energy: "group",
  inertiaPerMass: 1020.7640203287202,
  pairs: [
    {
      x: 27.95,
      y: 15.6,
      fx: -Math.sin(angle(8.5)),
      fy: Math.cos(angle(8.5)),
      side: 1,
      forceYSide: 1,
    },
    {
      x: -21.45,
      y: 9.425,
      fx: -Math.sin(angle(-16.5)),
      fy: Math.cos(angle(-16.5)),
      side: -1,
      forceYSide: 1,
    },
  ],
} as const satisfies StabilizerGroup;
export const AHK_MK1_STABILIZERS = {
  installation: "built-in",
  energy: "per-pair",
  inertiaPerMass: 191.0277494974809,
  pairs: [
    {
      x: 10.075,
      y: 2.6,
      fx: -Math.cos(angle(68)),
      fy: Math.sin(angle(68)),
      side: 1,
      forceYSide: -1,
    },
    {
      x: 6.5,
      y: 3.9,
      fx: -Math.cos(angle(68)),
      fy: Math.sin(angle(68)),
      side: 1,
      forceYSide: -1,
    },
  ],
} as const satisfies StabilizerGroup;
