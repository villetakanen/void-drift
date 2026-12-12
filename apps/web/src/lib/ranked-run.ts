import {
  CHALLENGE,
  type ExperimentalSetting,
  type FlightMode,
  fittedParts,
  isScoredEligible,
  type Loadout,
  RankedRunSchema,
  type Simulation,
} from "@void-drift/mode-a";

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

/** The completed ranked run as its score record, before signing with initials. */
export function rankedRunRecord(simulation: Simulation) {
  const { mode, loadout, experimental } = simulation.settings;
  const { deathCause } = simulation.state;
  if (!deathCause || !loadout || !isRankedRun(mode, loadout, experimental))
    return undefined;
  return RankedRunSchema.safeParse({
    seconds: Math.max(0.001, simulation.elapsedSeconds),
    score: simulation.survivalScore,
    shipId: loadout.chassis,
    fitting: fittedParts(loadout),
    stabilizers: loadout.stabilizers,
    linkedEngines: loadout.linkedEngines ?? false,
    challenge: CHALLENGE,
    deathCause,
  });
}
