import {
  CHALLENGE,
  type ExperimentalSetting,
  type FlightMode,
  fittedParts,
  type Loadout,
  RankedRunSchema,
  type Simulation,
} from "@void-drift/mode-a";

/**
 * Ranked play is disabled on this larger-world PoC branch so no scores can be
 * submitted to the seasonal board.
 */
export function isRankedRun(
  _mode: FlightMode,
  _loadout: Loadout | undefined,
  _experimental: ExperimentalSetting,
): boolean {
  return false;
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
