import { isLiveGauntletActor } from "./gauntlet";
import type { Simulation } from "./simulation";

/** Choose the closest living enemy ship or surviving wreck by centre distance. */
export function selectCameraTarget(
  simulation: Simulation,
): Readonly<{ x: number; y: number }> | undefined {
  const origin = simulation.ship.pos;
  let nearest: Readonly<{ x: number; y: number }> | undefined;
  let nearestDistanceSquared = Infinity;
  const consider = (point: Readonly<{ x: number; y: number }>) => {
    const distanceSquared =
      (point.x - origin.x) ** 2 + (point.y - origin.y) ** 2;
    if (distanceSquared < nearestDistanceSquared) {
      nearest = point;
      nearestDistanceSquared = distanceSquared;
    }
  };

  for (const actor of simulation.opponents) {
    if (isLiveGauntletActor(actor) && actor.resources.hull > 0) {
      consider(actor.ship.pos);
    }
  }
  for (const body of simulation.salvage?.bodies ?? []) {
    if (body.kind === "wreck" && body.hull > 0) consider(body);
  }
  return nearest && { x: nearest.x, y: nearest.y };
}
