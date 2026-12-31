<script lang="ts">
import {
  Camera,
  COLOR,
  createCloudedWorld,
  DEFAULT_ROCK_BODY_LIGHTING,
  PLANET_MAPS,
  Renderer,
} from "@void-drift/core";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import {
  FlightFx,
  type FlightLayerCanvases,
  resizeFlightLayers,
  STEP,
} from "@void-drift/mode-a";
import { onMount } from "svelte";
import { planetAppearances } from "../../lib/assets/planet-appearances";
import { drawGameField, PRACTICE_BACKGROUND } from "../../lib/game-field";
import GameField from "../GameField.svelte";
import { type Fleet, type Model, PhysicsBench } from "./physics-bench";
import { percentile } from "./render-performance-metrics";

let _props: { "client:load"?: boolean } = $props();
let canvases = $state<FlightLayerCanvases>({});
let fleet = $state<Fleet>("18 Bugs");
const roster = $derived(
  fleet === "Mixed"
    ? "6 Bugs · 6 Wasps · 4 Fighter Mk.2s · 2 Pursuits"
    : "18 Bugs",
);
let model = $state<Model>("Current");
let running = $state(true);
let overlay = $state(false);
let ready = $state(false);
let error = $state(false);
let reset = () => {},
  toggle = () => {},
  paint = () => {};
const labels = [
  "Frame interval",
  "Simulation",
  "Collisions",
  "Targeting & weapons",
  "Rendering",
];
let timings = $state<number[][]>([]);
let samples = $state(0),
  stalls = $state(0),
  elapsed = $state(0);
let population = $state({ gravity: 18, air: 0 });
let rates = $state([0, 0, 0]);

onMount(() => {
  const world = canvases.world?.getContext("2d"),
    fxLayer = canvases.fx?.getContext("2d"),
    lfx = canvases.lfx?.getContext("2d");
  if (!world || !fxLayer || !lfx) throw new Error("Missing flight layers");
  const layers = { world, fx: fxLayer, lfx, fxGlow: canvases.fxGlow };
  const renderer = new Renderer(world.canvas);
  const camera = new Camera({ viewportWidth: 1280, viewportHeight: 720 });
  camera.pos.set(960, 540);
  camera.zoom = 2;
  const fx = new FlightFx();
  let disposed = false,
    frame = 0;
  let material: Awaited<ReturnType<typeof createCloudedWorld>> | undefined;
  let appearances: ReturnType<typeof planetAppearances>;
  let bench: PhysicsBench;
  let last: number | undefined,
    carry = 0,
    published = 0;
  const history: number[][] = [];
  function publish() {
    samples = history.length;
    stalls = history.filter((row) => row[0] > 33.34).length;
    timings = labels.map((_, i) => {
      const values = history.map((row) => row[i]);
      return [
        percentile(values, 0.5),
        percentile(values, 0.95),
        Math.max(0, ...values),
      ];
    });
    elapsed = bench.sim.ticks * STEP;
    population = bench.population;
    rates = [bench.shipContacts, bench.planetContacts, bench.shots].map((n) =>
      elapsed ? n / elapsed : 0,
    );
  }
  paint = () => {
    drawGameField(
      {
        layers,
        renderer,
        camera,
        sim: bench.sim,
        fx,
        bodyAppearances: appearances,
      },
      PRACTICE_BACKGROUND,
    );
    if (!overlay) return;
    world.save();
    camera.applyTransform(world);
    world.strokeStyle = COLOR.resourceHull;
    world.lineWidth = 1 / camera.zoom;
    world.beginPath();
    world.arc(960, 540, bench.earth.radius, 0, Math.PI * 2);
    world.stroke();
    for (const [i, { ship }] of bench.sim.opponents.entries()) {
      const shape = bench.shapes[i];
      world.save();
      world.translate(ship.pos.x, ship.pos.y);
      world.rotate(ship.rotation);
      world.beginPath();
      if (shape.pieces) {
        for (const piece of shape.pieces) {
          world.moveTo(...piece[0]);
          for (const point of piece) world.lineTo(...point);
          world.closePath();
        }
      } else world.arc(0, 0, shape.radius, 0, Math.PI * 2);
      world.stroke();
      world.restore();
    }
    world.restore();
  };
  reset = () => {
    bench = new PhysicsBench(model, fleet);
    appearances = planetAppearances(bench.sim.planets, { cradle: material });
    resizeFlightLayers(layers, renderer, 1280, 720);
    fx.clear();
    history.length = 0;
    last = undefined;
    carry = 0;
    publish();
    paint();
  };
  toggle = () => {
    running = !running;
    last = undefined;
    publish();
  };
  function tick(now: number) {
    if (running && last !== undefined) {
      const interval = now - last;
      // Bound catch-up so a slow contact solver cannot monopolise the UI.
      carry = Math.min(carry + interval / 1000, 2 * STEP);
      const start = performance.now();
      bench.collisionMs = bench.weaponMs = 0;
      while (carry >= STEP) {
        bench.step();
        carry -= STEP;
      }
      const render = performance.now();
      paint();
      history.push([
        interval,
        render - start,
        bench.collisionMs,
        bench.weaponMs,
        performance.now() - render,
      ]);
      if (history.length > 600) history.shift();
      if (now - published > 250) {
        publish();
        published = now;
      }
    }
    last = running ? now : undefined;
    frame = requestAnimationFrame(tick);
  }
  createCloudedWorld(PLANET_MAPS.earthGround, PLANET_MAPS.cradleClouds)
    .then((value) => {
      if (disposed) {
        value.painter.dispose();
        return;
      }
      material = value;
      value.painter.prepareLighting(DEFAULT_ROCK_BODY_LIGHTING);
      reset();
      ready = true;
      frame = requestAnimationFrame(tick);
    })
    .catch((reason) => {
      error = true;
      console.error(reason);
    });
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    material?.painter.dispose();
  };
});
</script>

<section aria-label="Physics Bench">
  <div class="controls">
    <SegmentedControl
      label="Fleet"
      options={["18 Bugs", "Mixed"]}
      bind:value={
        () => fleet,
        (value) => {
  fleet = value === "Mixed" ? "Mixed" : "18 Bugs";
  if (ready) reset();
}
      }
    />
    <SegmentedControl
      label="Collision model"
      options={["Legacy", "Current"]}
      bind:value={
        () => model,
        (value) => {
  model = value === "Legacy" ? "Legacy" : "Current";
  if (ready) reset();
}
      }
    />
    <button
      type="button"
      class="btn btn-primary"
      disabled={!ready}
      onclick={() => toggle()}
    >
      {running ? "Pause" : "Run"}
    </button>
    <button
      type="button"
      class="btn btn-ghost"
      disabled={!ready}
      onclick={() => reset()}
    >
      Reset scene
    </button>
    <label for="geometry"
      >Collision geometry
      <Switch
        id="geometry"
        bind:checked={
          () => overlay,
          (value) => {
  overlay = value;
  if (ready) paint();
}
        }
      /></label
    >
    <strong>{elapsed.toFixed(1)} s</strong>
  </div>
  <div class="stage">
    <GameField
      background={PRACTICE_BACKGROUND}
      cameraX={960}
      cameraY={540}
      width={1920}
      bind:canvases
      label={`${roster} flying around Earth with Ion Point Defence`}
    />
    {#if !ready}
      <p>{error ? "Could not prepare Earth." : "Preparing Earth…"}</p>
    {/if}
  </div>
  <div class="readings">
    <table>
      <thead>
        <tr>
          <th>Per frame · ms</th>
          <th>Median</th>
          <th>p95</th>
          <th>Max</th>
        </tr>
      </thead>
      <tbody>
        {#each labels as label, i}
          <tr>
            <th>{label}</th>
            {#each timings[i] ?? [0, 0, 0] as value}
              <td>{value.toFixed(2)}</td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
    <div>
      <p>{roster} · Light ion · Ion Point Defence</p>
      <p>{population.gravity} in gravity · {population.air} in atmosphere</p>
      <p>
        {rates[0].toFixed(1)}
        ship contacts/s · {rates[1].toFixed(1)} Earth contacts/s ·
        {rates[2].toFixed(1)}
        shots/s
      </p>
      <p>{stalls} stalls over 33.34 ms in {samples} frames</p>
      <p class="note">
        Timings cover the latest 600 frames. Simulation includes collisions and
        weapons. Rates average the run per simulated second.
      </p>
    </div>
  </div>
</section>
<style>
section {
  padding: var(--spacing-lg);
  font: var(--font-small) var(--font-flight);
  font-variant-numeric: tabular-nums;
}
.controls,
label {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
}
.controls {
  flex-wrap: wrap;
  margin-bottom: var(--spacing-md);
}
strong {
  margin-left: auto;
}
.stage {
  position: relative;
  aspect-ratio: 16 / 9;
  max-height: 60vh;
  margin: auto;
  overflow: hidden;
  border: 1px solid var(--color-border);
}
p {
  margin: 0 0 var(--spacing-sm);
}
.stage p {
  position: absolute;
  inset: 45% 0;
  text-align: center;
}
.readings {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--spacing-lg);
  margin-top: var(--spacing-md);
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  text-align: right;
  padding: var(--spacing-xs) var(--spacing-sm);
  border-bottom: 1px solid var(--color-border);
}
th:first-child {
  text-align: left;
}

.note,
thead {
  color: var(--color-text-muted);
}
</style>
