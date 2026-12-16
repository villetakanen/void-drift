<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import { onMount } from "svelte";
import {
  createPropulsionAudition,
  type PlayingRun,
} from "../../lib/lab/propulsion-sound/audition";
import {
  FREQUENCY_CONTROL,
  SOURCES,
} from "../../lib/lab/propulsion-sound/model";

let _props: { "client:load"?: boolean } = $props();
const bench = createPropulsionAudition();
let sourceId = $state(SOURCES[0].id);
let sequenceId = $state(SOURCES[0].sequences[0].id);
let frequency = $state(SOURCES[0].baselineHz);
let run = $state.raw<PlayingRun>();
let time = $state(0);
let pending = $state(false);
let error = $state("");
let generation = 0;
const source = $derived(
  SOURCES.find((item) => item.id === sourceId) ?? SOURCES[0],
);
const sequence = $derived(
  source.sequences.find((item) => item.id === sequenceId) ??
    source.sequences[0],
);
const phase = $derived(
  run?.sequence.phases.find((item) => time >= item.start && time < item.end),
);

function stop() {
  generation++;
  bench.stop();
  run = undefined;
  pending = false;
  time = 0;
}
function changeSource(event: Event) {
  stop();
  sourceId = (event.currentTarget as HTMLSelectElement).value;
  const selected = SOURCES.find((item) => item.id === sourceId) ?? SOURCES[0];
  sequenceId = selected.sequences[0].id;
  frequency = bench.tuning.get(sourceId).frequencyHz;
  error = "";
}
function changeSequence(event: Event) {
  stop();
  sequenceId = (event.currentTarget as HTMLSelectElement).value;
  error = "";
}
function setFrequency(value: number) {
  frequency = bench.tuning.set(sourceId, { frequencyHz: value }).frequencyHz;
}
function reset() {
  stop();
  frequency = bench.reset(sourceId).frequencyHz;
  error = "";
}
async function audition() {
  stop();
  error = "";
  pending = true;
  const token = generation;
  try {
    const next = await bench.audition(sourceId, sequenceId);
    if (token !== generation) return;
    pending = false;
    if (!next) {
      error =
        "Audio could not start. Check your device and try Audition again.";
      return;
    }
    run = next;
  } catch {
    if (token !== generation) return;
    bench.stop();
    pending = false;
    error = "Audio could not start. Check your device and try Audition again.";
  }
}
$effect(() => {
  const activeRun = run;
  if (!activeRun) return;
  let frame = 0;
  function update() {
    if (!activeRun) return;
    const elapsed = bench.elapsed(activeRun);
    if (elapsed === undefined) {
      run = undefined;
      time = 0;
      return;
    }
    time = elapsed;
    frame = requestAnimationFrame(update);
  }
  frame = requestAnimationFrame(update);
  return () => cancelAnimationFrame(frame);
});
onMount(() => {
  function hide() {
    if (document.hidden) stop();
  }
  function leave() {
    stop();
  }
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("pagehide", leave);
  return () => {
    stop();
    document.removeEventListener("visibilitychange", hide);
    window.removeEventListener("pagehide", leave);
    void bench.dispose().catch(() => {});
  };
});
</script>

<div class="bench">
  <div class="layout">
    <section class="controls" aria-label="Audition controls">
      <p class="eyebrow">01 / Setup</p>
      <label for="source">Source</label>
      <select id="source" value={sourceId} onchange={changeSource}>
        {#each SOURCES as item (item.id)}
          <option value={item.id}>{item.label}</option>
        {/each}
      </select>
      <label for="sequence">Sequence</label>
      <select id="sequence" value={sequenceId} onchange={changeSequence}>
        {#each source.sequences as item (item.id)}
          <option value={item.id}>{item.label}</option>
        {/each}
      </select>
      <div class="tuning">
        <p class="eyebrow">02 / Sound tuning</p>
        <RingSlider
          label={FREQUENCY_CONTROL.label}
          unit={FREQUENCY_CONTROL.unit}
          min={FREQUENCY_CONTROL.min}
          max={FREQUENCY_CONTROL.max}
          step={FREQUENCY_CONTROL.step}
          bind:value={() => frequency, setFrequency}
        />
        <p class="hint">
          Baseline {source.baselineHz} Hz · edits apply on the next audition.
        </p>
        <button type="button" class="btn btn-normal" onclick={reset}>
          Reset
        </button>
      </div>
      <div class="actions">
        <button type="button" class="btn btn-filled" onclick={audition}>
          Audition
        </button>
        <button type="button" class="btn btn-normal" onclick={stop}>
          Stop
        </button>
      </div>
      {#if error}
        <p class="error" role="alert">{error}</p>
      {/if}
    </section>
    <section class="stage" aria-label="Sequence feedback">
      <div class="stage-head">
        <div>
          <p class="eyebrow">03 / Sequence</p>
          <h2>{sequence.label}</h2>
        </div>
        <span class:playing={!!run} class="status"
          >{pending ? "Starting" : run ? "Playing" : "Ready"}</span
        >
      </div>
      <div class="readout">
        <p class="eyebrow">Current phase</p>
        <p class="phase">
          {run ? (phase?.label ?? "Preparing") : "Ready to audition"}
        </p>
        <p class="hint">
          {run
            ? `${Math.min(time, sequence.duration).toFixed(2)} / ${sequence.duration.toFixed(2)} s`
            : `${sequence.duration.toFixed(2)} seconds · ${source.label}`}
        </p>
      </div>
      <div class="timeline" aria-hidden="true">
        {#each sequence.phases as item}
          <div
            class:active={!!run && time >= item.start && time < item.end}
            class:quiet={item.kind === "drift" || item.kind === "recovery"}
            class="segment"
            style={`left:${(item.start / sequence.duration) * 100}%;width:${((item.end - item.start) / sequence.duration) * 100}%`}
            title={item.label}
          ></div>
        {/each}
        {#if run}
          <div
            class="playhead"
            style={`left:${Math.min(100, (time / sequence.duration) * 100)}%`}
          ></div>
        {/if}
      </div>
      <div class="scale">
        <span>0 s</span><span>{sequence.duration.toFixed(1)} s</span>
      </div>
      <ol class="phases">
        {#each sequence.phases as item, i}
          <li class:current={!!run && time >= item.start && time < item.end}>
            <span>{String(i + 1).padStart(2, "0")}</span
            ><strong>{item.label}</strong
            ><time>{item.start.toFixed(2)}–{item.end.toFixed(2)} s</time>
          </li>
        {/each}
      </ol>
      <p class="note">
        Staged inputs, not a flight simulation. Drift includes the release tail;
        sound follows output rather than ship speed. Variation is disabled.
      </p>
    </section>
  </div>
</div>

<style>
.bench {
  padding: var(--spacing-lg);
  max-width: 1440px;
  width: 100%;
  box-sizing: border-box;
}
h2,
p {
  margin: 0;
}
h2 {
  font-size: 1.25rem;
}
.hint,
.note {
  color: var(--color-text-muted);
  line-height: 1.5;
}
.eyebrow {
  color: var(--color-brand);
  font-size: var(--font-size-caption);
  text-transform: uppercase;
  letter-spacing: 0.1em;
}
.layout {
  display: grid;
  grid-template-columns: minmax(260px, 320px) minmax(0, 1fr);
  gap: var(--spacing-md);
  align-items: start;
}
.controls,
.stage {
  background: var(--color-elev-1);
  border: 1px solid var(--color-border-subtle);
  padding: var(--spacing-md);
}
.controls {
  display: grid;
  gap: var(--spacing-sm);
}
label {
  margin-top: var(--spacing-xs);
  font-size: var(--font-size-caption);
  color: var(--color-text-muted);
}
select {
  width: 100%;
  padding: var(--spacing-sm);
  color: var(--color-text);
  background: var(--color-elev-2);
  border: 1px solid var(--color-border);
  font: inherit;
}
.tuning {
  display: grid;
  gap: var(--spacing-sm);
  margin-top: var(--spacing-sm);
}
.hint,
.note {
  font-size: var(--font-size-caption);
}
.actions {
  display: flex;
  gap: var(--spacing-sm);
  margin-top: var(--spacing-sm);
}
.error {
  color: var(--color-resource-warning);
}
.stage-head {
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: var(--spacing-md);
}
.stage-head h2 {
  margin-top: var(--spacing-sm);
}
.status {
  border: 1px solid var(--color-border);
  color: var(--color-text-muted);
  padding: var(--spacing-xs) var(--spacing-sm);
  font-size: var(--font-size-caption);
  text-transform: uppercase;
}
.status.playing {
  color: var(--color-brand);
  border-color: var(--color-brand);
}
.readout {
  background: var(--color-elev-2);
  padding: var(--spacing-lg);
  margin: var(--spacing-lg) 0;
}
.phase {
  font-size: 1.5rem;
  margin: var(--spacing-sm) 0;
}
.timeline {
  position: relative;
  height: 24px;
  background: var(--color-elev-2);
}
.segment {
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--color-bracket);
  border-right: 1px solid var(--color-void);
  box-sizing: border-box;
}
.segment.quiet {
  background: var(--color-elev-3);
}
.segment.active {
  background: var(--color-brand);
}
.playhead {
  position: absolute;
  top: -4px;
  bottom: -4px;
  width: 2px;
  background: var(--color-text);
}
.scale {
  display: flex;
  justify-content: space-between;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  margin-top: var(--spacing-xs);
}
.phases {
  list-style: none;
  padding: 0;
  margin: var(--spacing-lg) 0;
}
.phases li {
  display: grid;
  grid-template-columns: 2em 1fr auto;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm) 0;
  border-bottom: 1px solid var(--color-border-subtle);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.phases strong {
  color: var(--color-text);
  font-weight: normal;
}
.phases .current,
.phases .current strong {
  color: var(--color-brand);
}
</style>
