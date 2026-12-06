<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { drawStabilizerSlits } from "@void-drift/mode-a";
import { BOW, drawFittedHull, SELECTED_SLOTS } from "./hull";

const WIDTH = 640;
const HEIGHT = 600;
/** The ship sits above centre: engines run out past the stern. */
const CY = 250;
const PX = 11;
const STEP = 0.5;
const COUNTS = ["One pair", "Two pairs"];

/** Starting guesses along the bow edge, at the Fighter's outlet angle. */
const DEFAULTS = [
  { x: 17, y: 4, angle: 73 },
  { x: 11, y: 6.5, angle: 73 },
];

let count = $state(COUNTS[0]);
let pairs = $state(DEFAULTS.map((pair) => ({ ...pair })));
let showParts = $state(true);
let showMarks = $state(true);
let copied = $state(false);

let canvas = $state<HTMLCanvasElement>();
let dragging: number | null = null;

const active = $derived(pairs.slice(0, count === COUNTS[0] ? 1 : 2));
/** The game's outlet geometry: force direction per starboard outlet. */
const outlets = $derived(
  active.map((pair) => {
    const angle = (pair.angle * Math.PI) / 180;
    const fx = -Math.cos(angle);
    const fy = Math.sin(angle);
    return { x: pair.x, y: pair.y, fx, fy, lever: pair.x * fy + pair.y * fx };
  }),
);
const placement = $derived({
  units:
    "ship-local, +x forward, +y starboard; hull units at Fighter hull width; origin at mid-length",
  bow: Number(BOW.toFixed(2)),
  angle: "degrees from aft towards outboard: 0 pushes the bow aft, 90 sideways",
  pairs: active.map((pair, index) => ({
    x: pair.x,
    y: pair.y,
    angleDegrees: pair.angle,
    leverAboutOrigin: Number(outlets[index].lever.toFixed(2)),
  })),
});
const readout = $derived(JSON.stringify(placement, null, 2));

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
  drawFittedHull(ctx, SELECTED_SLOTS, { parts: showParts });
  for (const outlet of outlets) drawStabilizerSlits(ctx, outlet);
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
  pairs[dragging].x = snap(p.x, -22, 22);
  pairs[dragging].y = snap(Math.abs(p.y), 0, 20);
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
    aria-label="Hunter-Killer draft, bow up, with its stabilizer outlets. Drag an outlet to move its mirrored pair."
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
          min={-22}
          max={22}
          step={STEP}
          bind:value={pair.x}
        />
        <RingSlider
          label="Out from centreline"
          unit="u"
          digits={1}
          min={0}
          max={20}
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
      <label class="row" for="hk-stab-parts">
        <span>Fitted parts</span>
        <Switch id="hk-stab-parts" bind:checked={showParts} />
      </label>
      <label class="row" for="hk-stab-marks">
        <span>Push marks</span>
        <Switch id="hk-stab-marks" bind:checked={showMarks} />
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
