<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import ToolToggle from "@void-drift/design-system/ToolToggle.svelte";
import { onMount } from "svelte";
import { drawChrome } from "./lettering-chrome";
import { drawLetteringHull } from "./lettering-hull";
import { letteringOutlines } from "./lettering-outlines";

type Side = "port" | "starboard";
type Label = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  skew: number;
  uppercase: boolean;
};
const initial = (): Record<Side, Label> => ({
  port: {
    x: -2.99,
    y: -9.815,
    width: 11.05,
    height: 0.9186296086663868,
    rotation: 107,
    skew: 22,
    uppercase: false,
  },
  starboard: {
    x: 2.99,
    y: -9.815,
    width: 11.115,
    height: 1.020500832581487,
    rotation: -106,
    skew: -22,
    uppercase: true,
  },
});
const defaults = initial();
let labels = $state(defaults);
let selected = $state<Side>("port");
let guides = $state(false);
let fitted = $state(false);
let zoom = $state(false);
let anchor = $state({ x: defaults.port.x, y: defaults.port.y });
let size = $state({ width: 0, height: 0, dpr: 1 });
let canvas: HTMLCanvasElement;
let drag: { id: number; dx: number; dy: number } | null = null;
let status = $state("");
let fallback = $state("");
const instanceId = $props.id();
const current = $derived(labels[selected]);
const json = $derived(
  JSON.stringify(
    {
      study: "Advance X-D Pursuit Corvette Mk.1",
      step: "02.13 / Hull lettering",
      convention:
        "Bow-up CAD coordinates; x right, y down; rotation clockwise in degrees; height is ink height; skew in degrees",
      labels,
    },
    null,
    2,
  ),
);
const outline = (side: Side, label: Label) =>
  letteringOutlines[
    side === "port"
      ? label.uppercase
        ? "MK-1 CORVETTE"
        : "MK-1 Corvette"
      : label.uppercase
        ? "ADVANCE X-D"
        : "Advance X-D"
  ];
const scale = () =>
  zoom
    ? Math.min(size.width / 32, size.height / 32)
    : Math.min(size.width / 100, size.height / 120);
const centre = () => (zoom ? anchor : { x: 0, y: 0 });
function select(side: Side) {
  selected = side;
  anchor = { x: labels[side].x, y: labels[side].y };
}
function setZoom(value: boolean) {
  if (value) anchor = { x: current.x, y: current.y };
  zoom = value;
}
onMount(() => {
  const observer = new ResizeObserver(([entry]) => {
    size = {
      width: entry.contentRect.width,
      height: entry.contentRect.height,
      dpr: window.devicePixelRatio || 1,
    };
  });
  observer.observe(canvas);
  return () => observer.disconnect();
});
function transform(ctx: CanvasRenderingContext2D, label: Label) {
  ctx.translate(label.x, label.y);
  ctx.rotate((label.rotation * Math.PI) / 180);
  ctx.transform(1, 0, Math.tan((label.skew * Math.PI) / 180), 1, 0, 0);
}
$effect(() => {
  const { width, height, dpr } = size;
  const state = labels;
  const active = selected;
  const show = guides;
  const isFitted = fitted;
  const s = scale();
  const c = centre();
  if (!canvas || !width || !height) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);
  ctx.scale(s, s);
  ctx.translate(-c.x, -c.y);
  drawLetteringHull(ctx, isFitted, (paintCtx) => {
    drawChrome(paintCtx, (ink) => {
      for (const side of ["port", "starboard"] as const) {
        const label = state[side];
        const shape = outline(side, label);
        ink.save();
        transform(ink, label);
        ink.scale(label.width, label.height * shape.aspect);
        ink.fill(new Path2D(shape.d));
        ink.restore();
      }
    });
  });
  if (show)
    for (const side of ["port", "starboard"] as const) {
      const label = state[side];
      ctx.save();
      transform(ctx, label);
      ctx.strokeStyle = side === active ? "#d2ed65" : "#a8b5bd";
      ctx.lineWidth = 1 / s;
      ctx.setLineDash([3 / s, 2 / s]);
      ctx.strokeRect(
        -label.width / 2,
        -label.height / 2,
        label.width,
        label.height,
      );
      ctx.restore();
    }
});
function point(event: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  const c = centre();
  return {
    x: (event.clientX - rect.left - size.width / 2) / scale() + c.x,
    y: (event.clientY - rect.top - size.height / 2) / scale() + c.y,
  };
}
function start(event: PointerEvent) {
  const p = point(event);
  const hit = (
    [selected, selected === "port" ? "starboard" : "port"] as Side[]
  ).find((side) => {
    const l = labels[side];
    const a = (-l.rotation * Math.PI) / 180;
    const dx = p.x - l.x,
      dy = p.y - l.y;
    const y = dx * Math.sin(a) + dy * Math.cos(a);
    const x =
      dx * Math.cos(a) -
      dy * Math.sin(a) -
      Math.tan((l.skew * Math.PI) / 180) * y;
    return Math.abs(x) <= l.width / 2 + 1 && Math.abs(y) <= l.height / 2 + 1;
  });
  if (!hit) return;
  // Preserve the zoom viewport during a drag, even when selecting the other label.
  selected = hit;
  drag = {
    id: event.pointerId,
    dx: p.x - labels[hit].x,
    dy: p.y - labels[hit].y,
  };
  canvas.setPointerCapture(event.pointerId);
  event.preventDefault();
}
function move(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId) return;
  const p = point(event);
  const clamp = (n: number) =>
    Math.max(-60, Math.min(60, Math.round(n * 10) / 10));
  labels[selected].x = clamp(p.x - drag.dx);
  labels[selected].y = clamp(p.y - drag.dy);
}
function stop(event: PointerEvent) {
  if (drag?.id === event.pointerId) drag = null;
}
function reset() {
  labels = initial();
  selected = "port";
  guides = false;
  fitted = false;
  zoom = false;
  anchor = { x: labels.port.x, y: labels.port.y };
  fallback = "";
  status = "Reset.";
}
async function copy() {
  const snapshot = json;
  try {
    await navigator.clipboard.writeText(snapshot);
    fallback = "";
    status = "JSON copied.";
  } catch {
    fallback = snapshot;
    status = "Copy failed; copy the snapshot below.";
  }
}
</script>

<div class="study" id="corvette-lettering">
  <div class="toolbar">
    <ToolButton label="Reset lettering" onActivate={reset}>Reset</ToolButton>
    <ToolButton label="Copy lettering JSON" onActivate={copy}
      >Copy JSON</ToolButton
    >
    <span>Drag either label; select a side for precise adjustment.</span>
    <span role="status">{status}</span>
  </div>
  {#if fallback}
    <div class="fallback">
      <label for={`${instanceId}-json`}>Copy JSON snapshot manually</label>
      <textarea id={`${instanceId}-json`} readonly value={fallback}></textarea>
      <ToolButton label="Close JSON" onActivate={() => (fallback = "")}
        >Close</ToolButton
      >
    </div>
  {/if}
  <div class="workspace">
    <div class="diagram">
      <div class="stage-toggle">
        <ToolToggle
          label="Guides"
          pressed={guides}
          onToggle={(value) => (guides = value)}
        />
        <ToolToggle
          label="Fitted"
          pressed={fitted}
          onToggle={(value) => (fitted = value)}
        />
        <ToolToggle label="Zoom selected" pressed={zoom} onToggle={setZoom} />
      </div>
      <canvas
        bind:this={canvas}
        aria-label="Bow-up Corvette hull; drag lettering to move it"
        onpointerdown={start}
        onpointermove={move}
        onpointerup={stop}
        onpointercancel={stop}
        onlostpointercapture={stop}
      ></canvas>
      <p>Bow up · CAD x right, y down · zoom stays fixed while moving</p>
    </div>
    <div class="controls">
      <h4>Hull lettering</h4>
      <SegmentedControl
        label="Selected label"
        options={["Port", "Starboard"]}
        bind:value={
          () => (selected === "port" ? "Port" : "Starboard"),
          (value) => select(value === "Port" ? "port" : "starboard")
        }
        stretch
      />
      <p>
        {selected === "port" ? "MK-1 Corvette" : "Advance X-D"}
        · independent placement
      </p>
      <ToolToggle
        label="Uppercase"
        pressed={current.uppercase}
        onToggle={(value) => (current.uppercase = value)}
      />
      <RingSlider
        label="x · right"
        unit="u"
        digits={1}
        min={-60}
        max={60}
        step={0.1}
        bind:value={current.x}
      />
      <RingSlider
        label="y · down"
        unit="u"
        digits={1}
        min={-60}
        max={60}
        step={0.1}
        bind:value={current.y}
      />
      <RingSlider
        label="Width"
        unit="u"
        digits={1}
        min={1}
        max={40}
        step={0.1}
        bind:value={current.width}
      />
      <RingSlider
        label="Height"
        unit="u"
        digits={1}
        min={0.2}
        max={10}
        step={0.1}
        bind:value={current.height}
      />
      <RingSlider
        label="Rotation · clockwise"
        unit="°"
        digits={0}
        min={-180}
        max={180}
        step={1}
        bind:value={current.rotation}
      />
      <RingSlider
        label="Skew"
        unit="°"
        digits={0}
        min={-60}
        max={60}
        step={1}
        bind:value={current.skew}
      />
    </div>
  </div>
</div>

<style>
.study {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--color-elev-1);
}
.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm);
  border: var(--flight-border);
  font: var(--font-size-caption) var(--font-family-ui);
}
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(260px, 1fr);
  gap: var(--spacing-md);
  flex: 1;
  min-height: 0;
  padding: var(--spacing-sm);
}
.diagram {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--color-void);
  border: var(--flight-border);
}
.stage-toggle {
  position: absolute;
  top: var(--spacing-sm);
  left: var(--spacing-sm);
  z-index: 1;
  display: flex;
  gap: var(--spacing-sm);
}
canvas {
  display: block;
  width: 100%;
  flex: 1;
  min-height: 0;
  touch-action: none;
  cursor: crosshair;
}
h4,
p {
  margin: 0;
}
.controls {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  display: grid;
  grid-auto-rows: max-content;
  align-content: start;
  gap: var(--spacing-xs);
  padding-top: var(--spacing-sm);
}
p {
  color: var(--color-text-muted);
  font: var(--font-size-caption) var(--font-family-ui);
}
.diagram p {
  text-align: center;
  margin: var(--spacing-xs);
}
.fallback {
  position: absolute;
  z-index: 2;
  inset: var(--spacing-md);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--spacing-sm);
  padding: var(--spacing-md);
  background: var(--color-elev-1);
  border: var(--flight-border);
  font: var(--font-size-caption) var(--font-family-ui);
}
.fallback textarea {
  box-sizing: border-box;
  width: 100%;
  flex: 1;
  min-height: 0;
  resize: none;
}
</style>
