import { FIGHTER_MK1_DRAWING, type GameObject, Vec2 } from "@void-drift/core";
import {
  ASSEMBLED_ION_DEFAULTS,
  advanceAngularMotion,
  angularBurn,
  buildStats,
  engineImpulse,
  type FlightLoadout,
  flightChassis,
  ION_REFERENCE_MASS,
  PARTS,
  STABILIZER_STRENGTH,
} from "@void-drift/mode-a";
import {
  type BurnId,
  DT,
  inputAt,
  type Sample,
  TOTAL_TICKS,
} from "../../../lib/instrument";
import type { Mk2Slots } from "./mk2-slots";

/**
 * The game flies one stabilizer pair on the Fighter, so it cannot fly the Mk.2
 * with a second. This repeats the game's `applyBuildEngines` for Light ion
 * and the other ion engines, side and aft, and `stabilizerBurn`, with the
 * stabilizer outlets given by the study. Several pairs fire together as the
 * A/H-K Mk.1's two do: their forces and levers add, and the burn is sized by
 * the summed lever. Without power limits or fitted parts other than engines.
 */

/** A mirrored stabilizer pair in ship-local units: +x forward, +y starboard. */
export interface Outlet {
  x: number;
  y: number;
  /** Degrees from aft towards outboard: 0 pushes the bow aft, 90 sideways. */
  angle: number;
}

/** The Fighter's own pair, at x 34 following the bow edge from (-18, 20) to (48, 0). */
export const FIGHTER_OUTLET: Outlet = {
  x: 34,
  y: 2.5,
  angle: (Math.atan2(66, 20) * 180) / Math.PI,
};
/** The Mk.2's fixed pair, selected in 02.4. */
export const FIXED_OUTLET: Outlet = { x: 29, y: 5.5, angle: 73 };
/** The Mk.2's forward pair, under consideration in 02.4. */
export const FORWARD_OUTLET: Outlet = { x: 35.5, y: 3.5, angle: 73 };

/** Force direction and turning lever about the origin, as the game computes them. */
export function outletGeometry(outlet: Outlet) {
  const a = (outlet.angle * Math.PI) / 180;
  const fx = -Math.cos(a);
  const fy = Math.sin(a);
  return { fx, fy, lever: outlet.x * fy + outlet.y * fx };
}

/** The game's rotational inertia per unit mass for the Fighter's hull bounds. */
export const FIGHTER_INERTIA_PER_MASS = (() => {
  const xs = FIGHTER_MK1_DRAWING.hull.map((point) => point[0]);
  const ys = FIGHTER_MK1_DRAWING.hull.map((point) => point[1]);
  const nose = Math.max(...xs);
  const stern = Math.min(...xs);
  const width = 2 * Math.max(...ys.map(Math.abs));
  return ((nose - stern) ** 2 + width ** 2) / 12 + ((nose + stern) / 2) ** 2;
})();

/**
 * Where the mirrored side engines sit, in the game's chassis terms: the port
 * engine at (x, -out) turned by `angle`, the starboard one at (x, out) by its
 * negative. The thrust direction and turning lever come from it.
 */
export interface SidePlacement {
  /** Ship-local x, +x forward. */
  x: number;
  /** Distance out from the centreline. */
  out: number;
  /** Degrees, as the game's chassis `angle`. */
  angle: number;
}

/** A ship's own side placement as the game holds it, unrounded. */
export function chassisSide(loadout: FlightLoadout): SidePlacement {
  const chassis = flightChassis(loadout);
  return { x: chassis.sideX, out: chassis.arm, angle: chassis.angle };
}

/** The side placement of a study slot layout. */
export function slotsSide(slots: Mk2Slots): SidePlacement {
  return { x: slots.sideX, out: slots.sideY, angle: slots.sideAngle };
}

/** Turning lever of one side engine about the origin, as the game computes it. */
export function sideLever(side: SidePlacement) {
  const angle = (side.angle * Math.PI) / 180;
  return Math.cos(angle) * side.out + Math.sin(angle) * side.x;
}

export interface Mk2Fitting {
  loadout: FlightLoadout;
  /** Side engine placement; the loadout's chassis is used for nothing else here. */
  side: SidePlacement;
  outlets: readonly Outlet[];
  inertiaPerMass: number;
}

/** What the plumes need from one substep. */
export interface Mk2StepOutput {
  /** Side-engine output, 0 to 1: the delivered share of the commanded push. */
  left: number;
  right: number;
  /** Aft engines' output; zero when none is fitted or they are not burning. */
  aft: number;
  /** Which outlet of each pair fires: -1 port, 1 starboard, 0 none. */
  stabilizerSide: number;
  /** Stabilizer strength, 0 to the game's `STABILIZER_STRENGTH`. */
  stabilizer: number;
}

/**
 * The engine half of a tick: changes velocity, rotation and spin, never
 * position. The caller moves the ship. One stepper flies one burn: it owns the
 * spin.
 */
export function mk2Stepper(fitting: Mk2Fitting) {
  const { loadout, outlets, inertiaPerMass } = fitting;
  const stats = buildStats(loadout);
  const settings = ASSEMBLED_ION_DEFAULTS;
  const geometry = outlets.map(outletGeometry);
  const lever = geometry.reduce((sum, g) => sum + g.lever, 0);
  const sumFx = geometry.reduce((sum, g) => sum + g.fx, 0);
  const sumFy = geometry.reduce((sum, g) => sum + g.fy, 0);
  const angle = (fitting.side.angle * Math.PI) / 180;
  const mainLever = sideLever(fitting.side);
  const maxTurn = ((stats.maxTurn ?? settings.maxTurn) * Math.PI) / 180;
  const unit = settings.acceleration * ION_REFERENCE_MASS;
  const strengthOf = (id: keyof typeof PARTS) => {
    const part = PARTS[id];
    if (part.response === "paid-ignition" || !part.ion)
      throw new Error(`${id} is not an ion engine`);
    return part.ion.strength;
  };
  const side = strengthOf(loadout.side as keyof typeof PARTS);
  const aft = loadout.aft
    .filter((id) => id && PARTS[id].category === "E")
    .map((id) => strengthOf(id as keyof typeof PARTS));
  let spin = 0;
  return {
    stats,
    get spin() {
      return spin;
    },
    substep(
      ship: GameObject,
      input: { left: boolean; right: boolean },
      dt: number,
    ): Mk2StepOutput {
      const command = Number(input.left) - Number(input.right);
      // Stabilizers assist a commanded turn and brake spin on release.
      let burnSide = 0;
      let burnDuty = 0;
      if (outlets.length && (command || Math.abs(spin) >= 1e-10)) {
        const angular =
          ((unit / stats.mass) * STABILIZER_STRENGTH * Math.abs(lever)) /
          inertiaPerMass;
        const b = angularBurn(command, spin, angular, dt);
        burnSide = -b.direction * Math.sign(lever);
        burnDuty = b.duty;
      }
      let ix = 0;
      let iy = 0;
      let torque = 0;
      if (input.left) {
        ix += Math.cos(angle) * side;
        iy += Math.sin(angle) * side;
        torque += unit * side * mainLever;
      }
      if (input.right) {
        ix += Math.cos(-angle) * side;
        iy += Math.sin(-angle) * side;
        torque += unit * side * -mainLever;
      }
      // Aft engines burn together unless linked, then with either command.
      const aftHeld = loadout.linkedEngines
        ? input.left || input.right
        : input.left && input.right;
      if (aftHeld) for (const strength of aft) ix += strength;
      const strength = burnDuty * STABILIZER_STRENGTH;
      ix += strength * sumFx;
      iy += -burnSide * strength * sumFy;
      torque += -burnSide * strength * lever * unit;
      const motion = advanceAngularMotion(
        ship.rotation,
        spin,
        (torque / (stats.mass * inertiaPerMass)) * dt,
        maxTurn,
        dt,
        input.left === input.right && !!burnDuty,
      );
      spin = motion.velocity;
      ship.rotation = motion.angle;
      const combined = Math.hypot(ix, iy);
      const delivered =
        combined > 1e-10
          ? engineImpulse(
              ship,
              ship.rotation + Math.atan2(iy, ix),
              (unit * combined) / stats.mass,
              stats.poweredCruiseCeiling,
              dt,
            )
          : 0;
      return {
        left: input.left ? delivered : 0,
        right: input.right ? delivered : 0,
        aft: aftHeld && aft.length ? delivered : 0,
        stabilizerSide: burnSide,
        stabilizer: strength,
      };
    },
  };
}

/** One burn from rest, 14 s at 60 Hz with four substeps, as the instrument flies it. */
export function flyFitting(fitting: Mk2Fitting, burn: BurnId): Sample[] {
  const stepper = mk2Stepper(fitting);
  const dt = DT / 4;
  const ship = {
    pos: new Vec2(0, 0),
    vel: new Vec2(0, 0),
    acc: new Vec2(0, 0),
    rotation: 0,
    radius: 16,
  };
  const samples: Sample[] = [];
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
  for (let tick = 0; tick < TOTAL_TICKS; tick++) {
    const input = inputAt(burn, tick);
    for (let sub = 0; sub < 4; sub++) {
      stepper.substep(ship, input, dt);
      ship.pos.x += ship.vel.x * dt;
      ship.pos.y += ship.vel.y * dt;
    }
    record();
  }
  return samples;
}
