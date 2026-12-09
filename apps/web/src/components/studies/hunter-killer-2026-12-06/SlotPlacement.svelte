<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import type { PartId } from "@void-drift/mode-a";
import {
  BOW,
  drawFittedHull,
  SELECTED_SLOTS,
  type SlotPlacement,
  slotMounts,
} from "./hull";

const WIDTH = 640;
const HEIGHT = 600;
/** The ship sits above centre: engines run out past the stern. */
const CY = 250;
const PX = 11;
const STEP = 0.5;

const ENGINES = [
  { id: "ion", label: "Light ion" },
  { id: "heavy-ion", label: "Heavy ion" },
  { id: "fusion", label: "Fission" },
] as const;
const AFT_PARTS = [
  { id: "", label: "Empty" },
  { id: "drone-launcher", label: "Drone Launcher" },
  { id: "ion-point-defence", label: "Ion point defence" },
  { id: "light-ion-cannon", label: "Light Ion Cannon" },
  { id: "plasma-rifle", label: "Plasma rifle" },
] as const;

const DEFAULTS = SELECTED_SLOTS;

let sideX = $state<number>(DEFAULTS.sideX);
let sideY = $state<number>(DEFAULTS.sideY);
let sideAngle = $state<number>(DEFAULTS.sideAngle);
let aftX = $state<number>(DEFAULTS.aftX);
let aftY = $state<number>(DEFAULTS.aftY);
let engine = $state<PartId>(DEFAULTS.engine);
let aftLeft = $state<PartId | "">(DEFAULTS.aftLeft ?? "");
let aftRight = $state<PartId | "">(DEFAULTS.aftRight ?? "");
let aftBeneath = $state(false);
let showHull = $state(true);
let showMarks = $state(true);
let copied = $state(false);
const engineLabel = $derived(
  ENGINES.find((option) => option.id === engine)?.label ?? "",
);
function setEngine(label: string) {
  const option = ENGINES.find((entry) => entry.label === label);
  if (option) engine = option.id;
}

let canvas = $state<HTMLCanvasElement>();
let dragging: "side" | "aft" | null = null;

const placement = $derived({
  units:
    "ship-local, +x forward, +y starboard; hull units at Fighter hull width; origin at mid-length",
  bow: Number(BOW.toFixed(2)),
  side: { x: sideX, y: sideY, angleDegrees: sideAngle, part: engine },
  aft: { x: aftX, y: aftY, left: aftLeft || null, right: aftRight || null },
  aftBeneathHull: aftBeneath,
});
const readout = $derived(JSON.stringify(placement, null, 2));

const slots = $derived<SlotPlacement>({
  sideX,
  sideY,
  sideAngle,
  engine,
  aftX,
  aftY,
  aftLeft: aftLeft || null,
  aftRight: aftRight || null,
  aftBeneath,
});
const mounts = $derived(slotMounts(slots));

function drawMarks(ctx: CanvasRenderingContext2D) {
  const ink = getComputedStyle(ctx.canvas).color;
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 1 / PX;
  ctx.globalAlpha = 0.35;
  ctx.setLineDash([4 / PX, 4 / PX]);
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(30, 0);
  // The linked side pair.
  ctx.moveTo(sideX, -sideY);
  ctx.lineTo(sideX, sideY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  for (const m of mounts) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.beginPath();
    ctx.arc(0, 0, 5 / PX, 0, Math.PI * 2);
    ctx.moveTo(-9 / PX, 0);
    ctx.lineTo(22 / PX, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

$effect(() => {
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
  canvas.width = WIDTH * dpr;
  canvas.height = HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.translate(WIDTH / 2, CY);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(PX, PX);
  drawFittedHull(ctx, slots, { hull: showHull });
  if (showMarks) drawMarks(ctx);
});

const snap = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(value / STEP) * STEP));

/** Pointer position in ship-local units. */
function local(event: PointerEvent) {
  const box = (
    event.currentTarget as HTMLCanvasElement
  ).getBoundingClientRect();
  const px = ((event.clientX - box.left) / box.width) * WIDTH - WIDTH / 2;
  const py = ((event.clientY - box.top) / box.height) * HEIGHT - CY;
  return { x: -py / PX, y: px / PX };
}
function pointerDown(event: PointerEvent) {
  const p = local(event);
  const reach = (x: number, y: number) =>
    Math.hypot(p.x - x, Math.abs(p.y) - y);
  const toSide = reach(sideX, sideY);
  const toAft = reach(aftX, aftY);
  if (Math.min(toSide, toAft) > 4) return;
  dragging = toSide <= toAft ? "side" : "aft";
  (event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId);
  pointerMove(event);
}
function pointerMove(event: PointerEvent) {
  if (!dragging) return;
  const p = local(event);
  if (dragging === "side") {
    sideX = snap(p.x, -26, 22);
    sideY = snap(Math.abs(p.y), 0, 30);
  } else {
    aftX = snap(p.x, -30, 15);
    aftY = snap(Math.abs(p.y), 0, 22);
  }
}
function reset() {
  sideX = DEFAULTS.sideX;
  sideY = DEFAULTS.sideY;
  sideAngle = DEFAULTS.sideAngle;
  aftX = DEFAULTS.aftX;
  aftY = DEFAULTS.aftY;
}
async function copy() {
  await navigator.clipboard.writeText(readout);
  copied = true;
  setTimeout(() => {
    copied = false;
  }, 1500);
}
</script>

<div class="tool">
  <canvas
    bind:this={canvas}
    aria-label="Hunter-Killer draft, bow up, with its four slots. Drag a slot to move its mirrored pair."
    onpointerdown={pointerDown}
    onpointermove={pointerMove}
    onpointerup={() => (dragging = null)}
    onpointercancel={() => (dragging = null)}
  ></canvas>
  <div class="controls">
    <section>
      <h4>Side pair · angled, linked</h4>
      <RingSlider
        label="Fore–aft"
        unit="u"
        digits={1}
        min={-26}
        max={22}
        step={STEP}
        bind:value={sideX}
      />
      <RingSlider
        label="Out from centreline"
        unit="u"
        digits={1}
        min={0}
        max={30}
        step={STEP}
        bind:value={sideY}
      />
      <RingSlider
        label="Angle"
        unit="°"
        min={0}
        max={60}
        step={1}
        bind:value={sideAngle}
      />
      <SegmentedControl
        label="Engine"
        options={ENGINES.map((option) => option.label)}
        stretch
        bind:value={() => engineLabel, setEngine}
      />
    </section>
    <section>
      <h4>Aft pair · straight, mirrored in placement</h4>
      <RingSlider
        label="Fore–aft"
        unit="u"
        digits={1}
        min={-30}
        max={15}
        step={STEP}
        bind:value={aftX}
      />
      <RingSlider
        label="Out from centreline"
        unit="u"
        digits={1}
        min={0}
        max={22}
        step={STEP}
        bind:value={aftY}
      />
      <label class="row">
        <span>Port</span>
        <select bind:value={aftLeft}>
          {#each AFT_PARTS as option (option.id)}
            <option value={option.id}>{option.label}</option>
          {/each}
        </select>
      </label>
      <label class="row">
        <span>Starboard</span>
        <select bind:value={aftRight}>
          {#each AFT_PARTS as option (option.id)}
            <option value={option.id}>{option.label}</option>
          {/each}
        </select>
      </label>
      <label class="row" for="hk-aft-beneath">
        <span>Draw beneath the hull</span>
        <Switch id="hk-aft-beneath" bind:checked={aftBeneath} />
      </label>
    </section>
    <section>
      <h4>View</h4>
      <label class="row" for="hk-show-hull">
        <span>Hull</span>
        <Switch id="hk-show-hull" bind:checked={showHull} />
      </label>
      <label class="row" for="hk-show-marks">
        <span>Mount marks</span>
        <Switch id="hk-show-marks" bind:checked={showMarks} />
      </label>
    </section>
    <div class="actions">
      <button type="button" class="btn btn-ghost" onclick={reset}>
        Reset placement
      </button>
      <button type="button" class="btn btn-normal" onclick={copy}>
        {copied ? "Copied" : "Copy placement"}
      </button>
    </div>
    <pre>{readout}</pre>
  </div>
</div>

<style>
.tool {
  display: grid;
  grid-template-columns: 640px minmax(16rem, 22rem);
  gap: var(--spacing-lg);
  align-items: start;
  margin-block: var(--spacing-lg);
}
canvas {
  display: block;
  width: 640px;
  height: 600px;
  background: var(--color-void);
  border: var(--flight-border);
  color: var(--color-text);
  touch-action: none;
  cursor: grab;
}
.controls,
section {
  display: grid;
  gap: var(--spacing-sm);
}
.controls {
  gap: var(--spacing-lg);
}
h4 {
  margin: 0;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
}
.actions {
  display: flex;
  gap: var(--spacing-sm);
}
pre {
  margin: 0;
  padding: var(--spacing-sm);
  border: var(--flight-border);
  overflow: auto;
}
</style>
