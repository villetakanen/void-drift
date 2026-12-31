<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SelectField from "@void-drift/design-system/SelectField.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { ION_CANNON } from "@void-drift/mode-a";
import { initialContact } from "./contact";
import FxStage from "./FxStage.svelte";
import { arrivalTick, flashTicks, ray } from "./ray";
import type { Target } from "./scene";

let gap = $state(120);
const id = $props.id();
let target = $state<Target>("wasp");
let flash = $state(true);
let radius = $state(initialContact.radius);
let tick = $state(arrivalTick(true, 3));
let exposure = $state("Sweep");
let fxTicks = $state(3);
let liveTicks = $state(3);
const sweep = $derived(exposure === "Sweep");
let playing = $state(false);
let rate = $state("0.1×");
const inRange = $derived(gap <= ION_CANNON.range);
const settings = $derived(
  [
    "Ion/Armour",
    target === "fighter-mk2"
      ? "fighter-mk2 (2× light ion cannon, 2× aft ion, ion sides, stabilizers)"
      : target,
    `flash=${flash ? "on" : "off"} r=${radius}u duration=1t spray=off`,
    `ray=${exposure} sweep=${fxTicks}t LFX=${liveTicks}t`,
    sweep ? "" : `current=${flashTicks}t`,
    inRange ? "" : "out-of-range",
  ]
    .filter(Boolean)
    .join(" "),
);
const experiment = $derived(
  typeof document === "undefined"
    ? undefined
    : ray(fxTicks, liveTicks, sweep, {
        ...initialContact,
        flash,
        radius,
        spray: false,
      }),
);
</script>

<FxStage
  title="Light on the armour"
  {target}
  name={settings}
  bind:gap
  bind:tick
  {experiment}
  bind:playing
  {rate}
>
  {#snippet transport()}
    <div class="speed">
      <SegmentedControl
        stretch
        label="Playback speed"
        options={["0.1×", "0.5×", "1×"]}
        bind:value={rate}
      />
    </div>
    <button
      type="button"
      class="btn"
      disabled={!inRange}
      onclick={() => {
        playing = false;
        tick = arrivalTick(sweep, fxTicks);
      }}
    >
      Show contact
    </button>
  {/snippet}
  {#snippet sheet()}
    <SideSheetSection title="Surface">
      <SelectField
        label="Target"
        options={[
          { value: "derelict", label: "Derelict" },
          { value: "wasp", label: "Wasp" },
          { value: "fighter-mk2", label: "Fighter Mk.2 · equipped" },
        ]}
        bind:value={target}
      />
      <div class="row">
        <label for={`${id}-flash`}>Contact flash</label>
        <Switch id={`${id}-flash`} bind:checked={flash} />
      </div>
    </SideSheetSection>
    <SideSheetSection title="Flash · LFX" collapsible>
      <RingSlider
        label="Flash radius"
        min={1}
        max={12}
        step={1}
        unit="u"
        disabled={!flash}
        bind:value={radius}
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
.speed {
  flex: none;
  width: 13rem;
}
button {
  white-space: nowrap;
  flex: none;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  font-family: var(--font-family-ui);
}
summary {
  cursor: pointer;
  padding: var(--spacing-md);
  font-family: var(--font-family-ui);
}
</style>
