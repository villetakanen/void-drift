import {
  type ExperimentalSetting,
  type FlightMode,
  isScoredEligible,
  type Loadout,
  PLAYER_ROSTER,
} from "@void-drift/mode-a";

declare const __ROSTER_CANDIDATE__: boolean;

export function isRosterCandidate(): boolean {
  return typeof __ROSTER_CANDIDATE__ !== "undefined" && __ROSTER_CANDIDATE__;
}

/** The managed roster preview cannot submit to the released ruleset's board. */
export function isRankedRun(
  mode: FlightMode,
  loadout: Loadout | undefined,
  experimental: ExperimentalSetting,
  roster: typeof PLAYER_ROSTER = PLAYER_ROSTER,
  preview = isRosterCandidate(),
): boolean {
  return (
    !preview &&
    mode === "survival" &&
    loadout !== undefined &&
    experimental === "Off" &&
    isScoredEligible(loadout, roster)
  );
}
