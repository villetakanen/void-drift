import { z } from "zod";
import { DRONE_LAUNCHER, WEAPONS } from "./schemas/salvage";

export const AhkObjectiveSchema = z.enum([
  "attack",
  "salvo-retreat",
  "energy-retreat",
  "depart",
]);
export type AhkObjective = z.infer<typeof AhkObjectiveSchema>;

export interface AhkObjectiveInput {
  priorObjective: AhkObjective;
  energy: number;
  capacity: number;
  airborneDrones: number;
  inPlanetaryWell: boolean;
}

/** Select the carrier's latched objective without changing flight or weapon state. */
export function updateAhkObjective(input: AhkObjectiveInput): AhkObjective {
  const { priorObjective, energy, capacity, airborneDrones, inPlanetaryWell } =
    input;
  if (priorObjective === "depart" || energy <= 0) return "depart";
  if (energy <= WEAPONS.energyFloor) return "energy-retreat";
  if (priorObjective === "energy-retreat") {
    return inPlanetaryWell && energy >= capacity * 0.3
      ? "attack"
      : "energy-retreat";
  }
  if (priorObjective === "salvo-retreat") {
    const fullSalvoCost = DRONE_LAUNCHER.airborneLimit * DRONE_LAUNCHER.energy;
    return inPlanetaryWell &&
      airborneDrones === 0 &&
      energy >= WEAPONS.energyFloor + fullSalvoCost
      ? "attack"
      : "salvo-retreat";
  }
  return airborneDrones >= DRONE_LAUNCHER.airborneLimit
    ? "salvo-retreat"
    : "attack";
}

/** Objective-level permission only; the launcher still applies its ordinary gates. */
export function ahkAllowsLaunch(
  objective: AhkObjective,
  energy: number,
  airborneDrones: number,
): boolean {
  return (
    objective === "attack" &&
    energy > WEAPONS.energyFloor &&
    airborneDrones < DRONE_LAUNCHER.airborneLimit
  );
}
