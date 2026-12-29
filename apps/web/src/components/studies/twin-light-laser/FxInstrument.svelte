<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { type FlightLayerCanvases, STEP } from "@void-drift/mode-a";
import {
  HISTORICAL_BACKGROUND,
  PRACTICE_BACKGROUND,
} from "../../../lib/game-field";
import GameField from "../../GameField.svelte";
import { laser } from "./laser";
import { stage } from "./scene";

const id = $props.id();
const duration = Math.round(3 / STEP);
const experiment = $derived(
  typeof document === "undefined" ? undefined : laser(),
);
let canvases = $state<FlightLayerCanvases>({});
let width = $state(0),
  height = $state(0);
let gap = $state(120),
  zoom = $state("8×"),
  anchor = $state("Centre");
let tick = $state(0),
  playing = $state(false);
let layers = $state({
  sky: true,
  world: true,
  fx: true,
  glow: true,
  lfx: true,
});
const names = {
  sky: "Practice sky",
  world: "World",
  fx: "FX",
  glow: "FX glow",
  lfx: "LFX",
};
const keys = Object.keys(names) as (keyof typeof names)[];
let solo = $state("Scene");
const draw = $derived(
  experiment &&
    stage(
      canvases,
      experiment,
      width,
      height,
      Number.parseInt(zoom, 10) / 2,
      gap,
      anchor,
    ),
);
$effect(() => draw?.(tick));
$effect(() => {
  if (!playing) return;
  let previous = performance.now();
  let remainder = 0;
  let frame = requestAnimationFrame(advance);
  function advance(now: number) {
    remainder += Math.max(0, now - previous) / (STEP * 1000);
    previous = now;
    const steps = Math.floor(remainder);
    remainder -= steps;
    tick = (tick + steps) % duration;
    frame = requestAnimationFrame(advance);
  }
  return () => cancelAnimationFrame(frame);
});
</script>

<Instrument
  mode="study"
  sheetTitle="FX instrument"
  sheetLabel="FX instrument settings"
>
  {#snippet activity()}
    <div
      data-fx-instrument
      class="field"
      class:hideSharp={solo === "Scene" && !layers.fx}
      bind:clientWidth={width}
      bind:clientHeight={height}
    >
      <GameField
        bind:canvases
        label="Laser fired from a pipe into a ceramic ball"
        width={height ? (1080 * width) / height : 1920}
        background={solo === "Scene" && layers.sky
          ? PRACTICE_BACKGROUND
          : HISTORICAL_BACKGROUND}
        visibility={{
          world: solo === "Scene" && layers.world,
          fx: solo === "FX" || (solo === "Scene" && (layers.fx || layers.glow)),
          lfx: solo === "LFX" || (solo === "Scene" && layers.lfx),
        }}
        showFxGlow={solo === "Scene" && layers.glow}
      />
    </div>
  {/snippet}
  {#snippet controls()}
    <div class="time">
      <button
        class="btn"
        type="button"
        onclick={() => {
          if (tick === duration) tick = 0;
          playing = !playing;
        }}
      >
        {playing ? "Pause" : "Play"}
      </button>
      <RingSlider
        compact
        label="Time"
        min={0}
        max={duration}
        step={1}
        valueText={`${(tick * STEP).toFixed(2)} s`}
        bind:value={
          () => tick,
          (value) => {
  playing = false;
  tick = value;
}
        }
      />
      <span>{(tick * STEP).toFixed(2)} s</span>
    </div>
  {/snippet}
  {#snippet sheet()}
    <SideSheetSection title="Pipe and ball">
      <RingSlider
        label="Distance"
        min={10}
        max={400}
        step={1}
        unit="u"
        bind:value={gap}
      />
    </SideSheetSection>
    <SideSheetSection title="Camera">
      <SegmentedControl
        stretch
        label="Zoom"
        options={["1×", "2×", "4×", "8×"]}
        bind:value={zoom}
      />
      <SegmentedControl
        stretch
        label="Focus"
        options={["Pipe", "Centre", "Ball"]}
        bind:value={anchor}
      />
    </SideSheetSection>
    <SideSheetSection title="Layers">
      <SegmentedControl
        stretch
        label="Inspect"
        options={["Scene", "FX", "LFX"]}
        bind:value={solo}
      />
      {#each keys as key}
        <div class="row">
          <label for={id + key}>{names[key]}</label>
          <Switch
            id={id + key}
            disabled={solo !== "Scene"}
            bind:checked={layers[key]}
          />
        </div>
      {/each}
    </SideSheetSection>
  {/snippet}
</Instrument>

<style>
:global(html:has(.field[data-fx-instrument])) {
  scroll-snap-type: y proximity;
  overflow-x: clip;
}
.field,
.field :global(.flight-layers) {
  width: 100%;
  height: 100%;
}
/* Keep black outside the isolated stack so solo LFX has no blend backdrop. */
.field {
  background: black;
}
.field.hideSharp :global([data-layer="fx"]) {
  opacity: 0;
}
.row,
.time {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  font-family: var(--font-family-ui);
}
.time {
  display: grid;
  grid-template-columns: 100px 1fr 8ch;
  width: min(60vw, 840px);
  padding: var(--spacing-sm) var(--spacing-md);
  background: var(--color-void);
  font-variant-numeric: tabular-nums;
}
</style>
