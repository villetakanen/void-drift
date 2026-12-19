<script lang="ts">
import { Camera, Renderer } from "@void-drift/core";
import {
  buildMounts,
  defaultLoadout,
  drawFlightFrame,
  EngineIdSchema,
  FlightFx,
  type FlightLayerContexts,
  PARTS,
  resizeFlightLayers,
  Simulation,
  STEP,
  stockSettings,
} from "@void-drift/mode-a";
import { onMount } from "svelte";

let {
  source,
  held,
  replay,
  short,
  cancel,
  onGate,
  onIgnite,
  onDone,
}: {
  source: string;
  held: boolean;
  replay: number;
  short: boolean;
  cancel: number;
  onGate: (mode: "off" | "burn" | "charge" | "correction") => void;
  onIgnite: () => void;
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
  let sim: Simulation;
  let selected = "";
  let mode: "off" | "burn" | "charge" | "correction" = "off";
  let run = -1;
  let duration = 0;
  let mainCount = 0;
  let seenReplay = replay;
  let seenCancel = cancel;
  let seenSource = source;
  let seenHeld = held;
  // Allow recovery and visible drift/tails before returning to a fresh, parked sim.
  const idleLimit = Math.ceil(2 / STEP);
  let idleTicks = idleLimit;
  let last = performance.now();
  let accumulator = 0;
  let frame = 0;
  let width = 1,
    height = 1;

  function gate(next: typeof mode) {
    if (mode === next) return;
    mode = next;
    onGate(next);
  }
  function reset(id: string) {
    selected = id;
    const parsed = EngineIdSchema.safeParse(id);
    const build = defaultLoadout(id === "stabilizers" ? "fiddler" : "wasp");
    if (id === "stabilizers") build.linkedEngines = false;
    else build.side = parsed.success ? parsed.data : "ion";
    mainCount = buildMounts(build).filter(
      (mount) => mount.part && PARTS[mount.part].category === "E",
    ).length;
    sim = new Simulation({
      ...stockSettings(build.chassis),
      loadout: build,
      mode: "derelicts",
      encounters: false,
      experimental: "On",
    });
    if (sim.salvage) sim.salvage.nextPass = Infinity;
    sim.start();
    fx.clear();
    accumulator = 0;
    run = -1;
    gate("off");
  }
  function startReplay(brief: boolean) {
    reset(selected);
    run = 0;
    duration = brief ? 150 : 300;
  }
  function stopReplay() {
    run = -1;
    gate("off");
  }
  reset(source);
  onGate("off");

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

  function tick() {
    const active = run >= 0;
    // Brief replay interrupts charge; long replay includes a sustained burn and drift.
    const pressed = active
      ? selected === "fusion"
        ? (run >= 18 && run < 21) ||
          (run >= 25 && run < (duration === 150 ? 32 : 165))
        : run >= 18 && run < (duration === 150 ? 26 : 165)
      : held;
    const correction = selected === "stabilizers";
    sim.step({
      leftThruster: pressed,
      rightThruster: pressed && !correction,
      fire: false,
    });
    fx.captureFission(sim);
    if (sim.fissionIgnitions.length) onIgnite();
    const mains = sim.emitters.slice(0, mainCount);
    const next = correction
      ? sim.engineOutput.stabilizers.some((value) => value > 0)
        ? "correction"
        : "off"
      : mains.some((emitter) => emitter.output > 0)
        ? "burn"
        : mains.some(
              (emitter) => emitter.charge !== undefined && emitter.charge > 0,
            )
          ? "charge"
          : "off";
    gate(next);
    if (active && ++run >= duration) {
      run = -1;
      gate("off");
      onDone();
    }
  }
  function draw(now: number) {
    if (source !== seenSource) {
      seenSource = source;
      reset(source);
    }
    if (cancel !== seenCancel) {
      seenCancel = cancel;
      stopReplay();
    }
    if (replay !== seenReplay) {
      seenReplay = replay;
      startReplay(short);
    }
    if (held && !seenHeld && run >= 0) stopReplay();
    seenHeld = held;
    const running = held || run >= 0;
    if (running) idleTicks = 0;
    if (running || idleTicks < idleLimit)
      accumulator += Math.min(0.1, Math.max(0, (now - last) / 1000));
    else accumulator = 0;
    last = now;
    while (accumulator >= STEP) {
      tick();
      camera.pos.set(sim.ship.pos.x, sim.ship.pos.y);
      drawFlightFrame(
        { layers, renderer, camera, sim, fx },
        {
          preparedSky: true,
          include: (pass) => pass.id === "accumulated-light",
          presentFx: false,
        },
      );
      accumulator -= STEP;
      if (!held && run < 0 && ++idleTicks >= idleLimit) {
        reset(selected);
        break;
      }
    }
    camera.pos.set(sim.ship.pos.x, sim.ship.pos.y);
    // Sparse world-anchored stars make even unpowered drift observable.
    const ctx = layers.world;
    drawFlightFrame(
      { layers, renderer, camera, sim, fx },
      {
        preparedSky: true,
        include: (pass) =>
          pass.id === "ship" ||
          pass.id === "accumulated-light" ||
          pass.id === "ion-beams",
      },
    );
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#8ab8c5";
    const spacing = 83;
    const ox =
      (((-sim.ship.pos.x * camera.zoom) % spacing) + spacing) % spacing;
    const oy =
      (((-sim.ship.pos.y * camera.zoom) % spacing) + spacing) % spacing;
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
  const hide = () => {
    if (document.hidden) {
      stopReplay();
      last = performance.now();
      accumulator = 0;
    }
  };
  document.addEventListener("visibilitychange", hide);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener("visibilitychange", hide);
    if (mode === "off") onGate("off");
    else gate("off");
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
