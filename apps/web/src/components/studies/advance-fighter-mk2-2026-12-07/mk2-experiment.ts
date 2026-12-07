import type { PlumeEmitter } from "@void-drift/core";
import {
  BUILD_FLIGHT_SCALE,
  type BuildMount,
  buildMounts,
  buildPlumeEmitters,
  drawStabilizerSlits,
  ENGINE_ACCENT,
  ENGINE_ART,
  type FlightLoadout,
  LIGHT_ION_BEAM,
  PARTS,
  STEP,
} from "@void-drift/mode-a";
import type { FlightExperiment } from "../../../lib/flight-scene/experiment";
import {
  FIGHTER_INERTIA_PER_MASS,
  FIXED_OUTLET,
  FORWARD_OUTLET,
  mk2Stepper,
  outletGeometry,
} from "./mk2-flight";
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
  left: -20.8125,
  width: 41.625,
  length: 76.5625,
  /** The viewBox's top edge sits on the Fighter's nose, ship-local x. */
  nose: 48,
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
  const image = new Image();
  image.onload = () => {
    const raster = document.createElement("canvas");
    raster.width = Math.ceil(MK2_ART.width * MK2_ART.pixelsPerUnit);
    raster.height = Math.ceil(MK2_ART.length * MK2_ART.pixelsPerUnit);
    raster
      .getContext("2d")
      ?.drawImage(image, 0, 0, raster.width, raster.height);
    artwork = raster;
  };
  image.onerror = () => {
    loading = false;
  };
  image.src = MK2_ART.src;
}

/** One fitted engine at its Fighter mount, in the game's own artwork. */
function drawEngine(ctx: CanvasRenderingContext2D, mount: BuildMount) {
  if (!mount.part) return;
  const pose = mount.key === "left" ? 1 : mount.key === "right" ? 2 : 3;
  ctx.save();
  ctx.translate(mount.x, mount.y);
  ctx.rotate(mount.angle);
  ctx.translate(PARTS[mount.part].mount, 0);
  for (const face of ENGINE_ART[mount.part][pose]) {
    ctx.fillStyle =
      face.color === "currentColor"
        ? mount.part === "fusion"
          ? ENGINE_ACCENT.fusion
          : ENGINE_ACCENT.plasma
        : face.color;
    ctx.beginPath();
    face.points.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * The Advance Fighter Mk.2 as a Flight scene study hull: the study's model of
 * the game's laws moves the staged ship over Fighter chassis values, and the
 * study draws the first draft over the Fighter's mounts. Power limits and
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
        outlets,
        inertiaPerMass: FIGHTER_INERTIA_PER_MASS,
      });
      // The game's nozzle geometry at the Fighter's mounts: left, right, then
      // any aft engines. The loadout carries no stabilizers, so these are all.
      const engines: PlumeEmitter[] = buildPlumeEmitters(
        loadout as FlightLoadout,
      );
      const stabilizerOutlets: PlumeEmitter[] = pairs.flatMap((pair) =>
        [-1, 1].map((side) => ({
          beam: LIGHT_ION_BEAM,
          x: (pair.x - pair.fx) * BUILD_FLIGHT_SCALE,
          y: (side * pair.y + side * pair.fy) * BUILD_FLIGHT_SCALE,
          angle: Math.atan2(-side * pair.fy, pair.fx),
          output: 0,
        })),
      );
      const emitters = [...engines, ...stabilizerOutlets];
      const mounts = buildMounts(loadout as FlightLoadout).filter(
        (mount) => mount.part && PARTS[mount.part].category === "E",
      );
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
          for (const mount of mounts)
            if (mount.group === "side") drawEngine(ctx, mount);
          if (artwork) {
            // ShipCAD +x is starboard and -y is forward; ship-local +x is
            // forward and +y starboard, so a quarter turn about the nose.
            ctx.save();
            ctx.translate(MK2_ART.nose, 0);
            ctx.rotate(Math.PI / 2);
            ctx.drawImage(
              artwork,
              MK2_ART.left,
              0,
              MK2_ART.width,
              MK2_ART.length,
            );
            ctx.restore();
          }
          for (const mount of mounts)
            if (mount.group === "aft") drawEngine(ctx, mount);
          for (const pair of pairs) drawStabilizerSlits(ctx, pair);
        },
      };
    },
  };
}
