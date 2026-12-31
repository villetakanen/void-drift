<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import Playback from "@void-drift/design-system/Playback.svelte";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import Zoom from "@void-drift/design-system/Zoom.svelte";
import { type FlightLayerCanvases, STEP } from "@void-drift/mode-a";
import { type Snippet, untrack } from "svelte";
import {
  HISTORICAL_BACKGROUND,
  PRACTICE_BACKGROUND,
} from "../../../lib/game-field";
import GameField from "../../GameField.svelte";
import {
  type Experiment,
  practiceMaterials,
  stage,
  type Target,
} from "./scene";

let {
  experiment,
  title,
  name,
  extra,
  target,
  transport,
  sheet: experimentControls,
  weaponControl,
  tick = $bindable(Math.round(1.5 / STEP)),
  playing = $bindable(false),
  gap = $bindable(120),
  rate,
}: {
  experiment?: Experiment;
  title: string;
  name: string;
  extra?: string;
  target?: Target;
  transport?: Snippet;
  sheet: Snippet;
  weaponControl?: Snippet;
  tick?: number;
  playing?: boolean;
  gap?: number;
  rate: string;
} = $props();

const id = $props.id();
const duration = Math.round(3 / STEP);
let canvases = $state<FlightLayerCanvases>({});
let width = $state(0),
  height = $state(0);
let magnification = $state<string>(untrack(() => (target ? "8×" : "Fit")));
let active = $state(false);
let materials = $state.raw<Awaited<ReturnType<typeof practiceMaterials>>>();
$effect(() => {
  if (!active) return;
  let disposed = false;
  const pending = practiceMaterials();
  void pending.then((loaded) => {
    if (!disposed) materials = loaded;
  });
  return () => {
    disposed = true;
    materials = undefined;
    void pending.then((loaded) => {
      for (const material of Object.values(loaded)) material?.painter.dispose();
    });
  };
});
let layers = $state({
  sky: true,
  world: true,
  fx: true,
  lfx: true,
});
const names = {
  sky: "Practice sky",
  world: "World",
  fx: "FX",
  lfx: "LFX",
};
const keys = Object.keys(names) as (keyof typeof names)[];
const settingsText = $derived.by(() => {
  const visible = keys.filter((key) => layers[key]).join("+") || "none";
  const settings = [
    name,
    `t=${tick}`,
    `z=${magnification}`,
    `rate=${rate}`,
    playing ? "playing" : "paused",
    `d=${gap}u`,
    `layers=${visible}`,
  ];
  if (extra) settings.push(extra);
  return settings.join(" ");
});
const scene = $derived(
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
        materials,
        target,
      )
    : undefined,
);
$effect(() => scene?.draw(tick, playing, experiment?.sampleFx ? duration : 0));
$effect(() => {
  if (!playing || !active) return;
  let previous = performance.now();
  let remainder = 0;
  let frame = requestAnimationFrame(advance);
  function advance(now: number) {
    remainder +=
      (Number.parseFloat(rate) * Math.max(0, now - previous)) / (STEP * 1000);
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
  settings={settingsText}
  sheetTitle={title}
  sheetLabel={`${title} settings`}
  bind:active
>
  {#snippet activity()}
    <div
      data-fx-instrument
      class="field"
      bind:clientWidth={width}
      bind:clientHeight={height}
    >
      <GameField
        bind:canvases
        label={`${experiment?.name} fires at ${target === "derelict" ? "a derelict" : target === "fighter-mk2" ? "an equipped Fighter Mk.2" : "a Wasp"}`}
        width={height ? (1080 * width) / height : 1920}
        cameraX={scene?.centre.x}
        cameraY={scene?.centre.y}
        background={layers.sky ? PRACTICE_BACKGROUND : HISTORICAL_BACKGROUND}
        visibility={{
          world: layers.world,
          fx: layers.fx,
          lfx: layers.lfx,
        }}
      />
    </div>
  {/snippet}
  {#snippet zoom()}
    <Zoom framing="Fit" bind:value={magnification} />
  {/snippet}
  {#snippet controls()}
    <div class="transport">
      {@render transport?.()}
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
    </div>
  {/snippet}
  {#snippet sheet()}
    {@render experimentControls()}
    <details>
      <summary>
        {weaponControl ? "Weapon, distance and layers" : "Distance and layers"}
      </summary>
      {@render weaponControl?.()}
      <SideSheetSection
        title={target ? "Muzzle to surface" : "Barrel and Wasp"}
      >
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
    </details>
  {/snippet}
</Instrument>

<style>
.transport {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
}
.field,
.field :global(.flight-layers) {
  width: 100%;
  height: 100%;
}
/* Keep black outside the isolated stack. */
.field {
  background: black;
}
summary {
  cursor: pointer;
  padding: var(--spacing-md);
  font-family: var(--font-family-ui);
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  font-family: var(--font-family-ui);
}
</style>
