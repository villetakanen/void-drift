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
} from "../lib/hull";

const editorWidth = 640;
const editorHeight = 480;
const editorScale = 8;
const previewWidth = 240;
const previewHeight = 144;
let ridgeHeight = $state(DEFAULT_HEIGHT);
let shoulderWidth = $state(DEFAULT_SHOULDER_WIDTH);
let editorCanvas = $state<HTMLCanvasElement>();
let nativeCanvas = $state<HTMLCanvasElement>();
let flightCanvas = $state<HTMLCanvasElement>();
let dragging = $state(false);
let pointerId: number | undefined;
let dragStartX = 0;
let dragStartWidth = 0;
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
  if (!ctx || outline.length === 0) return;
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
  // Paint each actual face over the filled silhouette. A small overlap covers
  // antialiased seams; source-atop confines it to the silhouette's coverage.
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
  if (event.pointerId !== pointerId || !editorCanvas) return;
  const bounds = editorCanvas.getBoundingClientRect();
  const delta = ((event.clientX - dragStartX) * editorWidth) / bounds.width;
  shoulderWidth = clampShoulderWidth(dragStartWidth + delta / editorScale);
}

function startDrag(event: PointerEvent) {
  if (event.button !== 0 || pointerId !== undefined) return;
  pointerId = event.pointerId;
  dragStartX = event.clientX;
  dragStartWidth = shoulderWidth;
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

$effect(() => {
  const dpr = devicePixelRatio.current ?? 1;
  if (editorCanvas)
    draw(editorCanvas, editorWidth, editorHeight, editorScale, dpr);
  if (nativeCanvas) draw(nativeCanvas, previewWidth, previewHeight, 1, dpr);
  if (flightCanvas)
    draw(flightCanvas, previewWidth, previewHeight, BUILD_FLIGHT_SCALE, dpr);
});
</script>

<main class="workspace">
  <header class="workspace-heading">
    <div>
      <h1>Hull workspace</h1>
      <p>Shape the outline and inspect its shading at flight scale.</p>
    </div>
    <p class="status">Working hull · changes are not saved</p>
  </header>

  <div class="workbench">
    <section class="stage" aria-labelledby="editor-title">
      <h2 id="editor-title">Hull editor</h2>
      <p class="hint">One square = one CAD unit · bow up · shoulders mirror</p>
      <div class="editor" style={`--grid: ${editorScale}px`}>
        <canvas
          bind:this={editorCanvas}
          width={editorWidth}
          height={editorHeight}
          aria-hidden="true"
        ></canvas>
        <div class="centreline" aria-hidden="true"></div>
        <div
          class="mirror-handle"
          aria-hidden="true"
          style:left={`${((editorWidth / 2 - shoulderWidth * editorScale) / editorWidth) * 100}%`}
          style:top={`${((editorHeight / 2 + SHOULDER_Y * editorScale) / editorHeight) * 100}%`}
        ></div>
        <button
          class="shoulder-handle"
          class:dragging
          style:left={`${((editorWidth / 2 + shoulderWidth * editorScale) / editorWidth) * 100}%`}
          style:top={`${((editorHeight / 2 + SHOULDER_Y * editorScale) / editorHeight) * 100}%`}
          type="button"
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
          <span aria-hidden="true">
            <svg
              viewBox="0 0 20 12"
              width="18"
              height="12"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M1 6h18M5 2 1 6l4 4M15 2l4 4-4 4"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </span>
        </button>
      </div>
      <p class="hint">
        Shoulder half-width: {shoulderWidth.toFixed(1)} CAD units · arrow keys
        adjust, Home / End reach limits
      </p>
    </section>

    <aside aria-labelledby="inspector-title">
      <h2 id="inspector-title">Hull inspector</h2>
      <div class="shoulder-value">
        <span>Shoulder half-width</span>
        <strong>{shoulderWidth.toFixed(1)} CAD units</strong>
      </div>
      <div class="height-control">
        <RingSlider
          bind:value={ridgeHeight}
          min={HEIGHT_MIN}
          max={HEIGHT_MAX}
          step={HEIGHT_STEP}
          label="Centreline vertex height"
          unit="CAD units"
          digits={1}
        />
      </div>
      <figure>
        <div role="img" aria-labelledby="native-preview">
          <canvas
            bind:this={nativeCanvas}
            width={previewWidth}
            height={previewHeight}
            aria-hidden="true"
          ></canvas>
        </div>
        <figcaption>
          <span id="native-preview">Native scale preview</span
          ><small>1 CSS px per CAD unit</small>
        </figcaption>
      </figure>
      <figure>
        <div role="img" aria-labelledby="flight-preview">
          <canvas
            bind:this={flightCanvas}
            width={previewWidth}
            height={previewHeight}
            aria-hidden="true"
          ></canvas>
        </div>
        <figcaption>
          <span id="flight-preview">Flight scale preview</span
          ><small>{BUILD_FLIGHT_SCALE} CSS px per CAD unit</small>
        </figcaption>
      </figure>
    </aside>
  </div>
</main>

<style>
.workspace {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--spacing-md);
}
.workspace-heading {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: var(--spacing-md);
  margin-bottom: var(--spacing-md);
}
h1 {
  font-size: var(--font-size-lead);
  margin: 0 0 var(--spacing-xs);
}
.status {
  font-size: var(--font-size-caption);
}
h2 {
  font-size: var(--font-size-body);
  margin: 0 0 var(--spacing-xs);
}
p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-body);
  line-height: var(--line-height-ui);
}
.workbench {
  display: flex;
  align-items: stretch;
  gap: var(--spacing-md);
}
.stage,
aside {
  border: 1px solid var(--color-border-subtle);
  background: var(--color-elev-1);
  padding: var(--spacing-md);
}
.stage {
  flex: 1;
  min-width: 0;
}
.hint {
  font-size: var(--font-size-caption);
  margin: var(--spacing-xs) 0;
}
.editor {
  position: relative;
  width: 640px;
  height: 480px;
  margin-top: var(--spacing-sm);
  background-color: var(--color-void);
  background-image:
    linear-gradient(to right, var(--color-border-subtle) 1px, transparent 1px),
    linear-gradient(to bottom, var(--color-border-subtle) 1px, transparent 1px);
  background-size: var(--grid) var(--grid);
}
canvas {
  display: block;
}
.editor canvas {
  width: 640px;
  height: 480px;
}
.centreline {
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--color-text-muted);
  pointer-events: none;
}
.shoulder-handle,
.mirror-handle {
  position: absolute;
  transform: translate(-50%, -50%);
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
.mirror-handle {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--color-text-muted);
  pointer-events: none;
}
aside {
  display: grid;
  align-content: start;
  gap: var(--spacing-sm);
  width: 280px;
}
.shoulder-value {
  display: flex;
  justify-content: space-between;
  gap: var(--spacing-sm);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.shoulder-value strong {
  color: var(--color-text);
  font-weight: normal;
}
figure {
  display: grid;
  gap: var(--spacing-xs);
  margin: 0;
}
.workbench aside canvas {
  width: 240px;
  height: 144px;
  background: var(--color-void);
}
figcaption {
  display: grid;
  gap: var(--spacing-xs);
  font-size: var(--font-size-label);
}
small {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
</style>
