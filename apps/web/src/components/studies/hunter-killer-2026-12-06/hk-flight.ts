import { type GameObject, Vec2 } from "@void-drift/core";
import {
  ASSEMBLED_ION_DEFAULTS,
  engineImpulse,
  ION_REFERENCE_MASS,
  PARTS,
  partIon,
  STABILIZER_STRENGTH,
} from "@void-drift/mode-a";
import {
  type BurnId,
  DT,
  inputAt,
  type Sample,
  TOTAL_TICKS,
} from "../../../lib/instrument";
import { BOW, SELECTED_STABILIZERS, slotsFor } from "./hull";

/**
 * The Hunter-Killer is not a game hull, so the game's flight function cannot
 * fly it. This repeats the game's laws for angled side engines, paid Fission
 * ignition and stabilizers (`applyBuildEngines`, `buyFissionIgnition` and
 * `stabilizerBurn` in mode-a) over the study's own geometry. It differs in
 * one place: several stabilizer pairs fire together, each from its own outlet.
 */
export interface HunterKillerFlight {
  /** Bare hull, before the fitted parts. */
  hullMass: number;
  /** Powered cruise ceiling in u/s, engines included. */
  ceiling: number;
  /** Turn rate cap in °/s; the game's is 180. */
  maxTurn: number;
  engine: "fusion" | "heavy-ion" | "ion";
  stabilizerPairs: 1 | 2;
}

/** What the flight laws read from a hull. */
export interface FlightGeometry {
  side: { x: number; y: number; angle: number };
  /** Stabilizer pairs, forward first; angle from aft towards outboard. */
  stabilizers: readonly { x: number; y: number; angle: number }[];
  /** Mass of everything fitted besides the two side engines. */
  otherMass: number;
  inertiaPerMass: number;
}
const LENGTH = 2 * BOW;
const WIDTH = 40;
/** The study's geometry with the given side engines in their own placement. */
export function hunterKillerGeometry(
  engine: HunterKillerFlight["engine"],
): FlightGeometry {
  const slots = slotsFor(engine);
  return {
    side: { x: slots.sideX, y: slots.sideY, angle: slots.sideAngle },
    stabilizers: SELECTED_STABILIZERS,
    otherMass: [slots.aftLeft, slots.aftRight].reduce(
      (sum, id) => sum + (id ? PARTS[id].mass : 0),
      0,
    ),
    // The game's box estimate, about the middle of the hull's length.
    inertiaPerMass: (LENGTH ** 2 + WIDTH ** 2) / 12,
  };
}

export function hunterKillerStats(
  flight: HunterKillerFlight,
  geometry: FlightGeometry = hunterKillerGeometry(flight.engine),
) {
  const mass =
    flight.hullMass + 2 * PARTS[flight.engine].mass + geometry.otherMass;
  const angle = (geometry.side.angle * Math.PI) / 180;
  const outlets = geometry.stabilizers
    .slice(0, flight.stabilizerPairs)
    .map((pair) => {
      const a = (pair.angle * Math.PI) / 180;
      const fx = -Math.cos(a);
      const fy = Math.sin(a);
      return { fx, fy, lever: pair.x * fy + pair.y * fx };
    });
  return {
    mass,
    ceiling: flight.ceiling,
    angle,
    /** Turning lever of one side engine's thrust line about the origin. */
    engineLever:
      Math.cos(angle) * geometry.side.y + Math.sin(angle) * geometry.side.x,
    outlets,
    stabilizerLever: outlets.reduce((sum, outlet) => sum + outlet.lever, 0),
  };
}

/** The game's `kickFraction`: the part of a kick that fits under the ceiling. */
function kickFraction(vel: Vec2, dx: number, dy: number, ceiling: number) {
  const kickSq = dx * dx + dy * dy;
  if (kickSq === 0) return 0;
  const speed = vel.mag();
  const gap = ceiling - speed;
  const room = gap > 4 * Number.EPSILON * speed ? gap * (ceiling + speed) : 0;
  const dot = vel.x * dx + vel.y * dy;
  if (kickSq + 2 * dot <= room) return 1;
  if (room === 0 && dot >= 0) return 0;
  const root = Math.sqrt(dot * dot + kickSq * room);
  return dot >= 0 ? room / (root + dot) : (root - dot) / kickSq;
}

export interface StepOutput {
  /** Continuous side-engine output, 0 to 1; zero for Fission. */
  left: number;
  right: number;
  /** Which outlet of each pair fires: -1 port, 1 starboard, 0 none. */
  stabilizerSide: number;
  stabilizer: number;
  /** A paid Fission group fired in this substep. */
  ignited: boolean;
}

/**
 * The engine half of a tick: changes velocity, rotation and spin, never
 * position. The caller moves the ship.
 */
export function hunterKillerStepper(
  flight: HunterKillerFlight,
  geometry: FlightGeometry = hunterKillerGeometry(flight.engine),
) {
  const stats = hunterKillerStats(flight, geometry);
  const { mass, ceiling, angle, engineLever, outlets, stabilizerLever } = stats;
  const acceleration = ASSEMBLED_ION_DEFAULTS.acceleration;
  const maxTurn = (flight.maxTurn * Math.PI) / 180;
  const inertia = mass * geometry.inertiaPerMass;
  const part = PARTS[flight.engine];
  const ion = partIon(part);
  const fission = part.response === "paid-ignition" ? part : undefined;
  let spin = 0;
  const readyAt = [0, 0];
  return {
    stats,
    get spin() {
      return spin;
    },
    substep(
      ship: GameObject,
      input: { left: boolean; right: boolean },
      dt: number,
      sub: number,
      tick: number,
    ): StepOutput {
      const held = [input.left, input.right];
      // Stabilizers assist a commanded turn and brake spin on release.
      const command = Number(input.left) - Number(input.right);
      const stabilizerAcceleration =
        ((acceleration * ION_REFERENCE_MASS) / mass) *
        STABILIZER_STRENGTH *
        Math.abs(stabilizerLever);
      const direction = command || -Math.sign(spin);
      const braking = !command && Math.abs(spin) >= 1e-10;
      const side =
        command || braking ? -direction * Math.sign(stabilizerLever) : 0;
      const duty = command
        ? 1
        : braking
          ? Math.min(
              1,
              Math.abs(spin) /
                ((stabilizerAcceleration / geometry.inertiaPerMass) * dt),
            )
          : 0;
      const strength = duty * STABILIZER_STRENGTH;
      let ix = 0;
      let iy = 0;
      let torque = 0;
      for (const outlet of outlets) {
        ix += strength * outlet.fx;
        iy += -side * strength * outlet.fy;
        torque +=
          -side * strength * outlet.lever * acceleration * ION_REFERENCE_MASS;
      }
      // Ion side engines burn while held: left at +angle, right at -angle.
      if (ion)
        for (const [index, on] of held.entries()) {
          if (!on) continue;
          const sign = index === 0 ? 1 : -1;
          ix += Math.cos(sign * angle) * ion.strength;
          iy += Math.sin(sign * angle) * ion.strength;
          torque +=
            acceleration *
            ION_REFERENCE_MASS *
            ion.strength *
            sign *
            engineLever;
        }
      spin = Math.max(
        -maxTurn,
        Math.min(maxTurn, spin + (torque / inertia) * dt),
      );
      if (input.left === input.right && duty && Math.abs(spin) < 1e-10)
        spin = 0;
      ship.rotation += spin * dt;
      const combined = Math.hypot(ix, iy);
      const delivered =
        combined > 1e-10
          ? engineImpulse(
              ship,
              ship.rotation + Math.atan2(iy, ix),
              (acceleration * ION_REFERENCE_MASS * combined) / mass,
              ceiling,
              dt,
            )
          : 0;
      // Fission: one paid ignition per commanded nozzle, once it has recovered.
      let ignited = false;
      if (fission && sub === 0) {
        const commanded = [0, 1].filter(
          (index) => held[index] && tick >= readyAt[index],
        );
        if (
          commanded.length &&
          commanded.length === held.filter(Boolean).length
        ) {
          let dx = 0;
          let dy = 0;
          let kick = 0;
          for (const index of commanded) {
            const sign = index === 0 ? 1 : -1;
            const heading = ship.rotation + sign * angle;
            dx += (Math.cos(heading) * fission.impulse) / mass;
            dy += (Math.sin(heading) * fission.impulse) / mass;
            kick += fission.impulse * sign * engineLever;
          }
          const fraction = kickFraction(ship.vel, dx, dy, ceiling);
          const nextSpin = Math.max(
            -maxTurn,
            Math.min(maxTurn, spin + kick / inertia),
          );
          if (fraction > 0 || nextSpin !== spin) {
            ship.vel.x += dx * fraction;
            ship.vel.y += dy * fraction;
            spin = nextSpin;
            for (const index of commanded)
              readyAt[index] = tick + fission.recoveryTicks;
            ignited = true;
          }
        }
      }
      return {
        left: ion && input.left ? delivered : 0,
        right: ion && input.right ? delivered : 0,
        stabilizerSide: side,
        stabilizer: strength,
        ignited,
      };
    },
  };
}

/** One burn from rest, without gravity or power limits. */
export function flyHunterKiller(
  flight: HunterKillerFlight,
  burn: BurnId,
  geometry: FlightGeometry = hunterKillerGeometry(flight.engine),
) {
  const stepper = hunterKillerStepper(flight, geometry);
  const ship = {
    pos: new Vec2(0, 0),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 16,
  };
  const samples: Sample[] = [];
  const ignitions: number[] = [];
  const record = () =>
    samples.push({
      x: ship.pos.x,
      y: ship.pos.y,
      vx: ship.vel.x,
      vy: ship.vel.y,
      heading: (ship.rotation * 180) / Math.PI,
      spin: (stepper.spin * 180) / Math.PI,
    });
  record();
  const dt = DT / 4;
  for (let tick = 0; tick < TOTAL_TICKS; tick++) {
    const input = inputAt(burn, tick);
    for (let sub = 0; sub < 4; sub++) {
      if (stepper.substep(ship, input, dt, sub, tick).ignited)
        ignitions.push(tick + 1);
      ship.pos.x += ship.vel.x * dt;
      ship.pos.y += ship.vel.y * dt;
    }
    record();
  }
  return { samples, ignitions, stats: stepper.stats };
}
