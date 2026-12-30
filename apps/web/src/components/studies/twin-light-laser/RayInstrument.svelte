<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SelectField from "@void-drift/design-system/SelectField.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import { ION_CANNON } from "@void-drift/mode-a";
import { profiles } from "./contact";
import FxStage from "./FxStage.svelte";
import { arrivalTick, flashTicks, ray } from "./ray";

let gap = $state(120);
let layers = $state("Both");
let gasDelay = $state(0);
let opening = $state(38);
let profile = $state("Open channel");
let radius = $state(30);
let strength = $state(100);
let ticks = $state(4);
let tick = $state(arrivalTick(true, 3));
let exposure = $state("Sweep");
let fxTicks = $state(3);
let liveTicks = $state(3);
const sweep = $derived(exposure === "Sweep");
let playing = $state(false);
let rate = $state("0.1×");
const adjustable = $derived(profile !== "Off" && profile !== "Blue flash");
const label = $derived(
  adjustable
    ? `${profile} ${opening}°/${radius}u/${strength}%/${ticks}t`
    : profile,
);
const inRange = $derived(gap <= ION_CANNON.range);
const settings = $derived(
  [
    label,
    adjustable && gasDelay ? `gas=+${gasDelay}t` : "",
    profile !== "Off" && layers !== "Both" ? `contact=${layers}` : "",
    `${exposure}:${sweep ? fxTicks : flashTicks}t/${sweep ? liveTicks : flashTicks}t`,
    `t=${tick}`,
    inRange ? "" : "out-of-range",
  ]
    .filter(Boolean)
    .join(" "),
);
const experiment = $derived(
  typeof document === "undefined"
    ? undefined
    : ray(fxTicks, liveTicks, sweep, {
        layers,
        gasDelay,
        opening,
        profile,
        radius,
        strength,
        ticks,
      }),
);
</script>

<FxStage
  title="First contact"
  compact
  name={settings}
  bind:gap
  bind:tick
  {experiment}
  bind:playing
  {rate}
>
  {#snippet sheet()}
    <SideSheetSection title="Contact">
      <SelectField
        label="Contact profile"
        options={profiles.map((value) => ({ value, label: value }))}
        bind:value={profile}
      />
      <button
        type="button"
        class="btn btn-normal"
        disabled={!inRange}
        onclick={() => {
          playing = false;
          tick = arrivalTick(sweep, fxTicks);
        }}
      >
        Show contact
      </button>
      {#if adjustable}
        <RingSlider
          label="Gas delay"
          min={0}
          max={5}
          step={1}
          unit="ticks"
          bind:value={gasDelay}
        />
      {/if}
    </SideSheetSection>
    {#if profile !== "Off"}
      <SideSheetSection title="Contact light">
        <SegmentedControl
          label="Contact light"
          options={["Both", "LFX", "FX"]}
          bind:value={layers}
          stretch
        />
      </SideSheetSection>
    {/if}
    {#if adjustable}
      <SideSheetSection title="Fan and flash" collapsible>
        <RingSlider
          label="Half angle"
          min={0}
          max={80}
          step={1}
          unit="°"
          bind:value={opening}
        />
        <RingSlider
          label="Reach"
          min={1}
          max={42}
          step={1}
          unit="u"
          bind:value={radius}
        />
        <RingSlider
          label="Intensity"
          min={5}
          max={100}
          step={5}
          unit="%"
          bind:value={strength}
        />
        <RingSlider
          label="Contact flash"
          min={1}
          max={5}
          step={1}
          unit="ticks"
          bind:value={ticks}
        />
      </SideSheetSection>
    {/if}
    <SideSheetSection title="Playback speed">
      <SegmentedControl
        label="Playback speed"
        options={["0.1×", "0.5×", "1×"]}
        bind:value={rate}
        stretch
      />
    </SideSheetSection>
    <details>
      <summary>Ray exposure · {exposure}</summary>
      <SideSheetSection title="Ray exposure">
        <SegmentedControl
          label="Ray exposure"
          options={["Current", "Sweep"]}
          bind:value={exposure}
          stretch
        />
        {#if sweep}
          <RingSlider
            label="FX sweep"
            min={1}
            max={5}
            step={1}
            unit="ticks"
            bind:value={fxTicks}
          />
          <RingSlider
            label="LFX flash"
            min={1}
            max={5}
            step={1}
            unit="ticks"
            bind:value={liveTicks}
          />
        {/if}
      </SideSheetSection>
    </details>
  {/snippet}
</FxStage>

<style>
summary {
  cursor: pointer;
  padding: var(--spacing-md);
  font-family: var(--font-family-ui);
}
</style>
