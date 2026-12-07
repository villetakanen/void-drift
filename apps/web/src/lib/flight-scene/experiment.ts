import type { FxPass } from "@void-drift/core";
import type {
  BuildMount,
  FlightFrame,
  FlightPass,
  Simulation,
} from "@void-drift/mode-a";

/** Trusted local experiment code. The host supplies lifecycle, not its behaviour. */
export interface FlightExperiment {
  label: string;
  create(sim: Simulation): FlightExperimentRun;
}
export interface FlightExperimentRun {
  /** Shared build renderer callback: mount-local builder units, with real hull
   * occlusion. Return true to replace this occupied mount's artwork only. */
  fittingPainter?(ctx: CanvasRenderingContext2D, mount: BuildMount): boolean;
  /**
   * Once after each production tick, only while the ship is alive, with the
   * burn input of the tick just flown. A study hull changes the ship's
   * velocity and rotation here; the document withholds the carrier's thrusters.
   */
  step(
    sim: Simulation,
    tick: number,
    input: { left: boolean; right: boolean },
  ): void;
  /**
   * A study hull's whole ship artwork, in ship-local builder units at flight
   * scale, in place of the carrier's hull and fittings. Flight, collision and
   * energy stay the carrier's.
   */
  drawShip?(ctx: CanvasRenderingContext2D): void;
  /**
   * Mount keys of the player's ship drawn empty, so a study can draw its own
   * fitting there with a pass. Flight, mass and plumes are unchanged.
   */
  hiddenMounts?: readonly string[];
  /** Experimental distant sky in screen space, at the stock starfield pass. */
  drawSky?(frame: FlightFrame, ctx: CanvasRenderingContext2D): void;
  /** Extra native painters in the production frame's existing layers. */
  passes?: readonly (FlightPass & { layer: "world" | "lfx" })[];
  /** Fresh emission; the production persistent surface owns history and budgets. */
  fx?(ctx: CanvasRenderingContext2D, pass: FxPass): void;
}
