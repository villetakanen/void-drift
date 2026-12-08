<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { drawStabilizerSlits, type PartId } from "@void-drift/mode-a";
import { MK2_ART, mk2Outlets } from "./mk2-experiment";
import { outletGeometry } from "./mk2-flight";
import {
  AFT_PARTS,
  drawMk2Ship,
  FIGHTER_SLOTS,
  HULL_PARTS,
  loadMk2Hull,
  type Mk2Slots,
  mk2Mounts,
  SELECTED_SLOTS,
  SIDE_ENGINES,
} from "./mk2-slots";

const WIDTH = 640;
const HEIGHT = 660;
/** Pixels per hull unit: the nose at x 48 down to the aft engines fits. */
const PX = 7.5;
/** Canvas row of ship x 0; the nose sits 24 pixels from the top. */
const CY = 24 + MK2_ART.nose * PX;
const FLIGHT_PX = 0.65;
const FLIGHT_W = 52;
const FLIGHT_H = Math.ceil((MK2_ART.nose + 36) * FLIGHT_PX);
const STEP = 0.5;

const DEFAULTS = SELECTED_SLOTS;
/** The two selected stabilizer pairs: fixed context, not draggable. */
const STABILIZERS = mk2Outlets(2).map((outlet) => ({
  x: outlet.x,
  y: outlet.y,
  ...outletGeometry(outlet),
}));

let sideX = $state<number>(DEFAULTS.sideX);
let sideY = $state<number>(DEFAULTS.sideY);
let sideAngle = $state<number>(DEFAULTS.sideAngle);
let engine = $state<PartId>(DEFAULTS.engine);
let aftX = $state<number>(DEFAULTS.aftX);
let aftY = $state<number>(DEFAULTS.aftY);
let aftLeft = $state<PartId | "">(DEFAULTS.aftLeft ?? "");
let aftRight = $state<PartId | "">(DEFAULTS.aftRight ?? "");
let hullX = $state<number>(DEFAULTS.hullX);
let hullY = $state<number>(DEFAULTS.hullY);
let hullLeft = $state<PartId | "">(DEFAULTS.hullLeft ?? "");
let hullRight = $state<PartId | "">(DEFAULTS.hullRight ?? "");
let aftBeneath = $state(DEFAULTS.aftBeneath);
let showHull = $state(true);
let showMarks = $state(true);
let copied = $state(false);
const engineLabel = $derived(
  SIDE_ENGINES.find((option) => option.id === engine)?.label ?? "",
);
function setEngine(label: string) {
  const option = SIDE_ENGINES.find((entry) => entry.label === label);
  if (option) engine = option.id;
}

let canvas = $state<HTMLCanvasElement>();
let flight = $state<HTMLCanvasElement>();
let raster = $state<HTMLCanvasElement | null>(null);
let dragging: "side" | "aft" | "hull" | null = null;

$effect(() => {
  loadMk2Hull().then(
    (loaded) => {
      raster = loaded;
    },
    () => {},
  );
});

const slots = $derived<Mk2Slots>({
  sideX,
  sideY,
  sideAngle,
  engine,
  aftX,
  aftY,
  aftLeft: aftLeft || null,
  aftRight: aftRight || null,
  hullX,
  hullY,
  hullLeft: hullLeft || null,
  hullRight: hullRight || null,
  aftBeneath,
});
const mounts = $derived(mk2Mounts(slots));
const fighterMounts = mk2Mounts(FIGHTER_SLOTS);

const placement = $derived({
  units:
    "ship-local, +x forward, +y starboard; hull units at Fighter hull width; origin as the Fighter's, nose at x 48",
  side: { x: sideX, y: sideY, angleDegrees: sideAngle, part: engine },
  aft: { x: aftX, y: aftY, left: aftLeft || null, right: aftRight || null },
  hull: {
    x: hullX,
    y: hullY,
    left: hullLeft || null,
    right: hullRight || null,
  },
  aftBeneathHull: aftBeneath,
  fighterToday: {
    side: {
      x: FIGHTER_SLOTS.sideX,
      y: FIGHTER_SLOTS.sideY,
      angleDegrees: FIGHTER_SLOTS.sideAngle,
      part: FIGHTER_SLOTS.engine,
    },
    aft: {
      x: FIGHTER_SLOTS.aftX,
      y: FIGHTER_SLOTS.aftY,
      left: FIGHTER_SLOTS.aftLeft,
      right: FIGHTER_SLOTS.aftRight,
    },
    hull: {
      x: FIGHTER_SLOTS.hullX,
      y: FIGHTER_SLOTS.hullY,
      left: FIGHTER_SLOTS.hullLeft,
      right: FIGHTER_SLOTS.hullRight,
    },
    aftBeneathHull: FIGHTER_SLOTS.aftBeneath,
  },
});
const readout = $derived(JSON.stringify(placement, null, 2));

function ring(
  ctx: CanvasRenderingContext2D,
  list: ReturnType<typeof mk2Mounts>,
  radius: number,
) {
  for (const m of list) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.beginPath();
    ctx.arc(0, 0, radius / PX, 0, Math.PI * 2);
    ctx.moveTo(-9 / PX, 0);
    ctx.lineTo(22 / PX, 0);
    ctx.stroke();
    ctx.restore();
  }
}
function drawMarks(ctx: CanvasRenderingContext2D) {
  const ink = getComputedStyle(ctx.canvas).color;
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 1 / PX;
  // The Fighter's own slots, faint, to compare a moved slot against.
  ctx.globalAlpha = 0.18;
  ctx.setLineDash([2 / PX, 3 / PX]);
  ring(ctx, fighterMounts, 5);
  ctx.globalAlpha = 0.35;
  ctx.setLineDash([4 / PX, 4 / PX]);
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(MK2_ART.nose + 3, 0);
  // The three mirrored pairs.
  ctx.moveTo(sideX, -sideY);
  ctx.lineTo(sideX, sideY);
  ctx.moveTo(hullX, -hullY);
  ctx.lineTo(hullX, hullY);
  ctx.moveTo(aftX, -aftY);
  ctx.lineTo(aftX, aftY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ring(ctx, mounts, 5);
  ctx.restore();
}

function prepare(target: HTMLCanvasElement, width: number, height: number) {
  const ctx = target.getContext("2d");
  if (!ctx) return null;
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
  target.width = width * dpr;
  target.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}

$effect(() => {
  if (!canvas) return;
  const ctx = prepare(canvas, WIDTH, HEIGHT);
  if (!ctx) return;
  ctx.translate(WIDTH / 2, CY);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(PX, PX);
  drawMk2Ship(ctx, slots, raster, { hull: showHull });
  for (const pair of STABILIZERS) drawStabilizerSlits(ctx, pair);
  if (showMarks) drawMarks(ctx);
});

$effect(() => {
  if (!flight) return;
  const ctx = prepare(flight, FLIGHT_W, FLIGHT_H);
  if (!ctx) return;
  ctx.translate(FLIGHT_W / 2, (MK2_ART.nose + 4) * FLIGHT_PX);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(FLIGHT_PX, FLIGHT_PX);
  drawMk2Ship(ctx, slots, raster, { hull: showHull });
  for (const pair of STABILIZERS) drawStabilizerSlits(ctx, pair);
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
  const candidates = [
    ["side", reach(sideX, sideY)],
    ["aft", reach(aftX, aftY)],
    ["hull", reach(hullX, hullY)],
  ] as const;
  const [group, distance] = candidates.reduce((a, b) => (b[1] < a[1] ? b : a));
  if (distance > 4) return;
  dragging = group;
  (event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId);
  pointerMove(event);
}
function pointerMove(event: PointerEvent) {
  if (!dragging) return;
  const p = local(event);
  if (dragging === "side") {
    sideX = snap(p.x, -26, 22);
    sideY = snap(Math.abs(p.y), 0, 30);
  } else if (dragging === "aft") {
    aftX = snap(p.x, -34, 15);
    aftY = snap(Math.abs(p.y), 0, 22);
  } else {
    hullX = snap(p.x, -20, 40);
    hullY = snap(Math.abs(p.y), 0, 20);
  }
}
function reset() {
  sideX = DEFAULTS.sideX;
  sideY = DEFAULTS.sideY;
  sideAngle = DEFAULTS.sideAngle;
  engine = DEFAULTS.engine;
  aftX = DEFAULTS.aftX;
  aftY = DEFAULTS.aftY;
  aftLeft = DEFAULTS.aftLeft ?? "";
  aftRight = DEFAULTS.aftRight ?? "";
  hullX = DEFAULTS.hullX;
  hullY = DEFAULTS.hullY;
  hullLeft = DEFAULTS.hullLeft ?? "";
  hullRight = DEFAULTS.hullRight ?? "";
  aftBeneath = DEFAULTS.aftBeneath;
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
    aria-label="Advance Fighter Mk.2 first draft with lettering, bow up and enlarged, with its side, aft and hull-mount slots. Drag a slot to move its mirrored pair."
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
        options={SIDE_ENGINES.map((option) => option.label)}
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
        min={-34}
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
      <label class="row" for="mk2-aft-beneath">
        <span>Draw beneath the hull</span>
        <Switch id="mk2-aft-beneath" bind:checked={aftBeneath} />
      </label>
    </section>
    <section>
      <h4>Hull mounts · beneath the hull, mirrored in placement</h4>
      <RingSlider
        label="Fore–aft"
        unit="u"
        digits={1}
        min={-20}
        max={40}
        step={STEP}
        bind:value={hullX}
      />
      <RingSlider
        label="Out from centreline"
        unit="u"
        digits={1}
        min={0}
        max={20}
        step={STEP}
        bind:value={hullY}
      />
      <label class="row">
        <span>Port</span>
        <select bind:value={hullLeft}>
          {#each HULL_PARTS as option (option.id)}
            <option value={option.id}>{option.label}</option>
          {/each}
        </select>
      </label>
      <label class="row">
        <span>Starboard</span>
        <select bind:value={hullRight}>
          {#each HULL_PARTS as option (option.id)}
            <option value={option.id}>{option.label}</option>
          {/each}
        </select>
      </label>
    </section>
    <section>
      <h4>View</h4>
      <label class="row" for="mk2-show-hull">
        <span>Hull</span>
        <Switch id="mk2-show-hull" bind:checked={showHull} />
      </label>
      <label class="row" for="mk2-show-marks">
        <span>Mount marks, with the Fighter's faint</span>
        <Switch id="mk2-show-marks" bind:checked={showMarks} />
      </label>
    </section>
    <section>
      <h4>Flight scale, 0.65 pixels per unit</h4>
      <canvas
        class="flight"
        bind:this={flight}
        style:width="{FLIGHT_W}px"
        style:height="{FLIGHT_H}px"
        aria-label="The same ship at flight scale with the slots as set."
      ></canvas>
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
  height: 660px;
  background: var(--color-void);
  border: var(--flight-border);
  color: var(--color-text);
  touch-action: none;
  cursor: grab;
}
canvas.flight {
  cursor: default;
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
