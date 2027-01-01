import type { GameObject } from "@void-drift/core";
import {
  advanceAngularMotion,
  angularBurn,
  engineImpulse,
} from "@void-drift/core";
import {
  ASSEMBLED_ION_DEFAULTS,
  engineDuty,
  ION_REFERENCE_MASS,
  PARTS,
  STABILIZER_STRENGTH,
} from "@void-drift/mode-a";
import { z } from "zod";
import { CORVETTE_BASE_SPEED } from "./balance";
import { CorvetteEngineSchema } from "./corvette-engine";
import { defaultCorvetteSlots, physicalMounts } from "./corvette-slots";
import { CORVETTE_DEFAULT, sideLever, stabilizerLever } from "./propulsion";

export const CorvetteOptionsSchema = z
  .object({
    engines: z.tuple([CorvetteEngineSchema, CorvetteEngineSchema]),
    stabilizerPairs: z.number().int().min(1).max(3),
    fitted: z.boolean().optional(),
    bareMass: z.number().finite().min(50).max(250).optional(),
  })
  .strict();
export type CorvetteOptions = z.infer<typeof CorvetteOptionsSchema>;

/** Pair order follows CORVETTE_DEFAULT; each pair is [left, right].
 * Output is the final substep's continuous delivery and this tick's predicted kicks. */
export interface CorvetteNozzle {
  engine: CorvetteOptions["engines"][number];
  output: number;
  charge: number;
  /** 1 when a local Fission ignition was predicted this tick, otherwise 0. */
  kick: number;
}
export interface CorvetteOutput {
  engines: [CorvetteNozzle, CorvetteNozzle][];
  stabilizers: [number, number][];
}

const dt = 1 / 240;
const unit = ASSEMBLED_ION_DEFAULTS.acceleration * ION_REFERENCE_MASS;
const radians = Math.PI / 180;

/** Fresh instance per replay. Call step once after each production tick; it
 * changes velocity and rotation only, never position or production events. */
export function corvetteStepper(rawOptions: unknown) {
  const options = CorvetteOptionsSchema.parse(rawOptions);
  const layout = CORVETTE_DEFAULT;
  const mass =
    (options.bareMass ?? layout.bareMass) +
    (options.fitted
      ? physicalMounts(defaultCorvetteSlots()).reduce(
          (sum, mount) => sum + (mount.part ? PARTS[mount.part].mass : 0),
          0,
        )
      : 0) +
    options.engines.reduce((s, id) => s + 2 * PARTS[id].mass, 0);
  const inertia = mass * layout.inertiaPerMass;
  const ceiling =
    CORVETTE_BASE_SPEED +
    options.engines.reduce((s, id) => s + 2 * PARTS[id].speedContribution, 0);
  const maxTurn = ASSEMBLED_ION_DEFAULTS.maxTurn * radians;
  const stabilizers = layout.stabilizerPairs.slice(0, options.stabilizerPairs);
  const lever = stabilizers.reduce((s, p) => s + stabilizerLever(p), 0);
  const timers: Record<string, number> = {};
  const ready = [0, 0, 0, 0];
  let tick = 0;
  let spin = 0;

  function step(
    ship: GameObject,
    input: { left: boolean; right: boolean },
    onSubstep?: (stabilizerDuty: number) => void,
  ): CorvetteOutput {
    const engines = options.engines.map(
      (engine) =>
        [
          { engine, output: 0, charge: 0, kick: 0 },
          { engine, output: 0, charge: 0, kick: 0 },
        ] as [CorvetteNozzle, CorvetteNozzle],
    );
    const stabs: [number, number][] = stabilizers.map(() => [0, 0]);
    const held = [input.left, input.right];
    // All commanded Fission outlets ignite together, or none do. This is a
    // local prediction, not a production ignition, energy debit or contact.
    const commanded = options.engines.flatMap((id, pair) =>
      id === "fusion"
        ? held.flatMap((on, side) => (on ? [pair * 2 + side] : []))
        : [],
    );
    if (commanded.length && commanded.every((i) => tick >= ready[i])) {
      let dx = 0,
        dy = 0,
        torque = 0;
      for (const i of commanded) {
        const pair = layout.sidePairs[Math.floor(i / 2)];
        const sign = i % 2 === 0 ? 1 : -1;
        const direction = ship.rotation + sign * pair.angle * radians;
        dx += (Math.cos(direction) * PARTS.fusion.impulse) / mass;
        dy += (Math.sin(direction) * PARTS.fusion.impulse) / mass;
        torque += sign * sideLever(pair) * PARTS.fusion.impulse;
      }
      const speed = ship.vel.mag();
      const sq = dx * dx + dy * dy;
      const room = Math.max(0, ceiling * ceiling - speed * speed);
      const dot = ship.vel.x * dx + ship.vel.y * dy;
      const root = Math.sqrt(dot * dot + sq * room);
      const fraction = Math.min(
        1,
        Math.max(
          0,
          dot >= 0 ? (root + dot ? room / (root + dot) : 0) : (root - dot) / sq,
        ),
      );
      const nextSpin = Math.max(
        -maxTurn,
        Math.min(maxTurn, spin + torque / inertia),
      );
      if (fraction > 0 || nextSpin !== spin) {
        ship.vel.x += dx * fraction;
        ship.vel.y += dy * fraction;
        spin = nextSpin;
        for (const i of commanded) {
          ready[i] = tick + PARTS.fusion.recoveryTicks;
          engines[Math.floor(i / 2)][i % 2].kick = 1;
        }
      }
    }
    for (let sub = 0; sub < 4; sub++) {
      const command = Number(input.left) - Number(input.right);
      const angular = (unit * STABILIZER_STRENGTH * Math.abs(lever)) / inertia;
      const burn = angularBurn(command, spin, angular, dt);
      const side = -burn.direction * Math.sign(lever);
      const strength = burn.duty * STABILIZER_STRENGTH;
      let ix = 0,
        iy = 0,
        torque = 0;
      const continuous: {
        pair: number;
        side: number;
        thrust: number;
        direction: number;
        duty: number;
        ion: boolean;
      }[] = [];
      options.engines.forEach((id, pairIndex) => {
        const part = PARTS[id];
        if (part.response === "paid-ignition") return;
        const pair = layout.sidePairs[pairIndex];
        for (let s = 0; s < 2; s++) {
          const key = `${pairIndex}-${s}`;
          const duty = engineDuty(part, held[s], dt, timers, key);
          const sign = s === 0 ? 1 : -1;
          const direction = sign * pair.angle * radians;
          const thrust = part.ion ? unit * part.ion.strength : part.thrust;
          torque += sign * sideLever(pair) * thrust * duty;
          engines[pairIndex][s].charge =
            part.response === "delayed" && held[s]
              ? Math.min(1, timers[key] / part.chargeSeconds)
              : 0;
          if (part.ion) {
            ix += Math.cos(direction) * thrust * duty;
            iy += Math.sin(direction) * thrust * duty;
          }
          continuous.push({
            pair: pairIndex,
            side: s,
            thrust,
            direction,
            duty,
            ion: !!part.ion,
          });
        }
      });
      for (const [i, pair] of stabilizers.entries()) {
        const a = pair.angle * radians;
        ix -= strength * unit * Math.cos(a);
        iy -= side * strength * unit * Math.sin(a);
        stabs[i] = [side === -1 ? strength : 0, side === 1 ? strength : 0];
      }
      torque -= side * strength * lever * unit;
      const motion = advanceAngularMotion(
        ship.rotation,
        spin,
        (torque / inertia) * dt,
        maxTurn,
        dt,
        input.left === input.right && !!burn.duty,
      );
      ship.rotation = motion.angle;
      spin = motion.velocity;
      const combined = Math.hypot(ix, iy);
      const delivered =
        combined > 1e-10
          ? engineImpulse(
              ship,
              ship.rotation + Math.atan2(iy, ix),
              combined / mass,
              ceiling,
              dt,
            )
          : 0;
      for (const c of continuous) {
        engines[c.pair][c.side].output = c.ion ? c.duty * delivered : 0;
      }
      // Combine symmetric plasma to avoid ordering-dependent lateral drift.
      for (let p = 0; p < options.engines.length; p++) {
        const pair = continuous.filter((c) => c.pair === p && !c.ion);
        if (pair.length !== 2) continue;
        const [l, r] = pair;
        if (l.duty && l.duty === r.duty) {
          const delivery = engineImpulse(
            ship,
            ship.rotation,
            (2 * l.thrust * l.duty * Math.cos(l.direction)) / mass,
            ceiling,
            dt,
          );
          engines[p][0].output = engines[p][1].output = l.duty * delivery;
        } else
          for (const c of pair)
            if (c.duty) {
              engines[p][c.side].output =
                c.duty *
                engineImpulse(
                  ship,
                  ship.rotation + c.direction,
                  (c.thrust * c.duty) / mass,
                  ceiling,
                  dt,
                );
            }
      }
      onSubstep?.(burn.duty);
    }
    tick++;
    return { engines, stabilizers: stabs };
  }
  return {
    options,
    mass,
    inertia,
    ceiling,
    get spin() {
      return spin;
    },
    step,
  };
}
