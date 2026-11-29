<script lang="ts">
import { Camera, SKY_BANK, SKY_TILE_PERIOD } from "@void-drift/core";
import {
  BUILD_FLIGHT_SCALE,
  drawFlightFrame,
  type FlightFrame,
  type FlightPass,
  SOL_SKY,
} from "@void-drift/mode-a";
import { devicePixelRatio } from "svelte/reactivity/window";
import type { ModelFace } from "../lib/body";

let {
  faces,
  zoom,
  height,
}: { faces: ModelFace[]; zoom: number; height: number } = $props();
const width = 160;
let sky = $state<HTMLCanvasElement>();
let world = $state<HTMLCanvasElement>();
let fx = $state<HTMLCanvasElement>();
let lfx = $state<HTMLCanvasElement>();
let image = $state<HTMLImageElement>();
$effect(() => {
  const tile = new Image();
  tile.src = "/skies/sol.png";
  tile.onload = () => {
    image = tile;
  };
  return () => {
    tile.onload = null;
  };
});
$effect(() => {
  const dpr = devicePixelRatio.current ?? 1;
  const currentFaces = faces;
  if (!sky || !world || !fx || !lfx) return;
  const canvases = [sky, world, fx, lfx];
  for (const canvas of canvases) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const skyContext = sky.getContext("2d");
  const worldContext = world.getContext("2d");
  const fxContext = fx.getContext("2d");
  const lfxContext = lfx.getContext("2d");
  if (!skyContext || !worldContext || !fxContext || !lfxContext) return;
  if (image) {
    const pattern = skyContext.createPattern(image, "repeat");
    if (pattern) {
      const period = SKY_TILE_PERIOD * SOL_SKY.scale;
      const skyScale = height / 1080;
      const matrix = new DOMMatrix()
        .scale(sky.width / width, sky.height / height)
        .translate(width / 2, height / 2)
        .scale(skyScale)
        .translate(SOL_SKY.offsetX, SOL_SKY.offsetY)
        .rotate(SOL_SKY.heading)
        .translate(-SKY_BANK.x * period, -SKY_BANK.y * period)
        .scale(period / image.naturalWidth);
      pattern.setTransform(matrix);
      skyContext.fillStyle = pattern;
      skyContext.fillRect(0, 0, sky.width, sky.height);
    }
  }
  const camera = new Camera({
    viewportWidth: width,
    viewportHeight: height,
  });
  camera.pos.set(0, 0);
  camera.zoom = zoom;
  worldContext.setTransform(
    world.width / width,
    0,
    0,
    world.height / height,
    0,
    0,
  );
  const pass: FlightPass = {
    id: "shipcad-model",
    name: "ShipCAD model",
    layer: "world",
    space: "world",
    draws: "Current model",
    source: "ShipCAD",
    draw(_frame, ctx) {
      ctx.scale(BUILD_FLIGHT_SCALE, BUILD_FLIGHT_SCALE);
      for (const face of currentFaces) {
        ctx.beginPath();
        ctx.moveTo(face.vertices[0].x, face.vertices[0].y);
        for (const vertex of face.vertices.slice(1))
          ctx.lineTo(vertex.x, vertex.y);
        ctx.closePath();
        ctx.fillStyle = face.color;
        ctx.fill();
      }
    },
  };
  // The custom pass uses only the camera and layer contexts from a flight frame.
  const frame = {
    camera,
    layers: { world: worldContext, fx: fxContext, lfx: lfxContext },
  } as FlightFrame;
  drawFlightFrame(frame, {
    preparedSky: true,
    presentFx: false,
    passes: [pass],
  });
});
</script>
<div
  class="preview"
  style:height={`${height}px`}
  aria-label={`${zoom * 2}× flight preview`}
  role="img"
>
  <canvas bind:this={sky}></canvas><canvas bind:this={world}></canvas
  ><canvas bind:this={fx} class="fx"></canvas
  ><canvas bind:this={lfx} class="lfx"></canvas>
</div>
<style>
.preview {
  position: relative;
  isolation: isolate;
  width: 160px;
  overflow: hidden;
  background: var(--color-void);
}
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.fx {
  mix-blend-mode: screen;
}
.lfx {
  mix-blend-mode: hard-light;
}
</style>
