<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import { onMount } from "svelte";
import { SOURCES } from "../../../lib/lab/propulsion-sound/model";
import {
  CONTROLS,
  type Patch,
  PRESETS,
} from "../../../lib/lab/sound-studio/recipe";
import { createSynth } from "../../../lib/lab/sound-studio/synth";
import StudioFlight from "./StudioFlight.svelte";
import StudioLibrary from "./StudioLibrary.svelte";

let _props: { "client:load"?: boolean } = $props();
type Slot = { name: string; patch: Patch };
type Pair = { A: Slot; B: Slot };
function baseline(id: string): Slot {
  const source = SOURCES.find((item) => item.id === id);
  const index =
    source?.family === "stabilizers"
      ? 0
      : source?.family === "plasma"
        ? 4
        : source?.family === "fission"
          ? 5
          : /heavy/i.test(source?.label ?? "")
            ? 2
            : /service/i.test(source?.label ?? "")
              ? 3
              : 1;
  return { name: PRESETS[index].name, patch: { ...PRESETS[index].patch } };
}
const initialSource =
  SOURCES.find((item) => /heavy/i.test(item.label))?.id ?? SOURCES[0].id;
let source = $state(initialSource);
let pairs = $state<Record<string, Pair>>(
  Object.fromEntries(
    SOURCES.map((item) => [
      item.id,
      { A: baseline(item.id), B: baseline(item.id) },
    ]),
  ),
);
let slot = $state<"A" | "B">("A");
let current = $derived(pairs[source][slot]);
// Comparison uses one listening level; patch levels remain independent in each slot.
let listeningLevel = $state(baseline(initialSource).patch.level);
let held = $state(false);
let sustain = $state(false);
let flight = $state(false);
let replay = $state(0);
let short = $state(false);
let cancel = $state(0);
let error = $state("");
let generation = 0;
let spaceActive = false;
let holdPending = false;
let thrustPointer: number | null = null;
const synth = createSynth();
$effect(() => {
  synth.setPatch({ ...current.patch, level: listeningLevel });
});
function stop() {
  generation++;
  holdPending = false;
  spaceActive = false;
  thrustPointer = null;
  held = false;
  sustain = false;
  flight = false;
  cancel++;
  synth.stop();
}
async function start(kind: "hold" | "short" | "long" | "sustain") {
  stop();
  const token = generation;
  holdPending = kind === "hold";
  error = "";
  try {
    await synth.unlock();
    if (token !== generation) return;
    holdPending = false;
    if (kind === "sustain") {
      sustain = true;
      synth.gate("burn");
    } else {
      flight = true;
      if (kind === "hold") held = true;
      else {
        short = kind === "short";
        replay++;
      }
    }
  } catch {
    if (token === generation) {
      holdPending = false;
      error = "Audio could not start. Check your device and try again.";
    }
  }
}
function release() {
  if (holdPending) {
    generation++;
    holdPending = false;
  }
  held = false;
}
function releasePointer(event: PointerEvent) {
  if (event.pointerId !== thrustPointer) return;
  thrustPointer = null;
  release();
}
function setValue(key: keyof Patch, value: number) {
  current.patch[key] = value;
  if (key === "level") listeningLevel = value;
}
function load(name: string, patch: Patch) {
  pairs[source][slot] = { name, patch: { ...patch } };
  listeningLevel = patch.level;
}
function changeSource(event: Event) {
  stop();
  source = (event.currentTarget as HTMLSelectElement).value;
  listeningLevel = pairs[source][slot].patch.level;
}
function reset() {
  const initial = baseline(source);
  load(initial.name, initial.patch);
}
function keydown(event: KeyboardEvent) {
  if (
    event.code !== "Space" ||
    event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLSelectElement ||
    event.target instanceof HTMLTextAreaElement ||
    (event.target instanceof HTMLButtonElement &&
      !event.target.hasAttribute("data-thrust") &&
      event.target.matches(":focus-visible")) ||
    (event.target instanceof HTMLElement && event.target.isContentEditable)
  )
    return;
  event.preventDefault();
  if (event.repeat || spaceActive) return;
  void start("hold");
  spaceActive = true;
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
    synth.dispose();
    window.removeEventListener("blur", stop);
    window.removeEventListener("pagehide", stop);
    document.removeEventListener("visibilitychange", hide);
  };
});
</script>

<svelte:window onkeydown={keydown} onkeyup={keyup} />
<div class="studio">
  <div class="intro">
    <div>
      <h1>Sound Studio</h1>
      <p>Shape a propulsion sound, then hear it in flight.</p>
    </div>
    <label
      >Propulsion source
      <select value={source} onchange={changeSource}>
        {#each SOURCES as item (item.id)}
          <option value={item.id}>{item.label}</option>
        {/each}
      </select></label
    >
  </div>
  <div class="workspace">
    <section class="flight" aria-label="Flight audition">
      <div class="stage">
        <StudioFlight
          {source}
          {held}
          {replay}
          {short}
          {cancel}
          onGate={(mode) => {
            if (flight) synth.gate(mode);
          }}
          onIgnite={() => {
            if (flight) synth.ignite();
          }}
          onDone={() => {
            flight = false;
            synth.gate("off");
          }}
        />
      </div>
      <div class="transport">
        <button
          type="button"
          class="btn btn-filled"
          data-thrust
          onpointerdown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            void start("hold");
            thrustPointer = event.pointerId;
          }}
          onpointerup={releasePointer}
          onpointercancel={releasePointer}
          onlostpointercapture={releasePointer}
        >
          Hold thrust · Space
        </button>
        <button
          type="button"
          class="btn btn-normal"
          onclick={() => start("short")}
        >
          Short replay
        </button>
        <button
          type="button"
          class="btn btn-normal"
          onclick={() => start("long")}
        >
          Long replay
        </button>
        <button type="button" class="btn btn-normal" onclick={stop}>
          Stop
        </button>
      </div>
      <p class="hint">
        Hold thrust to fly, or replay a fixed manoeuvre. Sound follows delivered
        thrust.
      </p>
    </section>
    <section class="editor" aria-label="Sound editor">
      <div class="compare">
        <fieldset class="slots" aria-label="Compare snapshots">
          <button
            type="button"
            class:btn-filled={slot === "A"}
            class:btn-normal={slot !== "A"}
            class="btn"
            aria-pressed={slot === "A"}
            onclick={() => {
              slot = "A";
            }}
          >
            A
          </button><button
            type="button"
            class:btn-filled={slot === "B"}
            class:btn-normal={slot !== "B"}
            class="btn"
            aria-pressed={slot === "B"}
            onclick={() => {
              slot = "B";
            }}
          >
            B
          </button><button
            type="button"
            class="btn btn-normal"
            onclick={() => {
              pairs[source].B = {
                name: pairs[source].A.name,
                patch: { ...pairs[source].A.patch },
              };
            }}
          >
            Copy A → B
          </button>
        </fieldset>
        <button type="button" class="btn btn-normal" onclick={reset}>
          Reset {slot}
        </button>
      </div>
      <label
        >Starting preset
        <select
          value={current.name}
          onchange={(event) => {
            const preset = PRESETS.find(
              (item) => item.name === event.currentTarget.value,
            );
            if (preset) load(preset.name, preset.patch);
          }}
        >
          {#if !PRESETS.some((preset) => preset.name === current.name)}
            <option value={current.name} disabled>{current.name}</option>
          {/if}
          {#each PRESETS as preset}
            <option value={preset.name}>{preset.name}</option>
          {/each}
        </select></label
      >
      <div class="sliders">
        {#each CONTROLS as control (control.key)}
          <RingSlider
            label={control.label}
            unit={control.unit}
            min={control.min}
            max={control.max}
            step={control.step}
            digits={control.step < 0.01 ? 3 : control.step < 1 ? 2 : 0}
            bind:value={
              () =>
                control.key === "level"
                  ? listeningLevel
                  : current.patch[control.key],
              (value) => setValue(control.key, value)
            }
          />
        {/each}
      </div>
      <button
        type="button"
        class="btn sustain"
        class:btn-filled={sustain}
        class:btn-normal={!sustain}
        aria-pressed={sustain}
        onclick={() => (sustain ? stop() : start("sustain"))}
      >
        {sustain ? "Stop isolated sustain" : "Hear isolated sustain"}
      </button>
      <p class="hint">
        Sustain lets you edit hands-free. A/B switches live at a matched
        listening level.
      </p>
      {#if error}
        <p role="alert">{error}</p>
      {/if}
    </section>
  </div>
  <div class="library">
    <StudioLibrary
      name={current.name}
      patch={{ ...current.patch, level: listeningLevel }}
      onLoad={load}
    />
  </div>
</div>

<style>
.studio {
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
  height: clamp(210px, 35vh, 300px);
}
.transport,
.compare,
.slots {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  flex-wrap: wrap;
}
.compare,
.slots {
  flex-wrap: nowrap;
}
.slots {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.compare {
  justify-content: space-between;
}
.compare .btn {
  --_padding-x: var(--spacing-sm);
  white-space: nowrap;
}
.sliders {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--spacing-sm) var(--spacing-md);
}
.sustain {
  align-self: start;
}
.library {
  width: 100%;
}
</style>
