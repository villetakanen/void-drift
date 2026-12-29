<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import Playback from "@void-drift/design-system/Playback.svelte";
import ReadoutPane from "@void-drift/design-system/ReadoutPane.svelte";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import Zoom from "@void-drift/design-system/Zoom.svelte";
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
  magnification = $state("Fit");
let active = $state(false);
let tick = $state(Math.round(1.5 / STEP)),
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
const draw = $derived(
  active && experiment
    ? stage(
        canvases,
        experiment,
        width,
        height,
        magnification === "Fit"
          ? "Fit"
          : Number.parseInt(magnification, 10) / 2,
        gap,
      )
    : undefined,
);
$effect(() => draw?.(tick));
$effect(() => {
  if (!playing || !active) return;
  let previous = performance.now();
  let remainder = 0;
  let frame = requestAnimationFrame(advance);
  function advance(now: number) {
    remainder += Math.max(0, now - previous) / (STEP * 1000);
    previous = now;
    const steps = Math.floor(remainder);
    remainder -= steps;
    // The endpoint is seekable, but it coincides with zero in a running loop.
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
  bind:active
>
  {#snippet activity()}
    <div
      data-fx-instrument
      class="field"
      class:hideSharp={!layers.fx}
      bind:clientWidth={width}
      bind:clientHeight={height}
    >
      <GameField
        bind:canvases
        label="Laser fired from a pipe into a ceramic ball"
        width={height ? (1080 * width) / height : 1920}
        background={layers.sky ? PRACTICE_BACKGROUND : HISTORICAL_BACKGROUND}
        visibility={{
          world: layers.world,
          fx: layers.fx || layers.glow,
          lfx: layers.lfx,
        }}
        showFxGlow={layers.glow}
      />
    </div>
  {/snippet}
  {#snippet zoom()}
    <Zoom framing="Fit" bind:value={magnification} />
  {/snippet}
  {#snippet readout()}
    <ReadoutPane
      groups={[
        {
          label: "Pipe and ball",
          readings: [{ label: "Distance", value: gap, unit: "u" }],
        },
      ]}
    />
  {/snippet}
  {#snippet controls()}
    <Playback
      {tick}
      {duration}
      tickRate={1 / STEP}
      {playing}
      onseek={(value) => (tick = value)}
      onplayingchange={(value) => {
        if (value && tick === duration) tick = 0;
        playing = value;
      }}
    />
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
    <SideSheetSection title="Layers">
      {#each keys as key}
        <div class="row">
          <label for={id + key}>{names[key]}</label>
          <Switch id={id + key} bind:checked={layers[key]} />
        </div>
      {/each}
    </SideSheetSection>
  {/snippet}
</Instrument>

<style>
.field,
.field :global(.flight-layers) {
  width: 100%;
  height: 100%;
}
/* Keep black outside the isolated stack. */
.field {
  background: black;
}
.field.hideSharp :global([data-layer="fx"]) {
  opacity: 0;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  font-family: var(--font-family-ui);
}
</style>
