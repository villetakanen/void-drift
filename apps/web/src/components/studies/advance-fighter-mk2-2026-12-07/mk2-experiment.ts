import type { PlumeEmitter } from "@void-drift/core";
import { STABILIZER_OUTLET_DEPTH } from "@void-drift/core";
import {
  type BuildMount,
  drawStabilizerSlits,
  LIGHT_ION_BEAM,
  nozzleOffset,
  PARTS,
  partIon,
  STEP,
} from "@void-drift/mode-a";
import type { FlightExperiment } from "../../../lib/flight-scene/experiment";
import {
  FIGHTER_INERTIA_PER_MASS,
  FIXED_OUTLET,
  FORWARD_OUTLET,
  mk2Stepper,
  outletGeometry,
  slotsSide,
} from "./mk2-flight";
import {
  drawMk2Ship,
  loadMk2Hull,
  type Mk2Slots,
  mk2Mounts,
  SELECTED_SLOTS,
} from "./mk2-slots";
import { fighter } from "./mk2-tracks";

export interface Mk2Flight {
  /** 1 is the fixed pair alone; 2 adds the forward pair. */
  pairs: 1 | 2;
  /** Light ion side engines only, or with both aft Light ions. */
  aft: boolean;
}

/** The Mk.2 first draft with lettering, a ShipCAD SVG: +x starboard, -y forward. */
export const MK2_ART = {
  src: "/studies/advance-fighter-mk2-2026-12-07/02-3-lettering-both.svg",
  left: -13.528125,
  width: 27.05625,
  length: 49.765625,
  /** The viewBox's top edge sits on the Fighter's nose, ship-local x. */
  nose: 31.2,
  /** Raster pixels per hull unit: above the largest view's pixels per unit. */
  pixelsPerUnit: 8,
} as const;

/** The loadout a configuration flies: the game's Fighter, no stabilizer of its own. */
export function mk2Loadout(flight: Mk2Flight) {
  return { ...fighter(flight.aft), stabilizers: false };
}

export function mk2Outlets(pairs: 1 | 2) {
  return pairs === 1 ? [FIXED_OUTLET] : [FIXED_OUTLET, FORWARD_OUTLET];
}

let artwork: HTMLCanvasElement | null = null;
let loading = false;
/** Rasterises the artwork once, when first wanted; nothing is drawn until then. */
function loadArtwork() {
  if (artwork || loading || typeof document === "undefined") return;
  loading = true;
  loadMk2Hull().then(
    (raster) => {
      artwork = raster;
    },
    () => {
      loading = false;
    },
  );
}

/** The selected slots with the parts a configuration flies: engines only. */
export function mk2FlownSlots(flight: Mk2Flight): Mk2Slots {
  const aft = flight.aft ? "ion" : null;
  return {
    ...SELECTED_SLOTS,
    engine: "ion",
    aftLeft: aft,
    aftRight: aft,
    hullLeft: null,
    hullRight: null,
  };
}

/** The engine mounts, left, right, then any aft ones, at the selected slots. */
export function mk2EngineMounts(flight: Mk2Flight): BuildMount[] {
  return mk2Mounts(mk2FlownSlots(flight)).filter(
    (mount) => mount.part && PARTS[mount.part].category === "E",
  );
}

/** The game's nozzle geometry over the study's mounts, as the precedent does. */
export function mk2EnginePlumes(flight: Mk2Flight): PlumeEmitter[] {
  return mk2EngineMounts(flight).map((mount) => {
    const part = mount.part ? PARTS[mount.part] : undefined;
    const offset = (part?.mount ?? 0) - nozzleOffset(mount);
    return {
      style: "default",
      beam: part ? partIon(part)?.beam : undefined,
      x: mount.x + offset * Math.cos(mount.angle),
      y: mount.y + offset * Math.sin(mount.angle),
      angle: mount.angle,
      output: 0,
    };
  });
}

/**
 * The Advance Fighter Mk.2 as a Flight scene study hull: the study's model of
 * the game's laws moves the staged ship over Fighter chassis values and the selected side engines, and the
 * study draws the first draft over the selected slots. Power limits and
 * fittings other than engines are not modelled.
 */
export function mk2Experiment(flight: Mk2Flight): FlightExperiment {
  const loadout = mk2Loadout(flight);
  const outlets = mk2Outlets(flight.pairs);
  const pairs = outlets.map((outlet) => {
    const { fx, fy } = outletGeometry(outlet);
    return { x: outlet.x, y: outlet.y, fx, fy };
  });
  return {
    label: `Advance Fighter Mk.2 study hull, ${flight.aft ? "side and aft" : "side"} engines, ${flight.pairs} stabilizer pair(s)`,
    create() {
      loadArtwork();
      const stepper = mk2Stepper({
        loadout,
        side: slotsSide(SELECTED_SLOTS),
        outlets,
        inertiaPerMass: FIGHTER_INERTIA_PER_MASS,
      });
      // Left, right, then any aft engines, at the selected slots.
      const engines = mk2EnginePlumes(flight);
      const stabilizerOutlets: PlumeEmitter[] = pairs.flatMap((pair) =>
        [-1, 1].map((side) => ({
          beam: LIGHT_ION_BEAM,
          x: pair.x - STABILIZER_OUTLET_DEPTH * pair.fx,
          y: side * pair.y + side * STABILIZER_OUTLET_DEPTH * pair.fy,
          angle: Math.atan2(-side * pair.fy, pair.fx),
          output: 0,
        })),
      );
      const emitters = [...engines, ...stabilizerOutlets];
      const slots = mk2FlownSlots(flight);
      return {
        step(sim, _tick, input) {
          let output = stepper.substep(sim.ship, input, STEP / 4);
          for (let sub = 1; sub < 4; sub++)
            output = stepper.substep(sim.ship, input, STEP / 4);
          engines[0].output = output.left;
          engines[1].output = output.right;
          for (const aft of engines.slice(2)) aft.output = output.aft;
          for (const [index, outlet] of stabilizerOutlets.entries())
            outlet.output =
              output.stabilizerSide === (index % 2 === 0 ? -1 : 1)
                ? output.stabilizer
                : 0;
          sim.plume.stepMounted(STEP, sim.ship, emitters);
        },
        drawShip(ctx) {
          // Side engines sit under the hull, aft engines over it.
          drawMk2Ship(ctx, slots, artwork);
          for (const pair of pairs) drawStabilizerSlits(ctx, pair);
        },
      };
    },
  };
}
