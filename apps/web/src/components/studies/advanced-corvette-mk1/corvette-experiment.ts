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
import { drawEngine, drawHull } from "./corvette-art";
import {
  type CorvetteOptions,
  CorvetteOptionsSchema,
  corvetteStepper,
} from "./corvette-flight";
import {
  corvetteEngineMounts,
  defaultCorvetteSlots,
  drawCorvetteSlots,
} from "./corvette-slots";
import { CORVETTE_DEFAULT } from "./propulsion";

const radians = Math.PI / 180;
/** A labelled study model; the caller must withhold carrier thrusters for the full burn. */
export function corvetteExperiment(
  rawOptions: CorvetteOptions,
): FlightExperiment {
  const options = CorvetteOptionsSchema.parse(rawOptions);
  const mounts = corvetteEngineMounts(options.engines);
  const slots = options.fitted ? defaultCorvetteSlots() : null;
  const pairs = CORVETTE_DEFAULT.stabilizerPairs
    .slice(0, options.stabilizerPairs)
    .map((pair) => ({
      x: pair.x,
      y: pair.y,
      fx: -Math.cos(pair.angle * radians),
      fy: Math.sin(pair.angle * radians),
    }));
  return {
    label:
      "Advanced Corvette Mk.1 study hull (predicted Fission kicks; carrier collision and energy)",
    create() {
      const stepper = corvetteStepper(options);
      const fission = new FissionExhaust();
      let tick = 0;
      const engines: PlumeEmitter[] = mounts.map((mount) => {
        const part = PARTS[mount.part];
        const offset = part.mount - nozzleOffset(mount);
        return {
          style: mount.part === "plasma" ? "plasma" : "default",
          beam: partIon(part)?.beam,
          x: (mount.x + offset * Math.cos(mount.angle)) * BUILD_FLIGHT_SCALE,
          y: (mount.y + offset * Math.sin(mount.angle)) * BUILD_FLIGHT_SCALE,
          angle: mount.angle,
          output: 0,
        };
      });
      const stabilizers: PlumeEmitter[] = pairs.flatMap((pair) =>
        [-1, 1].map((side) => ({
          beam: LIGHT_ION_BEAM,
          x: (pair.x - pair.fx) * BUILD_FLIGHT_SCALE,
          y: (side * pair.y + side * pair.fy) * BUILD_FLIGHT_SCALE,
          angle: Math.atan2(-side * pair.fy, pair.fx),
          output: 0,
        })),
      );
      return {
        step(sim, _tick, input) {
          const output = stepper.step(sim.ship, input);
          const kicks: { x: number; y: number; exhaustAngle: number }[] = [];
          const cos = Math.cos(sim.ship.rotation),
            sin = Math.sin(sim.ship.rotation);
          for (const [i, emitter] of engines.entries()) {
            const state = output.engines[Math.floor(i / 2)][i % 2];
            emitter.output = state.output;
            emitter.charge =
              state.engine === "plasma" && state.charge > 0
                ? state.charge
                : undefined;
            emitter.thrustSeconds =
              state.output > 0 ? (emitter.thrustSeconds ?? 0) + STEP : 0;
            if (state.kick)
              kicks.push({
                x: sim.ship.pos.x + emitter.x * cos - emitter.y * sin,
                y: sim.ship.pos.y + emitter.x * sin + emitter.y * cos,
                exhaustAngle: sim.ship.rotation + emitter.angle + Math.PI,
              });
          }
          for (const [i, emitter] of stabilizers.entries())
            emitter.output = output.stabilizers[Math.floor(i / 2)][i % 2];
          // EnginePlume stores at most eight outlets. Only delivered or charging
          // physical outlets are submitted; at most seven can be active here.
          sim.plume.stepMounted(
            STEP,
            sim.ship,
            [...engines, ...stabilizers].filter(
              (emitter) => emitter.output > 0 || emitter.charge !== undefined,
            ),
          );
          fission.capture(++tick, kicks);
        },
        fx(ctx, pass) {
          fission.stamp(ctx, pass, tick);
        },
        drawShip(ctx) {
          if (slots) {
            drawCorvetteSlots(
              ctx,
              slots,
              false,
              "forward",
              false,
              options.engines,
              options.stabilizerPairs,
            );
            return;
          }
          for (const mount of mounts)
            if (mount.underHull) drawEngine(ctx, mount);
          drawHull(ctx);
          for (const mount of mounts)
            if (!mount.underHull) drawEngine(ctx, mount);
          for (const pair of pairs) drawStabilizerSlits(ctx, pair);
        },
      };
    },
  };
}
