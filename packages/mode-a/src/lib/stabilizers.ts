import { AHK_MK1_STABILIZERS, drawStabilizerOutlet } from "@void-drift/core";
import { FIDDLER } from "./fiddler";
import { AHK_CHASSIS, CHASSIS, type FlightLoadout } from "./schemas/loadout";
import { stabilizerGroupLever } from "./stabilizer-helpers";
import { WASP } from "./wasp";

export {
  stabilizerEnergyMultiplier,
  stabilizerGroupLever,
} from "./stabilizer-helpers";

export function stabilizerGroup(chassis: FlightLoadout["chassis"]) {
  return (chassis === "ahk-mk1" ? AHK_CHASSIS : CHASSIS[chassis]).stabilizers;
}

// Compatibility views retained for existing tests and Lab callers.
export const AHK_STABILIZERS = {
  front: AHK_MK1_STABILIZERS.pairs[0],
  rear: AHK_MK1_STABILIZERS.pairs[1],
} as const;

export function lhiStabilizers(chassis: FlightLoadout["chassis"]) {
  return chassis === "wasp"
    ? WASP.stabilizers
    : chassis === "bug"
      ? {
          ...WASP.stabilizers,
          front: CHASSIS.bug.stabilizers.pairs[0],
          rear: CHASSIS.bug.stabilizers.pairs[1],
          inertiaPerMass: CHASSIS.bug.stabilizers.inertiaPerMass,
          coupledLever: stabilizerGroupLever(CHASSIS.bug.stabilizers),
        }
      : chassis === "fiddler"
        ? FIDDLER.stabilizers
        : null;
}
export function stabilizerMount(chassis: FlightLoadout["chassis"]) {
  const group = stabilizerGroup(chassis);
  const pair = group.pairs[0];
  return {
    ...pair,
    lever:
      chassis === "wasp" || chassis === "bug" || chassis === "fiddler"
        ? stabilizerGroupLever(group)
        : pair.x * pair.fy + pair.y * pair.fx,
    inertiaPerMass: group.inertiaPerMass,
  };
}
export function drawWaspStabilizerSlits(ctx: CanvasRenderingContext2D) {
  drawStabilizerSlits(ctx, WASP.stabilizers.front);
  drawStabilizerSlits(ctx, WASP.stabilizers.rear);
}
export function drawStabilizerSlits(
  ctx: CanvasRenderingContext2D,
  geometry: { x: number; y: number; fx: number; fy: number },
) {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(geometry.x, side * geometry.y);
    // Local +x is the force axis. Exhaust points backwards from the recessed slit.
    ctx.rotate(Math.atan2(-side * geometry.fy, geometry.fx));
    drawStabilizerOutlet(ctx);

    ctx.restore();
  }
}
