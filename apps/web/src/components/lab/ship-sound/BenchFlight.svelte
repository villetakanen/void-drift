<script lang="ts">
import { Camera, Renderer } from "@void-drift/core";
import {
  drawFlightFrame,
  FlightFx,
  type FlightLayerContexts,
  resizeFlightLayers,
  STEP,
} from "@void-drift/mode-a";
import { onMount } from "svelte";
import { type BurnId, TOTAL_TICKS } from "../../../lib/instrument/burns";
import { BenchRun, type Device } from "./flight";

let {
  fitting,
  burn,
  playing,
  loop,
  restart,
  held,
  onTick,
  onLoop,
  onDone,
}: {
  fitting: string;
  burn: BurnId;
  playing: boolean;
  loop: boolean;
  restart: number;
  held: boolean;
  onTick: (devices: Device[], tick: number) => void;
  onLoop: () => void;
  onDone: () => void;
} = $props();

let stage: HTMLDivElement;
let world: HTMLCanvasElement;
let light: HTMLCanvasElement;
let glow: HTMLCanvasElement;
let live: HTMLCanvasElement;

onMount(() => {
  const worldContext = world.getContext("2d");
  const fxContext = light.getContext("2d");
  const liveContext = live.getContext("2d");
  if (!worldContext || !fxContext || !liveContext) return;
  const layers: FlightLayerContexts = {
    world: worldContext,
    fx: fxContext,
    lfx: liveContext,
    fxGlow: glow,
  };
  const renderer = new Renderer(world);
  const camera = new Camera();
  const fx = new FlightFx();
  let run = new BenchRun(fitting);
  let seenFitting = fitting,
    seenBurn = burn,
    seenRestart = restart;
  let accumulator = 0,
    last = performance.now(),
    frame = 0,
    width = 1,
    height = 1;
  let manualRemaining = 0;
  let done = false;

  function reset() {
    run = new BenchRun(fitting);
    fx.clear();
    accumulator = 0;
    manualRemaining = 0;
    done = false;
  }
  function resize() {
    const rect = stage.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    camera.viewportWidth = width;
    camera.viewportHeight = height;
    camera.zoom = Math.max(1, Math.min(4, height / 95));
    resizeFlightLayers(layers, renderer, width, height);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  function draw(now: number) {
    if (
      fitting !== seenFitting ||
      burn !== seenBurn ||
      restart !== seenRestart
    ) {
      seenFitting = fitting;
      seenBurn = burn;
      seenRestart = restart;
      reset();
    }
    if (!playing && held) manualRemaining = Math.ceil(8 / STEP);
    const active =
      (playing && !done) || (!playing && (held || manualRemaining > 0));
    if (active && !document.hidden)
      accumulator += Math.min(0.1, Math.max(0, (now - last) / 1000));
    else accumulator = 0;
    last = now;
    while (accumulator >= STEP) {
      const manual = playing ? null : held;
      const devices = run.step(burn, manual);
      fx.captureFission(run.sim);
      onTick(devices, run.tick - 1);
      camera.pos.set(run.sim.ship.pos.x, run.sim.ship.pos.y);
      drawFlightFrame(
        { layers, renderer, camera, sim: run.sim, fx },
        {
          preparedSky: true,
          include: (pass) => pass.id === "accumulated-light",
          presentFx: false,
        },
      );
      accumulator -= STEP;
      if (!playing && !held && --manualRemaining <= 0) {
        accumulator = 0;
        break;
      }
      if (playing && run.tick >= TOTAL_TICKS) {
        if (loop) {
          onLoop();
          // Keep the remaining frame time, but discard all simulation and FX history.
          const remaining = accumulator;
          reset();
          accumulator = remaining;
        } else {
          done = true;
          accumulator = 0;
          onDone();
          break;
        }
      }
    }
    camera.pos.set(run.sim.ship.pos.x, run.sim.ship.pos.y);
    drawFlightFrame(
      { layers, renderer, camera, sim: run.sim, fx },
      {
        preparedSky: true,
        include: (pass) =>
          pass.id === "ship" ||
          pass.id === "accumulated-light" ||
          pass.id === "ion-beams",
      },
    );
    const ctx = layers.world;
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#8ab8c5";
    const spacing = 83;
    const ox =
      (((-run.sim.ship.pos.x * camera.zoom) % spacing) + spacing) % spacing;
    const oy =
      (((-run.sim.ship.pos.y * camera.zoom) % spacing) + spacing) % spacing;
    for (let y = oy - spacing; y < height; y += spacing)
      for (let x = ox - spacing; x < width; x += spacing) {
        ctx.globalAlpha = 0.3;
        ctx.fillRect(x, y, 1, 1);
        ctx.globalAlpha = 0.14;
        ctx.fillRect(x + 33, y + 42, 2, 2);
      }
    ctx.restore();
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
});
</script>

<div
  class="stage"
  bind:this={stage}
  role="img"
  aria-label="Fitted ship in flight"
>
  <canvas bind:this={world}></canvas>
  <canvas bind:this={light} class="fx"></canvas>
  <canvas bind:this={glow} class="glow"></canvas>
  <canvas bind:this={live} class="live"></canvas>
</div>

<style>
.stage {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 1px;
  overflow: hidden;
  isolation: isolate;
  background: radial-gradient(
    ellipse at 42% 48%,
    #142d3b 0%,
    #091923 42%,
    #030a11 100%
  );
}
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.fx,
.glow {
  mix-blend-mode: screen;
}
.glow {
  opacity: 0.9;
  filter: blur(12px);
}
.live {
  mix-blend-mode: hard-light;
}
</style>
