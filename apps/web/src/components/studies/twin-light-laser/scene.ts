import { Camera, type FxPass, Renderer } from "@void-drift/core";
import {
  defaultLoadout,
  FLIGHT_PASSES,
  type FlightFrame,
  FlightFx,
  type FlightLayerCanvases,
  type FlightPass,
  resizeFlightLayers,
  Simulation,
  stockSettings,
  WASP,
} from "@void-drift/mode-a";

import { drawGameField, PRACTICE_BACKGROUND } from "../../../lib/game-field";

type Context = CanvasRenderingContext2D;
export interface Experiment {
  name: string;
  barrel(ctx: Context, tick: number): void;
  emit(
    ctx: Context,
    pass: FxPass,
    tick: number,
    gap: number,
    muzzle: number,
    y: number,
  ): void;
  light(ctx: Context, tick: number, gap: number): void;
}

const nose = WASP.length;
const barrelLength = 11.75;

// Fit includes the fixtures and space for the contact effect around the armour.
export function projection(
  width: number,
  height: number,
  gap: number,
  zoom: number | "Fit",
) {
  const centre = (gap + WASP.fullLength - barrelLength) / 2;
  // Keep the experiment centred even when the 296px sheet covers the right edge.
  const scale =
    zoom === "Fit"
      ? Math.min(Math.max(1, width - 2 * 296) / (gap + 220), height / 220)
      : zoom;
  return { centre, scale };
}

// World coordinates run from the muzzle to the near surface.
export function stage(
  canvases: FlightLayerCanvases,
  experiment: Experiment,
  width: number,
  height: number,
  zoom: number | "Fit",
  gap: number,
) {
  const world = canvases.world?.getContext("2d");
  const fx = canvases.fx?.getContext("2d");
  const lfx = canvases.lfx?.getContext("2d");
  if (!world || !fx || !lfx || !width || !height) return;
  const layers = { world, fx, lfx, fxGlow: canvases.fxGlow };
  const renderer = new Renderer(world.canvas);
  const viewportWidth = Math.round((1080 * width) / height);
  resizeFlightLayers(layers, renderer, viewportWidth, 1080);
  const camera = new Camera({ viewportWidth, viewportHeight: 1080 });
  const { centre, scale } = projection(width, height, gap, zoom);
  camera.setActiveArea(null, null, width / viewportWidth);
  camera.zoom = (scale * viewportWidth) / width;

  function start() {
    const sim = new Simulation({
      ...stockSettings("wasp"),
      mode: "practice",
      loadout: defaultLoadout("wasp"),
      seed: 71,
    });
    sim.ship.pos.y -= 120;
    sim.ship.rotation = Math.PI;
    sim.start();
    return sim;
  }
  const sim = start();
  renderer.prepareStar(sim.star);
  const { x, y } = sim.ship.pos;
  const muzzle = x - nose - gap;
  camera.pos.set(muzzle + centre, y);
  const frame: FlightFrame = {
    layers,
    renderer,
    camera,
    sim,
    fx: new FlightFx(),
    lightOverlay(ctx, pass) {
      if (!pass.visible(muzzle + gap / 2, y, gap / 2 + 90, 90)) return;
      ctx.save();
      experiment.emit(ctx, pass, frame.sim.ticks, gap, muzzle, y);
      ctx.restore();
    },
  };
  const passes: FlightPass[] = [
    ...FLIGHT_PASSES,
    {
      id: "study-weapon",
      name: experiment.name,
      layer: "world",
      space: "world",
      source: "twin-light-laser/scene.ts",
      draws: "Weapon fitting",
      draw({ sim }, ctx) {
        ctx.translate(muzzle, y);
        experiment.barrel(ctx, sim.ticks);
      },
    },
    {
      id: "study-light",
      name: experiment.name,
      layer: "lfx",
      space: "world",
      source: "twin-light-laser/scene.ts",
      draws: "Live beam and contact",
      draw({ sim }, ctx) {
        ctx.translate(muzzle, y);
        experiment.light(ctx, sim.ticks, gap);
      },
    },
  ];
  let presented = false;
  return {
    centre: camera.getViewCentre(),
    draw(tick: number, playing: boolean) {
      if (tick < frame.sim.ticks) {
        frame.sim = start();
        frame.fx.clear();
        presented = false;
      }
      const { sim } = frame;
      while (sim.ticks < tick) {
        const previous = sim.ticks;
        sim.step({ leftThruster: false, rightThruster: false, fire: false });
        if (sim.ticks === previous) break;
        // Hold the target at the staged position throughout the exposure.
        sim.ship.pos.set(x, y);
        sim.ship.vel.set(0, 0);
        sim.ship.rotation = Math.PI;
        frame.fx.captureFission(sim);
        // Seek reconstructs a 60 Hz exposure. Live frames integrate elapsed
        // ticks together, just as FlightDeck does.
        if ((!playing || !presented) && sim.ticks < tick)
          drawGameField(frame, PRACTICE_BACKGROUND, {
            passes,
            include: (pass) => pass.layer === "fx",
            presentFx: false,
          });
      }
      drawGameField(frame, PRACTICE_BACKGROUND, { passes });
      presented = true;
    },
  };
}
