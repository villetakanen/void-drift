<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import { BUILD_FLIGHT_SCALE } from "@void-drift/mode-a";
import { tick } from "svelte";
import { devicePixelRatio } from "svelte/reactivity/window";
import {
  clampShoulderWidth,
  DEFAULT_HEIGHT,
  DEFAULT_SHOULDER_WIDTH,
  faceCentroid,
  HEIGHT_MAX,
  HEIGHT_MIN,
  HEIGHT_STEP,
  hitTestHullFace,
  hullBounds,
  hullFaces,
  hullOutline,
  mirrorFaceIndex,
  SHOULDER_MAX,
  SHOULDER_MIN,
  SHOULDER_Y,
  screenToCad,
} from "../lib/hull";
import type { SelectionMode } from "../lib/hull-schema";
import InspectorSection from "../ui/InspectorSection.svelte";
import NumberField from "../ui/NumberField.svelte";
import PropertyRow from "../ui/PropertyRow.svelte";
import StatusBar from "../ui/StatusBar.svelte";
import ToolRail from "../ui/ToolRail.svelte";
import {
  isEditableShortcutTarget,
  matchToolRailShortcut,
  type ToolRailItem,
} from "../ui/tool-rail";
import WorkbenchShell from "../ui/WorkbenchShell.svelte";

let singleKeyShortcuts = $state(true);
const tools: readonly ToolRailItem<SelectionMode>[] = $derived([
  {
    id: "node",
    label: "Select Node",
    shortcut: singleKeyShortcuts ? "N" : undefined,
  },
  {
    id: "surface",
    label: "Select Surface",
    shortcut: singleKeyShortcuts ? "S" : undefined,
  },
  {
    id: "object",
    label: "Select Object",
    shortcut: singleKeyShortcuts ? "O" : undefined,
  },
]);
let mode = $state<SelectionMode>("node");
let selectedFaceIndex = $state<number | null>(0);
let activeFaceIndex = $state(0);
let shoulderHandle = $state<HTMLDivElement>();
let toolRail: { containsFocus(): boolean; focusSelected(): void } | undefined;
let hoveredFaceIndex = $state<number | null>(null);
let objectSelected = $state(true);
let selector = $state<HTMLDivElement>();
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
const bounds = $derived(hullBounds(outline, ridgeHeight));
const selectedFace = $derived(
  selectedFaceIndex === null ? null : faces[selectedFaceIndex],
);
const mirrorIndex = $derived(
  selectedFaceIndex === null
    ? 0
    : mirrorFaceIndex(faces.length, selectedFaceIndex),
);
function cancelShoulderDrag() {
  if (pointerId !== undefined && shoulderHandle?.hasPointerCapture(pointerId))
    shoulderHandle.releasePointerCapture(pointerId);
  pointerId = undefined;
  dragging = false;
}
async function setMode(next: SelectionMode) {
  const wasInRail = toolRail?.containsFocus();
  const wasOnStage =
    document.activeElement === shoulderHandle ||
    document.activeElement === selector;
  if (next !== "node") cancelShoulderDrag();
  mode = next;
  if (next === "surface" && selectedFaceIndex === null)
    selectedFaceIndex = activeFaceIndex;
  if (next === "object") objectSelected = true;
  await tick();
  if (wasInRail) toolRail?.focusSelected();
  else if (wasOnStage) (next === "node" ? shoulderHandle : selector)?.focus();
}
$effect(() => {
  if (selectedFaceIndex !== null) activeFaceIndex = selectedFaceIndex;
});
function windowKey(event: KeyboardEvent) {
  if (!singleKeyShortcuts || isEditableShortcutTarget(event.target)) return;
  const next = matchToolRailShortcut(tools, event.key, event);
  if (next) {
    event.preventDefault();
    setMode(next);
  }
}
function stagePoint(event: MouseEvent) {
  if (!stageElement) return null;
  const rect = stageElement.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return screenToCad(
    ((event.clientX - rect.left) * stageWidth) / rect.width,
    ((event.clientY - rect.top) * stageHeight) / rect.height,
    stageWidth,
    stageHeight,
    editorScale,
  );
}
function stageClick(event: MouseEvent) {
  const point = stagePoint(event);
  if (!point) return;
  const index = hitTestHullFace(faces, point);
  if (mode === "surface") selectedFaceIndex = index;
  else objectSelected = index !== null;
  selector?.focus();
}
function stageKey(event: KeyboardEvent) {
  if (mode === "surface") {
    if (event.key === "Escape") selectedFaceIndex = null;
    else if (event.key === "Enter" || event.key === " ")
      selectedFaceIndex = activeFaceIndex;
    else if (event.key === "Home") selectedFaceIndex = 0;
    else if (event.key === "End") selectedFaceIndex = faces.length - 1;
    else if (["ArrowRight", "ArrowDown"].includes(event.key))
      selectedFaceIndex = (activeFaceIndex + 1) % faces.length;
    else if (["ArrowLeft", "ArrowUp"].includes(event.key))
      selectedFaceIndex = (activeFaceIndex + faces.length - 1) % faces.length;
    else return;
  } else {
    if (event.key === "Escape") objectSelected = false;
    else if (event.key === "Enter" || event.key === " ") objectSelected = true;
    else return;
  }
  event.preventDefault();
}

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

<svelte:window onkeydown={windowKey} />
<WorkbenchShell>
  {#snippet toolrail()}
    <ToolRail
      bind:this={toolRail}
      items={tools}
      bind:value={() => mode, setMode}
    >
      {#snippet icon(item)}
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
          aria-hidden="true"
        >
          {#if item.id === "node"}
            <path d="M3 12 8 3l5 9Z" />
            <circle cx="8" cy="3" r="1.4" fill="currentColor" />
          {:else if item.id === "surface"}
            <path d="M2 13 8 2l6 11Z M8 2v11" />
          {:else}
            <path
              d="M3 4h10v9H3z M1 2h3M1 2v3M15 2h-3M15 2v3M1 15h3M1 15v-3M15 15h-3M15 15v-3"
            />
          {/if}
        </svg>
      {/snippet}
    </ToolRail>
  {/snippet}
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
      {#if mode === "node"}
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
          bind:this={shoulderHandle}
          aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home End"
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
      {:else}
        <div
          class="selector"
          bind:this={selector}
          role="listbox"
          aria-label={mode === "surface"
            ? "Hull surfaces"
            : "Workspace objects"}
          tabindex="0"
          aria-activedescendant={mode === "surface"
            ? `hull-face-${activeFaceIndex}`
            : "hull-object-primary"}
          aria-keyshortcuts={mode === "surface"
            ? "ArrowLeft ArrowRight ArrowUp ArrowDown Home End Enter Space Escape"
            : "Enter Space Escape"}
          onclick={stageClick}
          onkeydown={stageKey}
          onpointermove={(event) => {
            const point = stagePoint(event);
            hoveredFaceIndex = point ? hitTestHullFace(faces, point) : null;
          }}
          onpointerleave={() => {
            hoveredFaceIndex = null;
          }}
        >
          {#if mode === "surface"}
            {#each faces as face, i}
              <div
                class="sr-only"
                id={`hull-face-${i}`}
                role="option"
                tabindex="-1"
                aria-selected={selectedFaceIndex === i}
              >
                Face {i + 1}, {face.side}, LCH step {face.shade}
              </div>
            {/each}
          {:else}
            <div
              class="sr-only"
              id="hull-object-primary"
              role="option"
              tabindex="-1"
              aria-selected={objectSelected}
            >
              Primary hull, {bounds.width.toFixed(1)} by
              {bounds.length.toFixed(1)}
              CAD units, {faces.length} faces, Mirror X
            </div>
          {/if}
          <svg
            aria-hidden="true"
            width="100%"
            height="100%"
            viewBox={`${-stageWidth / editorScale / 2} ${-stageHeight / editorScale / 2} ${stageWidth / editorScale} ${stageHeight / editorScale}`}
          >
            <title>Hull selection</title>
            {#if mode === "surface"}
              {#each faces as face, i}
                <polygon
                  points={face.vertices.map((v) => `${v.x},${v.y}`).join(" ")}
                  class:selected={selectedFaceIndex === i}
                  class:active={activeFaceIndex === i &&
                    selectedFaceIndex === null}
                  class:hovered={hoveredFaceIndex === i}
                />
              {/each}
              {#if selectedFace}
                <circle
                  class="centroid"
                  cx={faceCentroid(selectedFace).x}
                  cy={faceCentroid(selectedFace).y}
                  r="0.35"
                />
              {/if}
            {:else}
              <g>
                <polygon
                  class:object-selected={objectSelected}
                  class:object-active={!objectSelected}
                  class:hovered={hoveredFaceIndex !== null}
                  points={outline.map((v) => `${v.x},${v.y}`).join(" ")}
                />
                {#if objectSelected}
                  <rect
                    class="frame"
                    x={bounds.minX}
                    y={bounds.minY}
                    width={bounds.width}
                    height={bounds.length}
                  />
                  <path
                    class="ticks"
                    d={`M ${bounds.minX} ${bounds.minY + 1.5} v -1.5 h 1.5 M ${bounds.maxX - 1.5} ${bounds.minY} h 1.5 v 1.5 M ${bounds.minX} ${bounds.maxY - 1.5} v 1.5 h 1.5 M ${bounds.maxX - 1.5} ${bounds.maxY} h 1.5 v -1.5`}
                  />
                  <text x="0" y={bounds.minY - 1} text-anchor="middle">
                    {bounds.width.toFixed(1)}u
                  </text>
                  <text x={bounds.maxX + 1} y="0">
                    {bounds.length.toFixed(1)}u
                  </text>
                {/if}
              </g>
            {/if}
          </svg>
        </div>
      {/if}
    </div>
  {/snippet}
  {#snippet inspector()}
    {#if mode === "node"}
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
    {:else if mode === "surface"}
      <InspectorSection title="Surface">
        {#snippet meta()}
          <span class="meta"
            >{selectedFaceIndex === null
              ? `${faces.length} faces`
              : `Face ${selectedFaceIndex + 1} / ${faces.length}`}</span
          >
        {/snippet}
        {#if selectedFace && selectedFaceIndex !== null}
          <PropertyRow label="Face" value={`Face ${selectedFaceIndex + 1}`} />
          <PropertyRow
            label="Side"
            value={selectedFace.side === "port" ? "Port" : "Starboard"}
          />
          <PropertyRow
            label="Shade step"
            value={`Step ${selectedFace.shade} / 10`}
          />
          <PropertyRow label="LCH color"
            ><span class="swatch" style:background={selectedFace.color}></span>
            {selectedFace.color}</PropertyRow
          >
          <PropertyRow
            label="Mirror pair"
            value={`Face ${mirrorIndex + 1} · step ${faces[mirrorIndex].shade}`}
          />
          <PropertyRow
            label="Spine relief"
            value={`z ${ridgeHeight.toFixed(1)} u`}
          />
        {:else}
          <p class="empty">
            No surface selected — click a hull face or press arrows on the
            stage.
          </p>
        {/if}
      </InspectorSection>
    {:else}
      <InspectorSection title="Object">
        {#snippet meta()}
          <span class="meta">{objectSelected ? "Mirror X" : "Unselected"}</span>
        {/snippet}
        {#if objectSelected}
          <PropertyRow label="Object" value="Primary hull" />
          <PropertyRow label="Symmetry" value="Mirror X · x = 0" />
          <PropertyRow
            label="Width (X)"
            value={`${bounds.width.toFixed(1)} u (${bounds.minX.toFixed(1)}..+${bounds.maxX.toFixed(1)} u)`}
          />
          <PropertyRow
            label="Length (Y)"
            value={`${bounds.length.toFixed(1)} u (${bounds.minY.toFixed(0)}..+${bounds.maxY.toFixed(0)} u)`}
          />
          <PropertyRow
            label="Relief (Z)"
            value={`${bounds.relief.toFixed(1)} u (${bounds.minZ.toFixed(1)}..${bounds.maxZ.toFixed(1)} u)`}
          />
          <PropertyRow
            label="Faces"
            value={`${faces.length} (5 port · 5 starboard)`}
          />
        {:else}
          <p class="empty">
            No object selected — click the hull or choose it in Layers.
          </p>
        {/if}
      </InspectorSection>
      <InspectorSection title="Layers">
        {#snippet meta()}
          <span class="meta">1 object</span>
        {/snippet}
        <button
          type="button"
          class="layer-row"
          aria-pressed={objectSelected}
          onclick={() => {
            objectSelected = !objectSelected;
          }}
        >
          <span>Primary hull</span><span>Mirror X · 10f</span>
        </button>
      </InspectorSection>
    {/if}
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
          >{#if mode === "node"}
            Node · shoulder ±{shoulderWidth.toFixed(1)}u · spine
            {ridgeHeight.toFixed(1)}u
          {:else if mode === "surface"}
            {selectedFace && selectedFaceIndex !== null
              ? `Surface · F${selectedFaceIndex + 1}/${faces.length} · ${selectedFace.side} · step ${selectedFace.shade}/10 · ${selectedFace.color}`
              : `Surface · none (${faces.length} faces)`}
          {:else}
            {objectSelected
              ? `Object · Primary hull · ${bounds.width.toFixed(1)}×${bounds.length.toFixed(1)}u · z ${ridgeHeight >= 0 ? "+" : ""}${ridgeHeight.toFixed(1)}u · ${faces.length}f (5P/5S) · Mirror X`
              : "Object · none (1 object)"}
          {/if}</span
        ><button
          class="grid-toggle"
          type="button"
          aria-pressed={showGrid}
          onclick={() => {
            showGrid = !showGrid;
          }}
        >
          Grid
        </button><button
          class="status-toggle"
          type="button"
          aria-pressed={singleKeyShortcuts}
          aria-label="Keys: single-key mode shortcuts"
          onclick={() => {
            singleKeyShortcuts = !singleKeyShortcuts;
          }}
        >
          Keys
        </button>
      {/snippet}
      {#snippet trailing()}
        <span
          >{mode === "node"
            ? "←/→ adjust · Home/End limits"
            : mode === "surface"
              ? "Click/←→ face · Esc clear"
              : "Enter select · Esc clear"}{singleKeyShortcuts
            ? " · N/S/O mode"
            : ""}</span
        ><span>{editorScale}px/u</span><span>unsaved</span>
      {/snippet}
    </StatusBar>
  {/snippet}
</WorkbenchShell>
<style>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
.selector {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.selector:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -2px;
}
.selector polygon {
  fill: transparent;
  stroke: var(--color-border);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
}
.selector polygon.hovered {
  fill: color-mix(in lch, var(--color-text) 12%, transparent);
}
.selector polygon.selected {
  fill: color-mix(in lch, var(--color-selected) 18%, transparent);
  stroke: var(--color-selected);
  stroke-width: 1.5;
}
.selector polygon.object-selected {
  stroke: var(--color-selected);
  stroke-width: 1.5;
}
.selector:focus-visible polygon.active,
.selector:focus-visible polygon.object-active {
  stroke: var(--color-focus-ring);
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
}
.centroid {
  fill: var(--color-selected);
  pointer-events: none;
}
.frame,
.ticks {
  fill: none;
  stroke: var(--color-selected);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.frame {
  stroke-dasharray: 3 3;
}
.selector text {
  fill: var(--color-selected);
  font: 1.5px var(--font-family-ui);
  pointer-events: none;
}
.swatch {
  display: inline-block;
  width: 10px;
  height: 10px;
  border: 1px solid var(--color-border);
}
.empty {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  margin: 0;
}
.layer-row {
  display: flex;
  justify-content: space-between;
  gap: var(--spacing-sm);
  background: transparent;
  color: var(--color-text);
  border: 1px solid var(--color-border-subtle);
  font: var(--font-size-caption) var(--font-family-ui);
  padding: var(--spacing-xs);
  cursor: pointer;
}
.layer-row:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -2px;
}
.layer-row[aria-pressed="true"] {
  border-color: var(--color-selected);
}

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
.grid-toggle,
.status-toggle {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 var(--spacing-sm);
  color: var(--color-text-muted);
  background: var(--color-void);
  border: 1px solid var(--color-border-subtle);
  font: inherit;
  cursor: pointer;
}
.grid-toggle:focus-visible,
.status-toggle:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -2px;
}
.grid-toggle[aria-pressed="true"],
.status-toggle[aria-pressed="true"] {
  color: var(--color-selected);
  border-color: var(--color-selected);
}
@media (forced-colors: active) {
  .shoulder-handle {
    color: Highlight;
  }
  .shoulder-handle span {
    background: Canvas;
    border-color: Highlight;
    color: Highlight;
  }
  .spine-marker,
  .mirror-handle {
    background: CanvasText;
    forced-color-adjust: none;
  }
  .selector:focus-visible {
    outline-color: Highlight;
  }
  .selector polygon {
    stroke: CanvasText;
  }
  .selector polygon.hovered {
    fill: GrayText;
  }
  .selector polygon.selected {
    fill: Highlight;
    stroke: HighlightText;
    forced-color-adjust: none;
  }
  .selector polygon.object-selected {
    stroke: Highlight;
    stroke-width: 2px;
  }
  .selector:focus-visible polygon.active,
  .selector:focus-visible polygon.object-active {
    stroke: CanvasText;
  }
  .centroid {
    fill: HighlightText;
  }
  .frame,
  .ticks {
    stroke: Highlight;
  }
  .selector text {
    fill: Highlight;
  }
  .layer-row[aria-pressed="true"],
  .grid-toggle[aria-pressed="true"],
  .status-toggle[aria-pressed="true"] {
    forced-color-adjust: none;
    color: HighlightText;
    background: Highlight;
    border-color: Highlight;
  }
}
</style>
