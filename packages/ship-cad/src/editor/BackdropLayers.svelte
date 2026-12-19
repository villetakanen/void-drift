<script lang="ts">
import type { Snippet } from "svelte";
import { devicePixelRatio } from "svelte/reactivity/window";
import {
  FIGHTER_MK2_MATERIAL_PATHS,
  SCHEMATIC_PATHS,
} from "../lib/reference-schematics";
import { LEGACY_TO_WU } from "../lib/world-units";
import type { BackdropState } from "./backdrop-state.svelte";
import { loadPracticeSky, paintPracticeSky } from "./practice-sky";

let {
  drawing,
  backdrop,
  width,
  height,
  scale,
  centre,
}: {
  drawing: Snippet;
  backdrop: BackdropState;
  width: number;
  height: number;
  scale: number;
  centre: { x: number; y: number };
} = $props();
let skyCanvas = $state<HTMLCanvasElement>();
let skyImage = $state<HTMLImageElement>();
// Load the shared prepared sky the first time it is shown. While it is
// unavailable, the stage surface shows in its place.
$effect(() => {
  if (!backdrop.sky || skyImage) return;
  let active = true;
  loadPracticeSky().then(
    (image) => {
      if (active) skyImage = image;
    },
    () => {},
  );
  return () => {
    active = false;
  };
});
// Repaint only when the stage size, pixel ratio or image changes.
$effect(() => {
  const dpr = devicePixelRatio.current ?? 1;
  if (!skyCanvas || !skyImage || !width || !height) return;
  skyCanvas.width = Math.round(width * dpr);
  skyCanvas.height = Math.round(height * dpr);
  const ctx = skyCanvas.getContext("2d");
  if (ctx) paintPracticeSky(ctx, skyImage, width, height);
});
// The reference image's object URL lasts as long as the editor.
$effect(() => () => backdrop.dispose());
const referenceScale = $derived((scale * backdrop.referenceZoom) / 100);
const schematicScale = $derived(referenceScale * LEGACY_TO_WU);
const originX = $derived(width / 2 - centre.x * scale);
const originY = $derived(height / 2 - centre.y * scale);
const schematic = $derived(
  backdrop.source === "upload" ? null : SCHEMATIC_PATHS[backdrop.source],
);
</script>

{#snippet reference()}
  {#if backdrop.image && backdrop.source === "upload"}
    <img
      class="reference"
      data-backdrop-layer="reference"
      src={backdrop.image.url}
      alt=""
      draggable="false"
      style:left={`${originX + backdrop.image.rect.x * referenceScale}px`}
      style:top={`${originY + backdrop.image.rect.y * referenceScale}px`}
      style:width={`${backdrop.image.rect.width * referenceScale}px`}
      style:height={`${backdrop.image.rect.height * referenceScale}px`}
    >
  {:else if schematic && width > 0 && height > 0}
    <svg
      aria-hidden="true"
      class="schematic"
      data-backdrop-layer="reference"
      viewBox={`${-originX / schematicScale} ${-originY / schematicScale} ${width / schematicScale} ${height / schematicScale}`}
    >
      {#if backdrop.source === "fighter-mk2"}
        <g opacity="0.45" stroke="none">
          {#each FIGHTER_MK2_MATERIAL_PATHS as material}
            <path
              d={material.path}
              fill={material.ramp === "weapon"
                ? "var(--color-text-muted)"
                : "var(--color-grid)"}
            />
          {/each}
        </g>
      {/if}
      <path
        d={schematic.details}
        stroke-opacity="0.7"
        vector-effect="non-scaling-stroke"
      />
      <path
        d={schematic.outline}
        stroke-dasharray="5 3"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  {/if}
{/snippet}

{#snippet layers(placement: "under" | "over")}
  {#if backdrop.reference === placement}
    {@render reference()}
  {/if}
  {#if backdrop.grid === placement}
    <div
      class="grid"
      data-backdrop-layer="grid"
      class:minor={scale >= 8}
      style:background-position={`${originX}px ${originY}px`}
      style:background-size={`${scale * 10}px ${scale * 10}px, ${scale * 10}px ${scale * 10}px, ${scale}px ${scale}px, ${scale}px ${scale}px`}
    ></div>
  {/if}
  {#if backdrop.guides === placement}
    <div
      data-backdrop-layer="centreline"
      class="centreline"
      style:left={`${originX}px`}
    ></div>
    <div
      class="datum"
      data-backdrop-layer="datum"
      style:top={`${originY}px`}
    ></div>
  {/if}
{/snippet}

<div class="backdrop" aria-hidden="true">
  {#if backdrop.sky}
    <canvas
      class="sky"
      data-backdrop-layer="sky"
      bind:this={skyCanvas}
    ></canvas>
  {/if}
  {@render layers("under")}
</div>

{@render drawing()}
{#if backdrop.reference === "over" ||
  backdrop.grid === "over" ||
  backdrop.guides === "over"}
  <div class="backdrop" aria-hidden="true">
    {@render layers("over")}
  </div>
{/if}

<style>
.backdrop,
.sky,
.schematic,
.grid {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.backdrop {
  overflow: hidden;
  pointer-events: none;
}
.sky {
  display: block;
}
.schematic {
  fill: none;
  stroke: var(--color-brand);
  opacity: 0.75;
}
.reference {
  position: absolute;
  max-width: none;
  opacity: 0.45;
  user-select: none;
}
.grid {
  background-image:
    linear-gradient(to right, var(--color-border-subtle) 1px, transparent 1px),
    linear-gradient(to bottom, var(--color-border-subtle) 1px, transparent 1px);
}
.grid.minor {
  background-image:
    linear-gradient(to right, var(--color-border-subtle) 1px, transparent 1px),
    linear-gradient(to bottom, var(--color-border-subtle) 1px, transparent 1px),
    linear-gradient(to right, var(--color-border-faint) 1px, transparent 1px),
    linear-gradient(to bottom, var(--color-border-faint) 1px, transparent 1px);
}
.centreline,
.datum {
  position: absolute;
}
.centreline {
  left: 50%;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--color-text-muted);
}
.datum {
  top: 50%;
  left: 0;
  right: 0;
  height: 1px;
  background: var(--color-border-subtle);
}
</style>
