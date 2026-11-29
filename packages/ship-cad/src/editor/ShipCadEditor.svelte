<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import { BUILD_FLIGHT_SCALE } from "@void-drift/mode-a";
import { devicePixelRatio } from "svelte/reactivity/window";
import {
  clampShoulderWidth,
  DEFAULT_HEIGHT,
  DEFAULT_SHOULDER_WIDTH,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  hullFaces,
  hullOutline,
  SHOULDER_MAX,
  SHOULDER_MIN,
  SHOULDER_Y,
  screenToCad,
} from "../lib/hull";
import InspectorSection from "../ui/InspectorSection.svelte";
import NumberField from "../ui/NumberField.svelte";
import StatusBar from "../ui/StatusBar.svelte";
import WorkbenchShell from "../ui/WorkbenchShell.svelte";

const editorScale = 8;
const previewWidth = 120;
const previewHeight = 104;
let stageWidth = $state(960);
let stageHeight = $state(640);
let stageElement = $state<HTMLDivElement>();
let ridgeHeight = $state(DEFAULT_HEIGHT);
let shoulderWidth = $state(DEFAULT_SHOULDER_WIDTH);
let editorCanvas = $state<HTMLCanvasElement>();
let nativeCanvas = $state<HTMLCanvasElement>();
let flightCanvas = $state<HTMLCanvasElement>();
let showGrid = $state(true);
let pointerCad = $state<{ x: number; y: number } | null>(null);
let dragging = $state(false);
let pointerId: number | undefined;
let dragOffsetCad = 0;
const faces = $derived(hullFaces(ridgeHeight, shoulderWidth));
const outline = $derived(hullOutline(shoulderWidth));

function draw(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  scale: number,
  dpr: number,
) {
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx || !width || !height || outline.length === 0) return;
  ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (faces.length === 0) return;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(outline[0].x, outline[0].y);
  for (const point of outline.slice(1)) ctx.lineTo(point.x, point.y);
  ctx.closePath();
  ctx.fillStyle = faces[0].color;
  ctx.fill();
  ctx.globalCompositeOperation = "source-atop";
  ctx.lineWidth = 1 / (scale * dpr);
  ctx.lineJoin = "round";
  for (const face of faces) {
    ctx.beginPath();
    ctx.moveTo(face.vertices[0].x, face.vertices[0].y);
    for (const vertex of face.vertices.slice(1)) ctx.lineTo(vertex.x, vertex.y);
    ctx.closePath();
    ctx.fillStyle = face.color;
    ctx.strokeStyle = face.color;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
function moveShoulder(event: PointerEvent) {
  if (event.pointerId !== pointerId || !stageElement) return;
  const bounds = stageElement.getBoundingClientRect();
  if (!bounds.width) return;
  const pointerX = screenToCad(
    ((event.clientX - bounds.left) * stageWidth) / bounds.width,
    0,
    stageWidth,
    stageHeight,
    editorScale,
  ).x;
  shoulderWidth = clampShoulderWidth(pointerX + dragOffsetCad);
}
function startDrag(event: PointerEvent & { currentTarget: HTMLDivElement }) {
  if (event.button !== 0 || pointerId !== undefined || !stageElement) return;
  event.currentTarget.focus();
  const bounds = stageElement.getBoundingClientRect();
  if (!bounds.width) return;
  const pointerX = screenToCad(
    ((event.clientX - bounds.left) * stageWidth) / bounds.width,
    0,
    stageWidth,
    stageHeight,
    editorScale,
  ).x;
  pointerId = event.pointerId;
  dragOffsetCad = shoulderWidth - pointerX;
  dragging = true;
  event.currentTarget.setPointerCapture(event.pointerId);
  event.preventDefault();
}
function endDrag(event: PointerEvent) {
  if (event.pointerId !== pointerId) return;
  pointerId = undefined;
  dragging = false;
}
function shoulderKey(event: KeyboardEvent) {
  let next = shoulderWidth;
  switch (event.key) {
    case "ArrowRight":
    case "ArrowUp":
      next += 1;
      break;
    case "ArrowLeft":
    case "ArrowDown":
      next -= 1;
      break;
    case "Home":
      next = SHOULDER_MIN;
      break;
    case "End":
      next = SHOULDER_MAX;
      break;
    default:
      return;
  }
  event.preventDefault();
  shoulderWidth = clampShoulderWidth(next);
}
function trackPointer(event: PointerEvent) {
  if (!stageElement) return;
  const rect = stageElement.getBoundingClientRect();
  if (
    !rect.width ||
    !rect.height ||
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  ) {
    pointerCad = null;
    return;
  }
  pointerCad = screenToCad(
    ((event.clientX - rect.left) * stageWidth) / rect.width,
    ((event.clientY - rect.top) * stageHeight) / rect.height,
    stageWidth,
    stageHeight,
    editorScale,
  );
}
$effect(() => {
  if (!stageElement) return;
  const observer = new ResizeObserver(([entry]) => {
    stageWidth = entry.contentRect.width;
    stageHeight = entry.contentRect.height;
  });
  observer.observe(stageElement);
  return () => observer.disconnect();
});
$effect(() => {
  const dpr = devicePixelRatio.current ?? 1;
  if (editorCanvas)
    draw(editorCanvas, stageWidth, stageHeight, editorScale, dpr);
  if (nativeCanvas) draw(nativeCanvas, previewWidth, previewHeight, 1, dpr);
  if (flightCanvas)
    draw(flightCanvas, previewWidth, previewHeight, BUILD_FLIGHT_SCALE, dpr);
});
</script>

<WorkbenchShell>
  {#snippet stage()}
    <!-- svelte-ignore a11y_no_static_element_interactions: pointer tracking only updates the status bar -->
    <div
      class="editor"
      class:grid={showGrid}
      style:--origin-x={`${stageWidth / 2}px`}
      style:--origin-y={`${stageHeight / 2}px`}
      bind:this={stageElement}
      onpointermove={trackPointer}
      onpointerleave={() => {
        pointerCad = null;
      }}
    >
      <canvas bind:this={editorCanvas} aria-hidden="true"></canvas>
      <div class="centreline" aria-hidden="true"></div>
      <div class="datum" aria-hidden="true"></div>
      <div class="bow" aria-hidden="true">BOW ↑</div>
      <div
        class="spine-marker"
        aria-hidden="true"
        style:top={`calc(50% + ${SHOULDER_Y * editorScale}px)`}
      ></div>
      <div
        class="mirror-handle"
        aria-hidden="true"
        style:left={`calc(50% - ${shoulderWidth * editorScale}px)`}
        style:top={`calc(50% + ${SHOULDER_Y * editorScale}px)`}
      ></div>
      <div
        class="shoulder-handle"
        class:dragging
        style:left={`calc(50% + ${shoulderWidth * editorScale}px)`}
        style:top={`calc(50% + ${SHOULDER_Y * editorScale}px)`}
        tabindex="0"
        role="slider"
        aria-label="Shoulder half-width"
        aria-valuemin={SHOULDER_MIN}
        aria-valuemax={SHOULDER_MAX}
        aria-valuenow={shoulderWidth}
        aria-valuetext={`${shoulderWidth.toFixed(1)} CAD units from centreline`}
        onpointerdown={startDrag}
        onpointermove={moveShoulder}
        onpointerup={endDrag}
        onpointercancel={endDrag}
        onlostpointercapture={endDrag}
        onkeydown={shoulderKey}
      >
        <span aria-hidden="true"
          ><svg
            aria-hidden="true"
            viewBox="0 0 20 12"
            width="18"
            height="12"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="M1 6h18M5 2 1 6l4 4M15 2l4 4-4 4" />
          </svg></span
        >
      </div>
    </div>
  {/snippet}
  {#snippet inspector()}
    <InspectorSection title="Hull">
      {#snippet meta()}
        <span class="meta">Mirror X</span>
      {/snippet}
      <NumberField
        label="Shoulder half-width"
        bind:value={shoulderWidth}
        min={SHOULDER_MIN}
        max={SHOULDER_MAX}
        step={0.5}
        digits={1}
        unit="u"
      />
      <NumberField
        label="Spine height"
        bind:value={ridgeHeight}
        min={HEIGHT_MIN}
        max={HEIGHT_MAX}
        step={HEIGHT_STEP}
        digits={1}
        snapToStep={true}
        unit="u"
      />
      <RingSlider
        bind:value={ridgeHeight}
        min={HEIGHT_MIN}
        max={HEIGHT_MAX}
        step={HEIGHT_STEP}
        label="Spine height scrub"
        unit="u"
        digits={1}
        compact={true}
      />
    </InspectorSection>
    <InspectorSection title="Scale preview">
      <div class="previews">
        <figure>
          <div role="img" aria-label="Native scale preview">
            <canvas bind:this={nativeCanvas} aria-hidden="true"></canvas>
          </div>
          <figcaption>Native · 1px/u</figcaption>
        </figure>
        <figure>
          <div role="img" aria-label="Flight scale preview">
            <canvas bind:this={flightCanvas} aria-hidden="true"></canvas>
          </div>
          <figcaption>Flight · {BUILD_FLIGHT_SCALE}px/u</figcaption>
        </figure>
      </div>
    </InspectorSection>
  {/snippet}
  {#snippet statusbar()}
    <StatusBar>
      {#snippet leading()}
        <span
          >{#if pointerCad}
            x {pointerCad.x.toFixed(1)} y {pointerCad.y.toFixed(1)} u
          {:else}
            x — y —
          {/if}</span
        ><span
          >shoulder ±{shoulderWidth.toFixed(1)}u · spine
          {ridgeHeight.toFixed(1)}u</span
        ><button
          class="grid-toggle"
          type="button"
          aria-pressed={showGrid}
          onclick={() => {
            showGrid = !showGrid;
          }}
        >
          Grid
        </button>
      {/snippet}
      {#snippet trailing()}
        <span>←/→ adjust · Home/End limits</span><span>{editorScale}px/u</span
        ><span>unsaved</span>
      {/snippet}
    </StatusBar>
  {/snippet}
</WorkbenchShell>
<style>
.editor {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background-color: var(--color-void);
}
.editor.grid {
  background-image:
    linear-gradient(to right, var(--color-border-subtle) 1px, transparent 1px),
    linear-gradient(to bottom, var(--color-border-subtle) 1px, transparent 1px),
    linear-gradient(to right, var(--color-border-faint) 1px, transparent 1px),
    linear-gradient(to bottom, var(--color-border-faint) 1px, transparent 1px);
  background-size:
    80px 80px,
    80px 80px,
    8px 8px,
    8px 8px;
  background-position: var(--origin-x) var(--origin-y);
}
.editor canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.centreline,
.datum {
  position: absolute;
  pointer-events: none;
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
.bow {
  position: absolute;
  top: var(--spacing-sm);
  left: 50%;
  transform: translateX(-50%);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  pointer-events: none;
}
.shoulder-handle,
.mirror-handle,
.spine-marker {
  position: absolute;
  transform: translate(-50%, -50%);
}
.spine-marker,
.mirror-handle {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--color-text-muted);
  pointer-events: none;
}
.spine-marker {
  left: 50%;
}
.shoulder-handle {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-action);
  cursor: ew-resize;
  touch-action: none;
}
.shoulder-handle span {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  border: 2px solid var(--color-action);
  border-radius: 50%;
  background: var(--color-void);
}
.shoulder-handle:hover span,
.shoulder-handle.dragging span {
  background: var(--color-elev-3);
}
.shoulder-handle:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
}
.meta,
figcaption {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.previews {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--spacing-sm);
}
figure {
  margin: 0;
  display: grid;
  gap: var(--spacing-xs);
}
.previews [role="img"] {
  width: fit-content;
  background: var(--color-void);
  border: 1px solid var(--color-border-subtle);
}
.previews canvas {
  display: block;
  width: 120px;
  height: 104px;
}
figcaption {
  white-space: nowrap;
}
.grid-toggle {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 var(--spacing-sm);
  border-radius: var(--radius-sm);
  color: var(--color-text-muted);
  background: var(--color-void);
  border: 1px solid var(--color-border-subtle);
  font: inherit;
  cursor: pointer;
}
.grid-toggle:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -2px;
}
.grid-toggle[aria-pressed="true"] {
  color: var(--color-selected);
  border-color: var(--color-selected);
}
</style>
