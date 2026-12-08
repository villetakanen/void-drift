import { FIGHTER_MK1_DRAWING } from "@void-drift/core";
import { CRUISER } from "./cruiser";
import { FIDDLER } from "./fiddler";
import type { FlightLoadout } from "./schemas/loadout";
import { SCOUT } from "./scout";
import { WASP } from "./wasp";

export const STABILIZER_PLACEMENTS = {
  scout: { back: 67, inset: 38, angle: 67 },
  corvette: { back: 76, inset: 23, angle: 63 },
} as const;
const ahkAngle = (68 * Math.PI) / 180;
export const AHK_STABILIZERS = {
  front: { x: 15.5, y: 4, fx: -Math.cos(ahkAngle), fy: Math.sin(ahkAngle) },
  rear: { x: 10, y: 6, fx: -Math.cos(ahkAngle), fy: Math.sin(ahkAngle) },
} as const;

export function lhiStabilizers(chassis: FlightLoadout["chassis"]) {
  return chassis === "wasp"
    ? WASP.stabilizers
    : chassis === "fiddler"
      ? FIDDLER.stabilizers
      : null;
}
export function stabilizerMount(chassis: FlightLoadout["chassis"]) {
  if (chassis === "ahk-mk1") {
    const { x, y, fx, fy } = AHK_STABILIZERS.front;
    const length = (62 * 40) / 56.5;
    return {
      x,
      y,
      fx,
      fy,
      lever: x * fy + y * fx,
      inertiaPerMass: (length ** 2 + 40 ** 2) / 12,
    };
  }
  if (chassis === "wasp" || chassis === "fiddler") {
    const geometry =
      chassis === "wasp" ? WASP.stabilizers : FIDDLER.stabilizers;
    return {
      ...geometry.front,
      lever: geometry.coupledLever,
      inertiaPerMass: geometry.inertiaPerMass,
    };
  }
  const points =
    chassis === "fighter"
      ? FIGHTER_MK1_DRAWING.hull
      : (chassis === "scout" ? SCOUT : CRUISER).facets.flatMap(
          (face) => face.points,
        );
  const nose = Math.max(...points.map((p) => p[0]));
  const stern = Math.min(...points.map((p) => p[0]));
  const width = 2 * Math.max(...points.map((p) => Math.abs(p[1])));
  const length = nose - stern;
  if (chassis === "fighter") {
    // Follow the bow edge from (-18, ±20) to (48, 0). The force is normal
    // to that edge, so the recessed slits run along the hull's silhouette.
    const x = 34;
    const y = 2.5;
    const edgeLength = Math.hypot(66, 20);
    const fx = -20 / edgeLength;
    const fy = 66 / edgeLength;
    return {
      x,
      y,
      fx,
      fy,
      lever: x * fy + y * fx,
      inertiaPerMass:
        (length ** 2 + width ** 2) / 12 + ((nose + stern) / 2) ** 2,
    };
  }
  const placement = STABILIZER_PLACEMENTS[chassis];
  const x = nose - (length * placement.back) / 100;
  const y = width * (0.5 - placement.inset / 100);
  const angle = (placement.angle * Math.PI) / 180;
  const fx = -Math.cos(angle),
    fy = Math.sin(angle);
  return {
    x,
    y,
    fx,
    fy,
    lever: x * fy + y * fx,
    inertiaPerMass: (length ** 2 + width ** 2) / 12 + ((nose + stern) / 2) ** 2,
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
