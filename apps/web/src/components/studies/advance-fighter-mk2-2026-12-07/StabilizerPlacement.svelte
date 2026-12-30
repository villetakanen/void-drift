<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { AHK_STABILIZERS, drawStabilizerSlits } from "@void-drift/mode-a";

/** ShipCAD viewBox of the first draft: +x starboard, -y forward, one unit per hull unit. */
const HULL_SRC =
  "/studies/advance-fighter-mk2-2026-12-07/02-3-lettering-both.svg";
const CAD = {
  left: -13.528125,
  top: -22.303125,
  width: 27.05625,
  length: 49.765625,
};
/** Assumed: the draft's nose sits on the Fighter's nose, at ship x 31.2. */
const NOSE = 31.2;
/** shipX = CAD_Y_OFFSET - cadY, shipY = cadX. */
const CAD_Y_OFFSET = NOSE + CAD.top;

const WIDTH = 640;
const HEIGHT = 600;
const PX = 11;
/** Canvas row of the nose; the view runs from the nose back to ship x -4. */
const NOSE_ROW = 24;
const ORIGIN_ROW = NOSE_ROW + NOSE * PX;
const FLIGHT_PX = 1;
const STEP = 0.5;
const COUNTS = ["One pair", "Two pairs"];

/** Angle from aft towards outboard: 0 pushes the bow aft, 90 sideways. */
const degrees = (fx: number, fy: number) =>
  (Math.atan2(fy, -fx) * 180) / Math.PI;
const leverOf = (x: number, y: number, fx: number, fy: number) =>
  x * fy + y * fx;

/** The Fighter today: force normal to its bow edge, from stabilizers.ts. */
const FIGHTER_EDGE = Math.hypot(66, 20);
const FIGHTER_FX = -20 / FIGHTER_EDGE;
const FIGHTER_FY = 66 / FIGHTER_EDGE;
const FIGHTER = {
  x: 22.1,
  y: 1.625,
  angle: degrees(FIGHTER_FX, FIGHTER_FY),
  lever: leverOf(22.1, 1.625, FIGHTER_FX, FIGHTER_FY),
};
const HK = [AHK_STABILIZERS.front, AHK_STABILIZERS.rear].map((pair) => ({
  x: pair.x,
  y: pair.y,
  angle: degrees(pair.fx, pair.fy),
  lever: leverOf(pair.x, pair.y, pair.fx, pair.fy),
}));

/** Selected, 7 December 2026: two pairs. */
const DEFAULTS = [
  { x: 23.075, y: 2.275, angle: 73 },
  { x: 18.85, y: 3.575, angle: 73 },
];

let count = $state(COUNTS[1]);
let pairs = $state(DEFAULTS.map((pair) => ({ ...pair })));
let showMarks = $state(true);
let copied = $state(false);
let hull = $state<HTMLImageElement>();

let canvas = $state<HTMLCanvasElement>();
let flight = $state<HTMLCanvasElement>();
let dragging: number | null = null;

const active = $derived(pairs.slice(0, count === COUNTS[0] ? 1 : 2));
/** The game's outlet geometry: force direction per starboard outlet. */
const outlets = $derived(
  active.map((pair) => {
    const angle = (pair.angle * Math.PI) / 180;
    const fx = -Math.cos(angle);
    const fy = Math.sin(angle);
    return {
      x: pair.x,
      y: pair.y,
      fx,
      fy,
      lever: leverOf(pair.x, pair.y, fx, fy),
    };
  }),
);
const placement = $derived({
  units:
    "ship-local, +x forward, +y starboard; hull units; origin at the Fighter's origin; nose assumed at x 31.2",
  angle: "degrees from aft towards outboard: 0 pushes the bow aft, 90 sideways",
  pairs: active.map((pair, index) => ({
    x: pair.x,
    y: pair.y,
    behindBow: Number((NOSE - pair.x).toFixed(1)),
    angleDegrees: pair.angle,
    leverAboutOrigin: Number(outlets[index].lever.toFixed(2)),
  })),
  fighterToday: {
    x: FIGHTER.x,
    y: FIGHTER.y,
    angleDegrees: Number(FIGHTER.angle.toFixed(1)),
    leverAboutOrigin: Number(FIGHTER.lever.toFixed(2)),
  },
  hunterKillerMk1: HK.map((pair) => ({
    x: pair.x,
    y: pair.y,
    angleDegrees: Math.round(pair.angle),
    leverAboutOrigin: Number(pair.lever.toFixed(2)),
  })),
});
const readout = $derived(JSON.stringify(placement, null, 2));

/** Draw the ShipCAD hull in ship-local coordinates. */
function drawHull(ctx: CanvasRenderingContext2D, image: HTMLImageElement) {
  ctx.save();
  // Maps CAD (x, y) to ship (CAD_Y_OFFSET - y, x).
  ctx.transform(0, 1, -1, 0, CAD_Y_OFFSET, 0);
  ctx.drawImage(image, CAD.left, CAD.top, CAD.width, CAD.length);
  ctx.restore();
}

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
  ctx.lineTo(NOSE + 4, 0);
  ctx.stroke();
  // The bow edge, nose to shoulder.
  ctx.beginPath();
  ctx.moveTo(14.38125, -5.11875);
  ctx.lineTo(NOSE, 0);
  ctx.lineTo(14.38125, 5.11875);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  for (const outlet of outlets)
    for (const side of [-1, 1]) {
      // The arrow shows the push on the hull; exhaust leaves the other way.
      const x = outlet.x;
      const y = side * outlet.y;
      const fx = outlet.fx;
      const fy = side * outlet.fy;
      const length = 36 / PX;
      const head = 7 / PX;
      const tipX = x + fx * length;
      const tipY = y + fy * length;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(
        tipX - fx * head - fy * head * 0.5,
        tipY - fy * head + fx * head * 0.5,
      );
      ctx.lineTo(
        tipX - fx * head + fy * head * 0.5,
        tipY - fy * head - fx * head * 0.5,
      );
      ctx.closePath();
      ctx.fill();
    }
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
  const image = new Image();
  image.onload = () => {
    hull = image;
  };
  image.src = HULL_SRC;
});

$effect(() => {
  if (!canvas || !hull) return;
  const ctx = prepare(canvas, WIDTH, HEIGHT);
  if (!ctx) return;
  ctx.translate(WIDTH / 2, ORIGIN_ROW);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(PX, PX);
  drawHull(ctx, hull);
  for (const outlet of outlets) drawStabilizerSlits(ctx, outlet);
  if (showMarks) drawMarks(ctx);
});

/** The whole hull at flight scale, with the outlets as set. */
const FLIGHT_W = Math.ceil(2 * 26 * FLIGHT_PX);
const FLIGHT_H = Math.ceil((CAD.length + 8) * FLIGHT_PX);
$effect(() => {
  if (!flight || !hull) return;
  const ctx = prepare(flight, FLIGHT_W, FLIGHT_H);
  if (!ctx) return;
  ctx.translate(FLIGHT_W / 2, (NOSE + 4) * FLIGHT_PX);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(FLIGHT_PX, FLIGHT_PX);
  drawHull(ctx, hull);
  for (const outlet of outlets) drawStabilizerSlits(ctx, outlet);
});

const snap = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Math.round(value / STEP) * STEP));

/** Pointer position in ship-local units. */
function local(event: PointerEvent) {
  const box = (
    event.currentTarget as HTMLCanvasElement
  ).getBoundingClientRect();
  const px = ((event.clientX - box.left) / box.width) * WIDTH - WIDTH / 2;
  const py = ((event.clientY - box.top) / box.height) * HEIGHT - ORIGIN_ROW;
  return { x: -py / PX, y: px / PX };
}
function pointerDown(event: PointerEvent) {
  const p = local(event);
  const reach = active.map((pair) =>
    Math.hypot(p.x - pair.x, Math.abs(p.y) - pair.y),
  );
  const nearest = reach.indexOf(Math.min(...reach));
  if (reach[nearest] > 4) return;
  dragging = nearest;
  (event.currentTarget as HTMLCanvasElement).setPointerCapture(event.pointerId);
  pointerMove(event);
}
function pointerMove(event: PointerEvent) {
  if (dragging === null) return;
  const p = local(event);
  pairs[dragging].x = snap(p.x, 0, 46);
  pairs[dragging].y = snap(Math.abs(p.y), 0, 14);
}
function reset() {
  pairs = DEFAULTS.map((pair) => ({ ...pair }));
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
    aria-label="Advance Fighter Mk.2 first draft with lettering, bow up and enlarged, with its stabilizer outlets. Drag an outlet to move its mirrored pair."
    onpointerdown={pointerDown}
    onpointermove={pointerMove}
    onpointerup={() => (dragging = null)}
    onpointercancel={() => (dragging = null)}
  ></canvas>
  <div class="controls">
    <SegmentedControl
      label="Stabilizer pairs"
      options={COUNTS}
      stretch
      bind:value={count}
    />
    {#each active as pair, index (index)}
      <section>
        <h4>{index === 0 ? "Forward pair" : "Second pair"}</h4>
        <RingSlider
          label="Fore–aft"
          unit="u"
          digits={1}
          min={0}
          max={46}
          step={STEP}
          bind:value={pair.x}
        />
        <RingSlider
          label="Out from centreline"
          unit="u"
          digits={1}
          min={0}
          max={14}
          step={STEP}
          bind:value={pair.y}
        />
        <RingSlider
          label="Angle from aft, towards outboard"
          unit="°"
          min={0}
          max={150}
          step={1}
          bind:value={pair.angle}
        />
      </section>
    {/each}
    <section>
      <h4>View</h4>
      <label class="row" for="mk2-stab-marks">
        <span>Push marks and bow edge</span>
        <Switch id="mk2-stab-marks" bind:checked={showMarks} />
      </label>
    </section>
    <section>
      <h4>Flight scale, 1 pixel per unit</h4>
      <canvas
        class="flight"
        bind:this={flight}
        style:width="{FLIGHT_W}px"
        style:height="{FLIGHT_H}px"
        aria-label="The same hull at flight scale with the outlets as set."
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
  height: 600px;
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
