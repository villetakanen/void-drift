import type { FlightMode } from "./schemas/flight";
import { isScoredEligible, type Loadout } from "./schemas/loadout";
import type { ExperimentalSetting } from "./schemas/settings";

export function isRankedRun(
  mode: FlightMode,
  loadout: Loadout | undefined,
  experimental: ExperimentalSetting,
): boolean {
  return (
    mode === "survival" &&
    loadout !== undefined &&
    experimental === "Off" &&
    isScoredEligible(loadout)
  );
}
