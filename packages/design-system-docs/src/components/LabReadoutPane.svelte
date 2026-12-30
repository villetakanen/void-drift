<script lang="ts">
import ReadoutPane, {
  type ReadoutGroup,
} from "@void-drift/design-system/ReadoutPane.svelte";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import { onMount } from "svelte";

let paused = $state(false);
let sampleReceived = $state(false);
let sample = $state(0);
const samples = [
  { velocity: "0", frameTime: "16.67" },
  { velocity: "8.25", frameTime: "12.50" },
  { velocity: "124.50", frameTime: "8.33" },
  { velocity: "-8.25", frameTime: "20.00" },
];

onMount(() => {
  const timer = window.setInterval(() => {
    if (!paused) sample = (sample + 1) % samples.length;
  }, 1200);
  return () => window.clearInterval(timer);
});

let groups: readonly ReadoutGroup[] = $derived([
  {
    label: "Flight",
    readings: [
      { label: "Mode", value: "Coasting" },
      { label: "Velocity", value: samples[sample].velocity, unit: "u/s" },
      { label: "Correction", value: 0, unit: "u" },
    ],
  },
  {
    label: "Sampling",
    readings: [
      { label: "Frame time", value: samples[sample].frameTime, unit: "ms" },
      {
        label: "Time since last navigation sample",
        value: "12.50",
        unit: "ms",
      },
      sampleReceived
        ? { label: "First sample", value: 0, unit: "ms" }
        : { label: "First sample", state: "waiting" },
    ],
  },
  {
    label: "Sensors",
    readings: [{ label: "Radio link", state: "unavailable" }],
  },
]);
</script>

<div class="example" data-specimen>
  <div class="controls">
    <div class="control-copy">
      <strong>Measurement playback</strong>
      <span
        >{paused
          ? "Paused · readings retained"
          : "Live · updating every 1.2 seconds"}</span
      >
    </div>
    <div class="actions">
      <button
        class="btn playback"
        type="button"
        onclick={() => (paused = !paused)}
      >
        {paused ? "Resume" : "Pause"}
      </button>
      <button
        class="btn sample"
        type="button"
        disabled={paused}
        onclick={() => (sampleReceived = !sampleReceived)}
      >
        {sampleReceived ? "Reset sample" : "Resolve sample"}
      </button>
    </div>
  </div>
  <div class="placements">
    <section class="inspector" aria-labelledby="inspector-title">
      <header>
        <h2 id="inspector-title">Wider inspector</h2>
      </header>
      <div class="readouts"><ReadoutPane {groups} /></div>
    </section>
    <SideSheet title="Narrow sheet" label="Narrow sheet readouts">
      <div class="readouts"><ReadoutPane {groups} /></div>
    </SideSheet>
  </div>
</div>

<style>
.example {
  --side-sheet-width: 250px;
  width: 47rem;
  max-width: 100%;
  background: var(--color-void);
  color: var(--color-text);
  font-family: var(--font-family-ui);
}
.controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  padding: var(--spacing-md);
  border-bottom: 1px solid var(--color-border-subtle);
}
.control-copy {
  display: grid;
  gap: var(--spacing-xs);
  font-size: var(--font-size-caption);
}
.control-copy span {
  color: var(--color-text-muted);
}
.actions {
  display: flex;
  gap: var(--spacing-sm);
}
.playback {
  width: 8rem;
}
.sample {
  width: 14rem;
}
.placements {
  display: flex;
  min-height: 340px;
  min-width: 0;
}
.inspector {
  flex: 1;
  min-width: 0;
  background: var(--color-elev-2);
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  min-height: 36px;
  padding: 0 var(--spacing-md);
  border-bottom: 1px solid var(--color-border-subtle);
  font-size: var(--font-size-caption);
}
h2 {
  margin: 0;
  font-size: var(--font-size-label);
  font-weight: var(--font-weight-medium);
}
.readouts {
  padding: var(--spacing-md);
}
</style>
