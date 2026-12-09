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
  inertiaPerMass: (73 ** 2 + 40 ** 2) / 12 + (23 / 2) ** 2,
  pairs: [
    {
      x: 34,
      y: 2.5,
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
  inertiaPerMass: (52 ** 2 + 42 ** 2) / 12 + (-6 / 2) ** 2,
  pairs: [
    {
      x: 23 - (52 * 67) / 100,
      y: 42 * (0.5 - 38 / 100),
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
  inertiaPerMass: (92 ** 2 + 42 ** 2) / 12 + (8 / 2) ** 2,
  pairs: [
    {
      x: 50 - (92 * 76) / 100,
      y: 42 * (0.5 - 23 / 100),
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
  inertiaPerMass: (49.5 ** 2 + 36 ** 2) / 12 + ((25 - 24.5) / 2) ** 2,
  pairs: [
    {
      x: 18.5,
      y: 4.4,
      fx: -Math.sin(angle(8.5)),
      fy: Math.cos(angle(8.5)),
      side: 1,
      forceYSide: 1,
    },
    {
      x: -13.5,
      y: 4.9,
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
  inertiaPerMass: 1570.406185121108,
  pairs: [
    {
      x: 43,
      y: 24,
      fx: -Math.sin(angle(8.5)),
      fy: Math.cos(angle(8.5)),
      side: 1,
      forceYSide: 1,
    },
    {
      x: -33,
      y: 14.5,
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
  inertiaPerMass: (((62 * 40) / 56.5) ** 2 + 40 ** 2) / 12,
  pairs: [
    {
      x: 15.5,
      y: 4,
      fx: -Math.cos(angle(68)),
      fy: Math.sin(angle(68)),
      side: 1,
      forceYSide: -1,
    },
    {
      x: 10,
      y: 6,
      fx: -Math.cos(angle(68)),
      fy: Math.sin(angle(68)),
      side: 1,
      forceYSide: -1,
    },
  ],
} as const satisfies StabilizerGroup;
