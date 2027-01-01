<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import Playback from "@void-drift/design-system/Playback.svelte";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SelectField from "@void-drift/design-system/SelectField.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import Zoom from "@void-drift/design-system/Zoom.svelte";
import { type FlightLayerCanvases, STEP } from "@void-drift/mode-a";
import { PRACTICE_BACKGROUND } from "../../../lib/game-field";
import GameField from "../../GameField.svelte";
import { duration, forms, paint, peak, stamp } from "./hard-light";
import { stage, type Target } from "./scene";

const limitId = $props.id();
let limit = $state(false);
let active = $state(false);
let sheetOpen = $state(true);
let target = $state<Target>("wasp");
let form = $state("Solarisation");
let x = $state(-8),
  y = $state(0),
  radius = $state(32),
  angle = $state(0),
  opacity = $state(100);
let tick = $state(peak),
  playing = $state(false),
  rate = $state("1×"),
  magnification = $state("8×");
let source = $state<HTMLCanvasElement>();
let subject = $state<FlightLayerCanvases>({}),
  result = $state<FlightLayerCanvases>({});
let width = $state(0),
  height = $state(0);
const scale = $derived(
  magnification === "Fit"
    ? Math.min(width, height) / 100
    : Number.parseInt(magnification, 10) / 2,
);
const image = $derived(stamp(form, limit));
const settings = $derived(
  `${form}${limit ? " ≤127" : ""} · ${target} · ${magnification} · t=${tick} · ${rate} · (${x}, ${y})u · r=${radius}u · ${angle}° · ${opacity}%`,
);

function expose(ctx: CanvasRenderingContext2D) {
  paint(ctx, image, form === "Compression", tick, x, y, radius, angle, opacity);
}

// Keep both production scenes at the same instant, including the wreck core.
// Only the final LFX pass on the right reads the exposure clock.
function fixture(
  layers: FlightLayerCanvases,
  light: (ctx: CanvasRenderingContext2D) => void,
) {
  if (!active || !width || !height) return;
  return stage(
    layers,
    { name: "Hard light", barrel() {}, emit() {}, light },
    width,
    height,
    scale,
    0,
    undefined,
    target,
    "pivot",
  );
}
const original = $derived(fixture(subject, () => {}));
const composite = $derived(fixture(result, expose));
$effect(() => original?.draw(0, false));
$effect(() => composite?.draw(0, false));
$effect(() => {
  if (!active || !source || !width || !height) return;
  const ctx = source.getContext("2d");
  if (!ctx) return;
  const ratio = source.height / height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, source.width, source.height);
  ctx.translate(source.width / 2, source.height / 2);
  ctx.scale(scale * ratio, scale * ratio);
  expose(ctx);
});
$effect(() => {
  if (!active || !playing) return;
  let previous = performance.now();
  let remainder = 0;
  let frame = requestAnimationFrame(advance);
  function advance(now: number) {
    remainder +=
      (Math.max(0, now - previous) * Number.parseFloat(rate)) / (STEP * 1000);
    previous = now;
    const steps = Math.floor(remainder);
    remainder -= steps;
    tick = Math.min(duration, tick + steps);
    if (tick === duration) playing = false;
    else frame = requestAnimationFrame(advance);
  }
  return () => cancelAnimationFrame(frame);
});
function start(value: boolean) {
  if (value && tick === duration) tick = 0;
  playing = value;
}
</script>

<Instrument
  mode="study"
  sheetTitle="Hard light"
  sheetLabel="Hard light settings"
  bind:active
  bind:sheetOpen
  {settings}
>
  {#snippet activity()}
    <div class="comparison" class:open={sheetOpen}>
      <div class="pane">
        <span>{form} · source</span>
        <canvas
          bind:this={source}
          width={height ? Math.round((1080 * width) / height) : 1}
          height="1080"
          aria-label="Stamp on neutral grey"
        ></canvas>
      </div>
      <div class="pane" bind:clientWidth={width} bind:clientHeight={height}>
        <span>Original</span>
        <GameField
          bind:canvases={subject}
          label="Original target"
          background={PRACTICE_BACKGROUND}
          cameraX={original?.centre.x}
          cameraY={original?.centre.y}
          width={height ? (1080 * width) / height : 1920}
        />
      </div>
      <div class="pane">
        <span>Hard light · LFX</span>
        <GameField
          bind:canvases={result}
          label="Target under hard light"
          background={PRACTICE_BACKGROUND}
          cameraX={composite?.centre.x}
          cameraY={composite?.centre.y}
          width={height ? (1080 * width) / height : 1920}
        />
      </div>
    </div>
  {/snippet}
  {#snippet zoom()}
    <Zoom framing="Fit" bind:value={magnification} />
  {/snippet}
  {#snippet controls()}
    <div class="transport">
      <button
        class="btn"
        type="button"
        onclick={() => {
          tick = 0;
          playing = true;
        }}
      >
        Hit
      </button>
      <button
        class="btn"
        type="button"
        onclick={() => {
          playing = false;
          tick = peak;
        }}
      >
        Peak
      </button>
      <div class="speed">
        <SegmentedControl
          label="Playback speed"
          options={["0.1×", "0.5×", "1×"]}
          bind:value={rate}
          stretch
        />
      </div>
      <Playback
        {tick}
        {duration}
        tickRate={1 / STEP}
        {playing}
        onseek={(value) => (tick = value)}
        onplayingchange={start}
      />
    </div>
  {/snippet}
  {#snippet sheet()}
    <SideSheetSection title="Exposure">
      <SelectField
        label="Stamp"
        options={forms.map((value) => ({ value, label: value }))}
        bind:value={form}
      />
      <SelectField
        label="Target"
        options={[
          { value: "wasp", label: "Wasp" },
          { value: "fighter-mk2", label: "Fighter Mk.2 · equipped" },
          { value: "derelict", label: "Derelict" },
        ]}
        bind:value={target}
      />
      <div class="limit">
        <label for={limitId}>Cap RGB at 127</label>
        <Switch id={limitId} bind:checked={limit} />
      </div>
      <RingSlider
        label="Opacity"
        min={0}
        max={100}
        step={1}
        unit="%"
        bind:value={opacity}
      />
      <RingSlider
        label="Radius"
        min={2}
        max={64}
        step={1}
        unit="u"
        bind:value={radius}
      />
      <RingSlider
        label="X"
        min={-48}
        max={48}
        step={1}
        unit="u"
        bind:value={x}
      />
      <RingSlider
        label="Y"
        min={-48}
        max={48}
        step={1}
        unit="u"
        bind:value={y}
      />
      <RingSlider
        label="Rotation"
        min={-180}
        max={180}
        step={1}
        unit="°"
        bind:value={angle}
      />
      <button
        type="button"
        class="btn"
        onclick={() => {
          limit = false;
          x = -8;
          y = 0;
          radius = 32;
          angle = 0;
          opacity = 100;
          playing = false;
          tick = peak;
        }}
      >
        Reset exposure
      </button>
    </SideSheetSection>
  {/snippet}
</Instrument>

<style>
.speed {
  flex: none;
  width: 13rem;
}
.limit {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.comparison {
  position: absolute;
  inset: 15% 36px 15% 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--spacing-xs);
}
.comparison.open {
  right: var(--side-sheet-width, 296px);
}
.pane {
  position: relative;
  min-height: 0;
  background: black;
}
.pane > span {
  position: absolute;
  bottom: 100%;
  left: 0;
  padding: var(--spacing-md);
  color: var(--color-text-muted);
}
.pane :global(.flight-layers),
canvas {
  width: 100%;
  height: 100%;
  display: block;
}
canvas {
  background: #808080;
}
.transport {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
}
</style>
