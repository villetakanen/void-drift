<script lang="ts">
import { Camera } from "@void-drift/core";
import {
  BUILD_FLIGHT_SCALE,
  drawFlightFrame,
  type FlightFrame,
  type FlightPass,
} from "@void-drift/mode-a";
import { devicePixelRatio } from "svelte/reactivity/window";
import { drawCircle } from "../lib/circle-art";
import type { ResolvedFace } from "../lib/model";
import type {
  CirclePart,
  PlacedCockpit,
  StabilizerPair,
} from "../lib/model-schema";
import { stabilizerSlit } from "../lib/stabilizer-art";
import { drawCockpit, subscribeCockpitImages } from "./cockpit-images";
import { loadPracticeSky, paintPracticeSky } from "./practice-sky";
import type { ProjectedStamp, StampImages } from "./stamp-images";

// Faces in fill groups: a panel's faces fill as one shape, so no inner edge
// shows.
let {
  items,
  zoom,
  height,
  stampImages,
  stampVersion,
  stabilizers = [],
}: {
  items: (
    | {
        kind: "mesh";
        groups: ResolvedFace[][];
        stamps: readonly ProjectedStamp[];
      }
    | { kind: "circle"; part: CirclePart }
    | { kind: "cockpit"; part: PlacedCockpit }
  )[];
  zoom: number;
  height: number;
  stampImages: StampImages;
  stampVersion: number;
  stabilizers?: StabilizerPair[];
} = $props();
let imageVersion = $state(0);
$effect(() => subscribeCockpitImages(() => imageVersion++));
const width = 160;
let sky = $state<HTMLCanvasElement>();
let world = $state<HTMLCanvasElement>();
let fx = $state<HTMLCanvasElement>();
let lfx = $state<HTMLCanvasElement>();
let image = $state<HTMLImageElement>();
$effect(() => {
  let active = true;
  loadPracticeSky().then(
    (tile) => {
      if (active) image = tile;
    },
    () => {},
  );
  return () => {
    active = false;
  };
});
$effect(() => {
  const dpr = devicePixelRatio.current ?? 1;
  const currentItems = items;
  imageVersion;
  stampVersion;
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
  if (image) paintPracticeSky(skyContext, image, width, height);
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
      for (const item of currentItems) {
        if (item.kind === "cockpit") {
          drawCockpit(ctx, item.part);
          continue;
        }
        if (item.kind === "circle") {
          drawCircle(ctx, item.part);
          continue;
        }
        for (const group of item.groups) {
          ctx.beginPath();
          for (const face of group) {
            ctx.moveTo(face.vertices[0].x, face.vertices[0].y);
            for (const vertex of face.vertices.slice(1))
              ctx.lineTo(vertex.x, vertex.y);
            ctx.closePath();
          }
          ctx.fillStyle = group[0].color;
          ctx.fill();
        }
        stampImages.draw(ctx, item.stamps);
      }
      ctx.strokeStyle = "#d8e2e8";
      ctx.lineWidth = 1;
      for (const pair of stabilizers) {
        for (const side of [-1, 1] as const) {
          const slit = stabilizerSlit(pair, side);
          ctx.beginPath();
          ctx.moveTo(slit.x1, slit.y1);
          ctx.lineTo(slit.x2, slit.y2);
          ctx.stroke();
        }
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
