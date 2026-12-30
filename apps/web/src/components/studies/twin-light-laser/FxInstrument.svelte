<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import { ION_CANNON, STEP } from "@void-drift/mode-a";
import FxStage from "./FxStage.svelte";
import { impact, recipes } from "./impact";
import { ionCannon, shots } from "./ion";
import { laser } from "./laser";

let tick = $state(Math.round(1.5 / STEP)),
  playing = $state(false);
let weapon = $state("Ion cannon");
let recipe = $state("Spray");
let variants = $state(structuredClone(recipes));
let sequence = $state("Volley");
let travel = $state(3);
let tilt = $state(0);
let drift = $state(35);
let rate = $state("1×");
function inspect(offset: number) {
  playing = false;
  tick = shots[1] + offset;
}
const studying = $derived(weapon === "Ion cannon" && recipe !== "Current");
const age = $derived(
  tick -
    (sequence === "Single"
      ? shots[1]
      : (shots.findLast((start) => start <= tick) ?? shots[0])),
);
const experiment = $derived(
  typeof document === "undefined"
    ? undefined
    : weapon === "Ion cannon"
      ? studying
        ? impact({ ...variants[recipe] }, sequence, travel, tilt, drift)
        : ionCannon()
      : laser(),
);
let gap = $state(120);
const extra = $derived.by(() => {
  const settings: string[] = [];
  if (studying) {
    const v = variants[recipe];
    settings.push(
      gap > ION_CANNON.range
        ? "out-of-range"
        : `hit=${age >= 0 ? "+" : ""}${age}t`,
      `range=${ION_CANNON.range}u`,
      sequence,
      `flight=${travel}t`,
      `plate=${tilt}°`,
    );
    if (sequence === "Single") settings.push(`drift=${drift}u/s`);
    settings.push(
      `fan=${v.split}°`,
      `w=${v.width}°`,
      `reach=${v.reach}u`,
      `grit=${v.grit}%`,
      `drops=${v.beads}`,
      `dust=${v.dust}%`,
      `veil=${v.veil}%`,
      `gas=${v.gas}%`,
      `delay=${v.delay}t`,
      `arc=${v.arc}%`,
      `heat=${v.heat}t`,
      `emit=${v.wake}%`,
    );
  }
  return settings.join(" ");
});
</script>

<FxStage
  title="FX instrument"
  name={weapon === "Laser" ? "Laser/Mantle" : `Ion/${recipe}`}
  {experiment}
  {extra}
  {rate}
  bind:tick
  bind:playing
  bind:gap
>
  {#snippet sheet()}
    {#if weapon === "Ion cannon"}
      <SideSheetSection title="Armour response">
        <SegmentedControl
          label="Armour response"
          options={[...Object.keys(recipes), "Current"]}
          bind:value={recipe}
          stretch
          wrap
        />
        {#if studying}
          <ToolButton
            label={`Reset ${recipe}`}
            onActivate={() => (variants[recipe] = { ...recipes[recipe] })}
          />
          <div class="row">
            <ToolButton label="Contact" onActivate={() => inspect(0)} />
            <ToolButton
              label="Flare"
              onActivate={() => inspect(variants[recipe].delay)}
            />
            <ToolButton label="Debris" onActivate={() => inspect(14)} />
          </div>
        {/if}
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
    {#if studying}
      <SideSheetSection title="Pulse">
        <SegmentedControl
          label="Shots"
          options={["Single", "Volley"]}
          bind:value={sequence}
          stretch
        />
        <RingSlider
          label="Travel"
          min={1}
          max={3}
          step={1}
          unit="ticks"
          bind:value={travel}
        />
        <RingSlider
          label="Plate angle"
          min={-45}
          max={45}
          step={5}
          unit="°"
          bind:value={tilt}
        />
        {#if sequence === "Single"}
          <RingSlider
            label="Drift after hit"
            min={-70}
            max={70}
            step={5}
            unit="u/s"
            bind:value={drift}
          />
        {/if}
      </SideSheetSection>
      <SideSheetSection title="Spray">
        <RingSlider
          label="Fan angle from normal"
          min={0}
          max={75}
          step={1}
          unit="°"
          bind:value={variants[recipe].split}
        />
        <RingSlider
          label="Fan width"
          min={5}
          max={70}
          step={1}
          unit="°"
          bind:value={variants[recipe].width}
        />
        <RingSlider
          label="Reach"
          min={10}
          max={65}
          step={1}
          unit="u"
          bind:value={variants[recipe].reach}
        />
        <RingSlider
          label="Grit"
          min={0}
          max={100}
          step={1}
          unit="%"
          bind:value={variants[recipe].grit}
        />
        <RingSlider
          label="Droplets"
          min={0}
          max={20}
          step={1}
          bind:value={variants[recipe].beads}
        />
      </SideSheetSection>
      <SideSheetSection title="Light">
        <RingSlider
          label="Blue dust"
          min={0}
          max={100}
          step={1}
          unit="%"
          bind:value={variants[recipe].dust}
        />
        <RingSlider
          label="Violet curtain"
          min={0}
          max={100}
          step={1}
          unit="%"
          bind:value={variants[recipe].veil}
        />
        <RingSlider
          label="Yellow gas"
          min={0}
          max={100}
          step={1}
          unit="%"
          bind:value={variants[recipe].gas}
        />
        <RingSlider
          label="Flare delay"
          min={0}
          max={10}
          step={1}
          unit="ticks"
          bind:value={variants[recipe].delay}
        />
        <RingSlider
          label="Arc between flares"
          min={0}
          max={100}
          step={1}
          unit="%"
          bind:value={variants[recipe].arc}
        />
        <RingSlider
          label="Hull heat"
          min={0}
          max={48}
          step={1}
          unit="ticks"
          bind:value={variants[recipe].heat}
        />
        <RingSlider
          label="FX emission"
          min={0}
          max={100}
          step={1}
          unit="%"
          bind:value={variants[recipe].wake}
        />
      </SideSheetSection>
    {/if}
  {/snippet}
  {#snippet weaponControl()}
    <SideSheetSection title="Weapon">
      <SegmentedControl
        label="Weapon"
        options={["Ion cannon", "Laser"]}
        bind:value={weapon}
        stretch
      />
    </SideSheetSection>
  {/snippet}
</FxStage>

<style>
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  font-family: var(--font-family-ui);
}
</style>
