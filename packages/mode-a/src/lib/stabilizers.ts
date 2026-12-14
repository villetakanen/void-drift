import { AHK_MK1_STABILIZERS } from "@void-drift/core";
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
    ctx.fillStyle = "#080b13";
    ctx.beginPath();
    ctx.moveTo(-1.2, -3.2);
    ctx.lineTo(1, -2.6);
    ctx.lineTo(1, 2.6);
    ctx.lineTo(-1.2, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#303d4c";
    ctx.fillRect(-0.45, -2.2, 0.9, 4.4);
    ctx.strokeStyle = "#718594";
    ctx.lineWidth = 0.25;
    ctx.beginPath();
    ctx.moveTo(0.65, -2.5);
    ctx.lineTo(0.65, 2.5);
    ctx.stroke();
    ctx.strokeStyle = "#69cfff";
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(-0.7, -2.3);
    ctx.lineTo(-0.7, 2.3);
    ctx.stroke();

    ctx.restore();
  }
}
