<script lang="ts">
import { Camera } from "@void-drift/core";
import {
  drawFlightFrame,
  type FlightFrame,
  type FlightPass,
} from "@void-drift/mode-a";
import { devicePixelRatio } from "svelte/reactivity/window";
import { drawCircle } from "../lib/circle-art";
import type { ResolvedFace } from "../lib/model";
import {
  type CirclePart,
  type PlacedCockpit,
  type StabilizerPair,
  X_MAX,
  Y_MAX,
  Y_MIN,
} from "../lib/model-schema";
import { drawStabilizerHardware } from "../lib/stabilizer-art";
import { drawCockpit, subscribeCockpitImages } from "./cockpit-images";
import { draftBounds } from "./draft-bounds";
import { loadPracticeSky, paintPracticeSky } from "./practice-sky";
import { drawReference, referenceBounds } from "./preview-art";
import { drawStabilizerPlumes } from "./stabilizer-plumes";
import type { StabilizerPreviewCommand } from "./stabilizer-preview";
import type { ProjectedStamp, StampImages } from "./stamp-images";

// Faces in fill groups: a panel's faces fill as one shape, so no inner edge
// shows.
let {
  items,
  zoom,
  height: minimumHeight,
  stampImages,
  stampVersion,
  stabilizers = [],
  command = "idle",
  reference = "",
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
  command?: StabilizerPreviewCommand;
  reference?: "" | "wasp" | "fighter-mk2";
} = $props();
const draftSize = $derived(draftBounds(items, stabilizers));
const referenceSize = $derived(reference ? referenceBounds(reference) : null);
const formatSize = (size: { length: number; beam: number }, scale: number) =>
  `${Number((size.length * scale).toFixed(1))}×${Number((size.beam * scale).toFixed(1))}`;
let imageVersion = $state(0);
$effect(() => subscribeCockpitImages(() => imageVersion++));
// Bound canvas allocation even when imported parts extend beyond the editor.
function comparisonPixels(draft: number, stock: number, span: number) {
  return Math.ceil(Math.min(span, Math.max(draft, stock)) * zoom) + 16;
}
const width = $derived(
  referenceSize
    ? 2 *
        Math.max(
          128,
          comparisonPixels(draftSize.beam, referenceSize.beam, 2 * X_MAX),
        )
    : 160,
);
const height = $derived(
  referenceSize
    ? Math.max(
        minimumHeight,
        comparisonPixels(draftSize.length, referenceSize.length, Y_MAX - Y_MIN),
      )
    : minimumHeight,
);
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
      ctx.save();
      if (reference) {
        const halfWidth = width / (2 * zoom);
        const halfHeight = height / (2 * zoom);
        ctx.beginPath();
        ctx.rect(-halfWidth, -halfHeight, halfWidth, 2 * halfHeight);
        ctx.clip();
        ctx.translate(-halfWidth / 2 - draftSize.cx, -draftSize.cy);
      }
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
      drawStabilizerHardware(ctx, stabilizers);
      drawStabilizerPlumes(ctx, stabilizers, command);
      ctx.restore();
      if (reference && referenceSize) {
        ctx.save();
        ctx.translate(width / (4 * zoom) - referenceSize.cx, -referenceSize.cy);
        drawReference(ctx, reference);
        ctx.restore();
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
<div class="pane" class:comparison={!!reference}>
  <div class="viewport">
    {#if reference && referenceSize}
      <div class="measurements" style:width={`${width}px`}>
        <strong>{zoom * 2}×</strong>
        <span>Draft</span>
        <span>{reference === "wasp" ? "Wasp" : "Fighter Mk.2"}</span>
        <span>{formatSize(draftSize, 1)} WU</span>
        <span>{formatSize(referenceSize, 1)} WU</span>
        <span>{formatSize(draftSize, zoom)} CSS&nbsp;px</span>
        <span>{formatSize(referenceSize, zoom)} CSS&nbsp;px</span>
      </div>
    {/if}
    <div
      class="preview"
      style:height={`${height}px`}
      style:width={`${width}px`}
      aria-label={`${zoom * 2}× flight preview`}
      role="img"
    >
      <canvas bind:this={sky}></canvas><canvas bind:this={world}></canvas
      ><canvas bind:this={fx} class="fx"></canvas
      ><canvas bind:this={lfx} class="lfx"></canvas>
    </div>
  </div>
</div>
<style>
.pane {
  flex: none;
  width: 160px;
}
.comparison {
  width: 320px;
  max-width: 100%;
}
.viewport {
  overflow-x: auto;
}
.measurements {
  display: grid;
  position: relative;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  text-align: center;
  padding-block: var(--spacing-xs);
  font-variant-numeric: tabular-nums;
  line-height: 1.35;
  font-family: var(--font-family-ui);
  color: var(--color-text);
  background: var(--color-void);
  font-size: var(--font-size-caption);
}
.measurements strong {
  position: absolute;
  top: var(--spacing-xs);
  left: var(--spacing-xs);
}
.preview {
  position: relative;
  isolation: isolate;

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
