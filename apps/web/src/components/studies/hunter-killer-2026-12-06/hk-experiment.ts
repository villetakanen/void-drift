import { FissionExhaust, type PlumeEmitter } from "@void-drift/core";
import {
  BUILD_FLIGHT_SCALE,
  drawStabilizerSlits,
  LIGHT_ION_BEAM,
  nozzleOffset,
  PARTS,
  partIon,
  STEP,
} from "@void-drift/mode-a";
import type { FlightExperiment } from "../../../lib/flight-scene/experiment";
import { type HunterKillerFlight, hunterKillerStepper } from "./hk-flight";
import {
  drawFittedHull,
  SELECTED_STABILIZERS,
  slotMounts,
  slotsFor,
} from "./hull";

/**
 * The Hunter-Killer as a Flight scene study hull: the study's flight model
 * moves the staged ship, and the study's artwork replaces the carrier's.
 * The production simulation does not know this hull's Fission ignitions, so
 * the study feeds its own to the game's Fission exhaust painter. Exhaust
 * contact is not resolved.
 */
export function hunterKillerExperiment(
  flight: HunterKillerFlight,
): FlightExperiment {
  const slots = slotsFor(flight.engine);
  const pairs = SELECTED_STABILIZERS.slice(0, flight.stabilizerPairs).map(
    (pair) => {
      const angle = (pair.angle * Math.PI) / 180;
      return { ...pair, fx: -Math.cos(angle), fy: Math.sin(angle) };
    },
  );
  return {
    label: `Hunter-Killer study hull, ${flight.engine}, ${flight.stabilizerPairs} stabilizer pair(s)`,
    create(sim) {
      const exhaust = new FissionExhaust();
      const stepper = hunterKillerStepper(flight);
      const beam = partIon(PARTS[flight.engine])?.beam;
      // The game's nozzle and outlet geometry, over the study's mounts.
      const engines: PlumeEmitter[] = slotMounts(slots)
        .filter((mount) => mount.group === "side")
        .map((mount) => {
          const offset =
            (mount.part ? PARTS[mount.part].mount : 0) - nozzleOffset(mount);
          return {
            style: "default",
            beam,
            x: (mount.x + offset * Math.cos(mount.angle)) * BUILD_FLIGHT_SCALE,
            y: (mount.y + offset * Math.sin(mount.angle)) * BUILD_FLIGHT_SCALE,
            angle: mount.angle,
            output: 0,
          };
        });
      const outlets: PlumeEmitter[] = pairs.flatMap((pair) =>
        [-1, 1].map((side) => ({
          beam: LIGHT_ION_BEAM,
          x: (pair.x - pair.fx) * BUILD_FLIGHT_SCALE,
          y: (side * pair.y + side * pair.fy) * BUILD_FLIGHT_SCALE,
          angle: Math.atan2(-side * pair.fy, pair.fx),
          output: 0,
        })),
      );
      const emitters = [...engines, ...outlets];
      return {
        step(sim, tick, input) {
          const first = stepper.substep(sim.ship, input, STEP / 4, 0, tick);
          const { pos, rotation } = sim.ship;
          const cos = Math.cos(rotation);
          const sin = Math.sin(rotation);
          // A paid group fires every held nozzle, at the first substep.
          exhaust.capture(
            sim.ticks,
            first.ignited
              ? engines
                  .filter((_, index) =>
                    index === 0 ? input.left : input.right,
                  )
                  .map((nozzle) => ({
                    x: pos.x + nozzle.x * cos - nozzle.y * sin,
                    y: pos.y + nozzle.x * sin + nozzle.y * cos,
                    exhaustAngle: rotation + nozzle.angle + Math.PI,
                  }))
              : [],
          );
          let output = first;
          for (let sub = 1; sub < 4; sub++)
            output = stepper.substep(sim.ship, input, STEP / 4, sub, tick);
          engines[0].output = output.left;
          engines[1].output = output.right;
          for (const [index, outlet] of outlets.entries())
            outlet.output =
              output.stabilizerSide === (index % 2 === 0 ? -1 : 1)
                ? output.stabilizer
                : 0;
          sim.plume.stepMounted(STEP, sim.ship, emitters);
        },
        fx(ctx, pass) {
          exhaust.stamp(ctx, pass, sim.ticks);
        },
        drawShip(ctx) {
          drawFittedHull(ctx, slots);
          for (const pair of pairs) drawStabilizerSlits(ctx, pair);
        },
      };
    },
  };
}
