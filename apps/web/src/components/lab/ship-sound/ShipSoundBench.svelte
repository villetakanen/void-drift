<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import Tabs from "@void-drift/design-system/Tabs.svelte";
import { onMount } from "svelte";
import { type BurnId, TOTAL_TICKS } from "../../../lib/instrument/burns";
import {
  createShipAudio,
  HULL_CONTROLS,
  HULL_PRESETS,
  type Hull,
  type Solo,
} from "../../../lib/lab/ship-sound/audio";
import { ionFamilyStrength } from "../../../lib/lab/ship-sound/ion-family";
import {
  LAYERS,
  type LayerKey,
  MIX_PRESETS,
  type Mix,
} from "../../../lib/lab/ship-sound/mixer";
import BurnRow from "../instrument/BurnRow.svelte";
import BenchFlight from "./BenchFlight.svelte";
import { DEFAULT_FITTING, FITTINGS } from "./fittings";
import type { Device } from "./flight";

let _props: { "client:load"?: boolean } = $props();
const audio = createShipAudio();
let fitting = $state(DEFAULT_FITTING as string);
let burn = $state<BurnId>("course");
let playing = $state(false);
let loop = $state(false);
let held = $state(false);
let restart = $state(0);
let tick = $state(0);
let devices = $state<Device[]>([]);
let slot = $state<"A" | "B">("A");
let hulls = $state<{ A: Hull; B: Hull }>({
  A: { ...HULL_PRESETS[0].hull },
  B: { ...HULL_PRESETS[0].hull },
});
function presetMix(name: string): Mix {
  const preset = MIX_PRESETS.find((item) => item.name === name);
  if (!preset) throw new Error(`Missing mix preset: ${name}`);
  return structuredClone(preset.mix);
}
let mixes = $state<{ A: Mix; B: Mix }>({
  A: presetMix("Industrial ion"),
  B: presetMix("Original"),
});
let editor = $state("Machinery");
let layer = $state<LayerKey>("electrical");
let soloLayer = $state<LayerKey | null>(null);
let ionDevices = $derived(
  devices.filter((device) => ionFamilyStrength(device.part) > 0),
);
let selectedLayer = $derived.by(() => {
  const selected = LAYERS.find((item) => item.key === layer);
  if (!selected) throw new Error(`Unknown layer: ${layer}`);
  return selected;
});
let mixPreset = $derived(
  MIX_PRESETS.find((preset) =>
    LAYERS.every(
      ({ key, controls }) =>
        mixes[slot][key].level === preset.mix[key].level &&
        mixes[slot][key].muted === preset.mix[key].muted &&
        controls.every(
          ({ key: control }) =>
            mixes[slot][key].controls[control] ===
            preset.mix[key].controls[control],
        ),
    ),
  )?.name ?? "",
);
let hullPreset = $derived(
  HULL_PRESETS.find((preset) =>
    HULL_CONTROLS.every(({ key }) => hulls[slot][key] === preset.hull[key]),
  )?.name ?? "",
);
let solo = $state("all");
let meters = $state({ rumble: 0, ring: 0 });
let error = $state("");
let generation = 0;
let manualPending = false;
let manualRun = false;
let spaceActive = false;
let pointer: number | null = null;
let tailTimer: ReturnType<typeof setTimeout> | undefined;

$effect(() => {
  const selection: Solo = solo.startsWith("device:")
    ? { device: solo.slice(7) }
    : solo === "machinery"
      ? "machinery"
      : solo === "hull"
        ? "hull"
        : "all";
  // Keep a selected family outlet; otherwise audition the first available one.
  const selectedDevice = solo.startsWith("device:")
    ? ionDevices.find((device) => device.id === solo.slice(7))
    : undefined;
  const ionDevice = selectedDevice ?? ionDevices[0];
  audio.configure({
    hull: { ...hulls[slot] },
    mix: $state.snapshot(mixes[slot]),
    soloLayer,
    solo: soloLayer
      ? ionDevice
        ? { device: ionDevice.id }
        : "machinery"
      : selection,
  });
});
function stop() {
  clearTimeout(tailTimer);
  generation++;
  manualPending = false;
  manualRun = false;
  spaceActive = false;
  pointer = null;
  held = false;
  playing = false;
  audio.reset();
  restart++;
  tick = 0;
  meters = { rumble: 0, ring: 0 };
}
async function play() {
  clearTimeout(tailTimer);
  if (playing) {
    generation++;
    playing = false;
    audio.pause();
    return;
  }
  if (manualRun || held || manualPending || tick >= TOTAL_TICKS) stop();
  const token = ++generation;
  error = "";
  try {
    await audio.unlock();
    if (token === generation) playing = true;
  } catch {
    if (token === generation)
      error = "Audio could not start. Check your device and try again.";
  }
}
async function manual() {
  clearTimeout(tailTimer);
  if (!manualRun) {
    // Manual audition has its own fresh run, never the paused fixed burn.
    generation++;
    playing = false;
    audio.reset();
    restart++;
    tick = 0;
    meters = { rumble: 0, ring: 0 };
    manualRun = true;
  }
  const token = ++generation;
  manualPending = true;
  error = "";
  try {
    await audio.unlock();
    if (token === generation && manualPending) {
      manualPending = false;
      held = true;
    }
  } catch {
    if (token === generation) {
      manualPending = false;
      error = "Audio could not start. Check your device and try again.";
    }
  }
}
function release() {
  if (manualPending) {
    generation++;
    manualPending = false;
  }
  held = false;
  // BenchFlight advances the released manual run for eight seconds only.
  // Its last hull value can still be audible at long decay settings.
  clearTimeout(tailTimer);
  tailTimer = setTimeout(() => {
    audio.reset();
    meters = { rumble: 0, ring: 0 };
  }, 8100);
}
function releasePointer(event: PointerEvent) {
  if (pointer !== event.pointerId) return;
  pointer = null;
  release();
}
function keydown(event: KeyboardEvent) {
  if (
    event.code !== "Space" ||
    event.target instanceof HTMLButtonElement ||
    event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLSelectElement ||
    event.target instanceof HTMLTextAreaElement ||
    (event.target instanceof HTMLElement && event.target.isContentEditable)
  )
    return;
  event.preventDefault();
  if (event.repeat || spaceActive) return;
  spaceActive = true;
  void manual();
}
function keyup(event: KeyboardEvent) {
  if (event.code === "Space" && spaceActive) {
    event.preventDefault();
    spaceActive = false;
    release();
  }
}
onMount(() => {
  const hide = () => {
    if (document.hidden) stop();
  };
  window.addEventListener("blur", stop);
  window.addEventListener("pagehide", stop);
  document.addEventListener("visibilitychange", hide);
  return () => {
    stop();
    audio.dispose();
    window.removeEventListener("blur", stop);
    window.removeEventListener("pagehide", stop);
    document.removeEventListener("visibilitychange", hide);
  };
});
</script>

<svelte:window onkeydown={keydown} onkeyup={keyup} />
<div class="bench">
  <div class="intro">
    <div>
      <h1>Ship Sound Bench</h1>
      <p>Experimental machinery and hull audio · replenished Practice power.</p>
    </div>
    <label
      >Fitting
      <select
        value={fitting}
        onchange={(event) => {
          stop();
          fitting = event.currentTarget.value;
          devices = [];
          solo = "all";
          soloLayer = null;
        }}
      >
        {#each FITTINGS as item}
          <option value={item.id}>{item.label}</option>
        {/each}
      </select>
    </label>
  </div>
  <div class="workspace">
    <section class="flight" aria-label="Flight audition">
      <div class="stage">
        <BenchFlight
          {fitting}
          {burn}
          {playing}
          {loop}
          {restart}
          {held}
          onTick={(next, at) => {
            audio.tick(next);
            if (at % 6 === 0) {
              devices = next;
              meters = audio.meters;
              if (playing) tick = Math.min(at + 1, TOTAL_TICKS);
            }
          }}
          onLoop={() => {
            audio.reset();
            tick = 0;
            meters = { rumble: 0, ring: 0 };
          }}
          onDone={() => {
            playing = false;
            tick = TOTAL_TICKS;
            audio.reset();
            meters = { rumble: 0, ring: 0 };
          }}
        />
      </div>
      <BurnRow
        bind:burn={
          () => burn,
          (value) => {
  stop();
  burn = value;
}
        }
        {tick}
      />
      <div class="transport">
        <button class="btn btn-filled play-button" type="button" onclick={play}>
          {playing ? "Pause" : "Play"}
        </button>
        <button
          class="btn btn-normal"
          type="button"
          onclick={() => {
            stop();
            void play();
          }}
        >
          Restart
        </button>
        <button
          class="btn btn-normal"
          type="button"
          aria-pressed={loop}
          class:btn-filled={loop}
          onclick={() => (loop = !loop)}
        >
          Loop {loop ? "on" : "off"}
        </button>
        <button class="btn btn-normal" type="button" onclick={stop}>
          Stop
        </button>
        <button
          class="btn btn-normal"
          type="button"
          onpointerdown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            void manual();
            pointer = event.pointerId;
          }}
          onpointerup={releasePointer}
          onpointercancel={releasePointer}
          onlostpointercapture={releasePointer}
        >
          Hold thrust · Space
        </button>
      </div>
      {#if editor === "Machinery"}
        <div class="detail-heading">
          Editing {selectedLayer.label} · shape · {slot}
        </div>
        <div class="sliders details" class:electrical={layer === "electrical"}>
          {#each selectedLayer.controls as control (control.key)}
            <RingSlider
              label={control.label}
              unit={control.unit}
              min={control.min}
              max={control.max}
              step={control.step}
              digits={control.step < 1 ? 2 : 0}
              bind:value={
                () => mixes[slot][layer].controls[control.key],
                (value) => (mixes[slot][layer].controls[control.key] = value)
              }
            />
          {/each}
        </div>
      {/if}
      {#if error}
        <p role="alert">{error}</p>
      {/if}
    </section>
    <section class="editor" aria-label="Sound editor">
      <div class="compare">
        <fieldset class="slots">
          <legend>Live comparison · editing {slot}</legend>
          {#each ["A", "B"] as option}
            <button
              type="button"
              class="btn"
              class:btn-filled={slot === option}
              class:btn-normal={slot !== option}
              aria-pressed={slot === option}
              onclick={() => (slot = option as "A" | "B")}
            >
              {option}
            </button>
          {/each}
          <button
            type="button"
            class="btn btn-normal"
            onclick={() => {
              hulls.B = { ...hulls.A };
              mixes.B = structuredClone($state.snapshot(mixes.A));
            }}
          >
            Copy A → B
          </button>
        </fieldset>
        <label
          >Listen to
          <select bind:value={solo} onchange={() => (soloLayer = null)}>
            <option value="all">Whole ship</option>
            <option value="machinery">Machinery</option>
            <option value="hull">Hull</option>
            {#each devices as device (device.id)}
              <option value={`device:${device.id}`}>
                {device.part}
                · {device.id}
              </option>
            {/each}
          </select>
        </label>
      </div>
      <Tabs
        tabs={[
          { id: "Machinery", label: "Machinery" },
          { id: "Hull", label: "Hull" },
        ]}
        label="Sound editor"
        bind:value={
          () => editor,
          (value) => {
  editor = value;
  soloLayer = null;
}
        }
      >
        {#snippet panel()}
          <div class="panel-content">
            {#if editor === "Machinery"}
              <div class="editor-heading">
                <label
                  >Ion family mix preset
                  <select
                    value={mixPreset}
                    onchange={(event) => {
                      if (event.currentTarget.value)
                        mixes[slot] = presetMix(event.currentTarget.value);
                    }}
                  >
                    <option value="" disabled>Custom</option>
                    {#each MIX_PRESETS as preset}
                      <option value={preset.name}>{preset.name}</option>
                    {/each}
                  </select>
                </label>
                <p>
                  Shared across Ion sizes and fittings. For corrections, play B3
                  and select stabilizer:0.
                </p>
              </div>
              <div class="layers">
                {#each LAYERS as item (item.key)}
                  <div class="layer-row">
                    <button
                      type="button"
                      class="btn layer-select"
                      class:btn-filled={layer === item.key}
                      class:btn-normal={layer !== item.key}
                      aria-pressed={layer === item.key}
                      onclick={() => {
                        layer = item.key;
                        soloLayer = null;
                      }}
                    >
                      {item.label}
                    </button>
                    <RingSlider
                      label={`${item.label} level`}
                      unit="%"
                      min={0}
                      max={100}
                      step={1}
                      compact
                      bind:value={
                        () => mixes[slot][item.key].level,
                        (value) => (mixes[slot][item.key].level = value)
                      }
                    />
                    <span class="level-value"
                      >{mixes[slot][item.key].level}%</span
                    >
                    <button
                      type="button"
                      class="btn"
                      class:btn-filled={mixes[slot][item.key].muted}
                      class:btn-normal={!mixes[slot][item.key].muted}
                      aria-label={`Mute ${item.label}`}
                      aria-pressed={mixes[slot][item.key].muted}
                      onclick={() =>
                        (mixes[slot][item.key].muted =
                          !mixes[slot][item.key].muted)}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      class="btn"
                      class:btn-filled={soloLayer === item.key}
                      class:btn-normal={soloLayer !== item.key}
                      aria-label={`Solo ${item.label}`}
                      aria-pressed={soloLayer === item.key}
                      disabled={!ionDevices.length}
                      onclick={() => {
                        layer = item.key;
                        soloLayer = soloLayer === item.key ? null : item.key;
                      }}
                    >
                      S
                    </button>
                  </div>
                {/each}
              </div>
              <p>
                {soloLayer
                  ? `Solo: ${selectedLayer.label} · overrides mute and level; click S again to return to Listen to.`
                  : "M mutes · S solos the selected or first outlet. Play to populate outlets. Solo Electrical for snaps; Exhaust is continuous."}
              </p>
            {:else}
              <label
                >Hull preset
                <select
                  value={hullPreset}
                  onchange={(event) => {
                    const preset = HULL_PRESETS.find(
                      (item) => item.name === event.currentTarget.value,
                    );
                    if (preset) hulls[slot] = { ...preset.hull };
                  }}
                >
                  <option value="" disabled>Custom</option>
                  {#each HULL_PRESETS as preset}
                    <option value={preset.name}>{preset.name}</option>
                  {/each}
                </select>
              </label>
              <div class="sliders">
                {#each HULL_CONTROLS as control (control.key)}
                  <RingSlider
                    label={control.label}
                    unit={control.unit}
                    min={control.min}
                    max={control.max}
                    step={control.step}
                    digits={control.step < 1 ? 2 : 0}
                    bind:value={
                      () => hulls[slot][control.key],
                      (value) => (hulls[slot][control.key] = value)
                    }
                  />
                {/each}
              </div>
            {/if}
          </div>
        {/snippet}
      </Tabs>
      <div class="meters">
        <div>
          <span id="vibration-label">Vibration</span
          ><meter
            aria-labelledby="vibration-label"
            min="0"
            max="1"
            value={meters.rumble}
          ></meter>
        </div>
        <div>
          <span id="ring-label">Ring</span
          ><meter
            aria-labelledby="ring-label"
            min="0"
            max="1"
            value={meters.ring}
          ></meter>
        </div>
      </div>
      <p>
        A/B switches mix and hull live. Copy to pin a sound, then edit the other
        side.
      </p>
    </section>
  </div>
</div>

<style>
.bench {
  padding: var(--spacing-md);
  display: grid;
  gap: var(--spacing-sm);
}
.intro {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: var(--spacing-md);
}
h1 {
  margin: 0;
  font-size: var(--font-size-heading);
}
p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
label {
  display: grid;
  gap: var(--spacing-xs);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
select {
  color: var(--color-text);
  background: var(--color-elev-1);
  border: 1px solid var(--color-border-subtle);
  padding: var(--spacing-xs) var(--spacing-sm);
  font: inherit;
  min-width: 180px;
}
.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(340px, 0.9fr);
  gap: var(--spacing-md);
}
.flight,
.editor {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}
.stage {
  height: clamp(210px, 30vh, 300px);
}
.transport,
.compare,
.slots,
.meters {
  display: flex;
  align-items: end;
  gap: var(--spacing-xs);
  flex-wrap: wrap;
}
.compare {
  justify-content: space-between;
}
.slots {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
.slots .btn {
  min-width: 44px;
  padding-inline: var(--spacing-sm);
}
.compare select {
  min-width: 140px;
}
.slots legend {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.sliders {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--spacing-sm) var(--spacing-md);
}
.details.electrical {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.meters {
  gap: var(--spacing-md);
}
.panel-content {
  display: grid;
  gap: var(--spacing-sm);
  padding-top: var(--spacing-sm);
}
.editor-heading {
  display: flex;
  align-items: end;
  gap: var(--spacing-md);
}
.editor-heading p {
  max-width: 20rem;
}
.layers {
  display: grid;
  gap: var(--spacing-xs);
}
.layer-row {
  display: grid;
  grid-template-columns: 7rem minmax(100px, 1fr) 3rem auto auto;
  align-items: center;
  gap: var(--spacing-xs);
}
.level-value {
  text-align: right;
  font-size: var(--font-size-caption);
}
.detail-heading {
  color: var(--color-text);
  font-size: var(--font-size-caption);
}
.play-button {
  min-width: 5.5rem;
}
.meters div {
  flex: 1;
  display: grid;
  gap: var(--spacing-xs);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
meter {
  width: 100%;
}
</style>
