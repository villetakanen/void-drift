<script lang="ts">
import type { Snippet } from "svelte";
import { devicePixelRatio } from "svelte/reactivity/window";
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
const image = $derived(backdrop.reference ? backdrop.image : null);
</script>

{#snippet gridAndGuides(placement: "under" | "over")}
  {#if backdrop.grid === placement}
    <div
      class="grid"
      data-backdrop-layer="grid"
      class:minor={scale >= 8}
      style:background-position={`${width / 2 - centre.x * scale}px ${height / 2 - centre.y * scale}px`}
      style:background-size={`${scale * 10}px ${scale * 10}px, ${scale * 10}px ${scale * 10}px, ${scale}px ${scale}px, ${scale}px ${scale}px`}
    ></div>
  {/if}
  {#if backdrop.guides === placement}
    <div
      data-backdrop-layer="centreline"
      class="centreline"
      style:left={`${width / 2 - centre.x * scale}px`}
    ></div>
    <div
      class="datum"
      data-backdrop-layer="datum"
      style:top={`${height / 2 - centre.y * scale}px`}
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
  {#if image}
    <img
      class="reference"
      data-backdrop-layer="reference"
      src={image.url}
      alt=""
      draggable="false"
      style:left={`${width / 2 + (image.rect.x - centre.x) * scale}px`}
      style:top={`${height / 2 + (image.rect.y - centre.y) * scale}px`}
      style:width={`${image.rect.width * scale}px`}
      style:height={`${image.rect.height * scale}px`}
    >
  {/if}
  {@render gridAndGuides("under")}
</div>

{@render drawing()}
{#if backdrop.grid === "over" || backdrop.guides === "over"}
  <div class="backdrop" aria-hidden="true">
    {@render gridAndGuides("over")}
  </div>
{/if}

<style>
.backdrop,
.sky,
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
