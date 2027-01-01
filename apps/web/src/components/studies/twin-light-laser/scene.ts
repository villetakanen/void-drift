import {
  Camera,
  createCloudedWorld,
  createRockMaterial,
  type FxPass,
  PLANET_MAPS,
  Renderer,
} from "@void-drift/core";
import {
  buildHullPoints,
  castDerelict,
  defaultLoadout,
  drawDerelict,
  FLIGHT_PASSES,
  type FlightFrame,
  FlightFx,
  type FlightLayerCanvases,
  type FlightPass,
  getDerelictRadius,
  LoadoutSchema,
  resizeFlightLayers,
  Simulation,
  STEP,
  stockSettings,
  WASP,
} from "@void-drift/mode-a";

import { planetAppearances } from "../../../lib/assets/planet-appearances";
import { createPracticeVenus } from "../../../lib/assets/practice-venus";
import { drawGameField, PRACTICE_BACKGROUND } from "../../../lib/game-field";

type Context = CanvasRenderingContext2D;
export interface Experiment {
  name: string;
  sampleFx?(tick: number): boolean;
  target?(tick: number): { angle: number; offset: number };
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

export type Target = "wasp" | "fighter-mk2" | "derelict";
const fighter = LoadoutSchema.parse({
  ...defaultLoadout("fighter-mk2"),
  hull: ["light-ion-cannon", "light-ion-cannon"],
  aft: ["ion", "ion"],
});
const fighterNose = Math.max(...buildHullPoints("fighter-mk2").map(([x]) => x));
const wreck = { kind: "wreck", x: 0, y: 0, rotation: 0 } as const;
function wreckContact() {
  const radius = getDerelictRadius(wreck);
  const hit = castDerelict(
    wreck,
    { x: -radius, y: 0 },
    { x: 1, y: 0 },
    0,
    2 * radius,
  );
  if (!hit) throw new Error("The reference ray misses the derelict");
  return -hit.surfaceX;
}

const barrelLength = 11.75;

// Keep the Practice painters across seeks and changes to the weapon.
export async function practiceMaterials() {
  const [mercury, venus, cradle] = await Promise.allSettled([
    createRockMaterial(PLANET_MAPS.mercuryGround),
    Promise.resolve().then(() => createPracticeVenus(true)),
    createCloudedWorld(PLANET_MAPS.cradleGround, PLANET_MAPS.cradleClouds),
  ]);
  return {
    mercury: mercury.status === "fulfilled" ? mercury.value : undefined,
    venus: venus.status === "fulfilled" ? venus.value : undefined,
    cradle: cradle.status === "fulfilled" ? cradle.value : undefined,
  };
}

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
  materials?: Awaited<ReturnType<typeof practiceMaterials>>,
  target?: Target,
  focus: "strike" | "pivot" = "strike",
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

  const derelict = target === "derelict";
  const nose = target === "fighter-mk2" ? fighterNose : WASP.length;
  function start() {
    const sim = new Simulation({
      ...stockSettings(target === "fighter-mk2" ? target : "wasp"),
      mode: "practice",
      loadout: target === "fighter-mk2" ? fighter : defaultLoadout("wasp"),
      seed: 71,
    });
    // Register the nose at the same point in world space for either ship.
    sim.ship.pos.x += nose - WASP.length;
    sim.ship.pos.y -= 120;
    sim.ship.rotation = Math.PI;
    sim.start();
    return sim;
  }
  const sim = start();
  renderer.prepareStar(sim.star);
  const { x, y } = sim.ship.pos;
  const muzzle = x - nose - gap;
  const wreckX = derelict ? muzzle + gap + wreckContact() : 0;
  // Hold the strike at the same screen position for every armour sample.
  // Fit and the earlier whole-shot comparison still frame both fixtures.
  const origin = focus === "pivot" ? (derelict ? wreckX : x) : muzzle;
  camera.pos.set(
    focus === "pivot"
      ? origin
      : muzzle + (target && zoom !== "Fit" ? gap : centre),
    y,
  );
  const frame: FlightFrame = {
    layers,
    renderer,
    camera,
    sim,
    bodyAppearances: materials && planetAppearances(sim.planets, materials),
    fx: new FlightFx(),
    lightOverlay(ctx, pass) {
      if (derelict && pass.visible(wreckX, y, 60))
        drawDerelict(
          ctx,
          wreckX,
          y,
          wreck.rotation,
          frame.sim.ticks * STEP,
          "light",
          pass,
        );
      if (!pass.visible(muzzle + gap / 2, y, gap / 2 + 90, 90)) return;
      ctx.save();
      experiment.emit(ctx, pass, frame.sim.ticks, gap, muzzle, y);
      ctx.restore();
    },
  };
  // Practice has no salvage encounter. Stage one intact wreck with the
  // production painter in the same world, light and aperture passes.
  function wreckPass(pass: FlightPass): FlightPass {
    if (
      pass.id !== "derelicts" &&
      pass.id !== "derelict-apertures" &&
      pass.id !== "aperture-cut"
    )
      return pass;
    return {
      ...pass,
      draw({ sim }, ctx) {
        if (pass.id === "aperture-cut")
          ctx.globalCompositeOperation = "destination-out";
        drawDerelict(
          ctx,
          wreckX,
          y,
          wreck.rotation,
          sim.ticks * STEP,
          pass.id === "derelicts" ? "body" : "aperture",
        );
      },
    };
  }
  const passes: FlightPass[] = [
    ...(derelict
      ? FLIGHT_PASSES.filter((pass) => pass.id !== "ship").map(wreckPass)
      : FLIGHT_PASSES),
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
        ctx.translate(origin, y);
        experiment.light(ctx, sim.ticks, gap);
      },
    },
  ];
  let presented = false;
  let elapsed = 0;
  return {
    centre: camera.getViewCentre(),
    draw(position: number, playing: boolean, loopTicks = 0) {
      // Keep the ray's FX history across playback loops. A backward seek
      // still rebuilds only the requested portion of the timeline.
      if (playing && position + elapsed < frame.sim.ticks) elapsed += loopTicks;
      let tick = position + elapsed;
      if (tick < frame.sim.ticks) {
        elapsed = 0;
        tick = position;
        frame.sim = start();
        frame.fx.clear();
        presented = false;
      }
      const { sim } = frame;
      while (sim.ticks < tick) {
        const previous = sim.ticks;
        sim.step({ leftThruster: false, rightThruster: false, fire: false });
        if (sim.ticks === previous) break;
        // Pivot the fixture about the nose so the strike stays registered.
        const pose = experiment.target?.(sim.ticks);
        const angle = pose?.angle ?? 0;
        sim.ship.pos.set(
          x + nose * (Math.cos(angle) - 1),
          y + nose * Math.sin(angle) + (pose?.offset ?? 0),
        );
        sim.ship.vel.set(0, 0);
        sim.ship.rotation = Math.PI + angle;
        frame.fx.captureFission(sim);
        // FX weights fresh light by elapsed time. Sample the quiet tick
        // before a ray too, so a skipped frame cannot brighten the shot.
        if (
          sim.ticks < tick &&
          (!playing ||
            !presented ||
            experiment.sampleFx?.(sim.ticks) ||
            experiment.sampleFx?.(sim.ticks + 1))
        )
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
