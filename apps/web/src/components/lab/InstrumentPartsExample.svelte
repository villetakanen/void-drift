<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import {
  type BurnId,
  calculate,
  InstrumentConfig,
  SECONDS,
  TICK_RATE,
  TRACK_COLORS,
  type Track,
  traces,
} from "../../lib/instrument";
import { STARTER_DOCUMENT } from "../../lib/instrument/starter";
import InstrumentMeasurementExample from "./InstrumentMeasurementExample.svelte";
import InstrumentSceneExample from "./InstrumentSceneExample.svelte";
import BurnRow from "./instrument/BurnRow.svelte";
import Legend from "./instrument/Legend.svelte";
import PathPane from "./instrument/PathPane.svelte";
import TimeGraph from "./instrument/TimeGraph.svelte";

let {
  part,
}: {
  part:
    | "burn-row"
    | "path-pane"
    | "time-graph"
    | "legend"
    | "measurement"
    | "scene";
} = $props();

const doc = InstrumentConfig.parse(STARTER_DOCUMENT);
const tracks = $derived(
  part === "path-pane" || part === "time-graph"
    ? doc.vehicles.map((vehicle, i) => {
        const samples = calculate(vehicle, doc.burn, {}, doc.properties);
        return {
          label: vehicle.label,
          color: TRACK_COLORS[i],
          samples,
          traces: traces(samples),
        };
      })
    : [],
);
const legendTracks: Track[] = [
  ...doc.vehicles.map((vehicle) => vehicle.label),
  "Scout",
  "Fighter",
  "Corvette",
  "Fusion",
].map((label, i) => ({
  label,
  color: TRACK_COLORS[i],
  samples: [],
  traces: { speed: [], acceleration: [], turn: [] },
}));
let burn = $state<BurnId>("course");
let time = $state(7);
const tick = $derived(Math.round(time * TICK_RATE));
</script>

{#if part === "scene"}
  <InstrumentSceneExample />
{:else if part === "measurement"}
  <InstrumentMeasurementExample />
{:else if part === "burn-row"}
  <div class="demo timeline-demo">
    <div class="specimen-width"><BurnRow bind:burn {tick} /></div>
    <div class="specimen-width">
      <RingSlider
        label="Time for the example"
        unit="s"
        digits={2}
        min={0}
        max={SECONDS}
        step={1 / TICK_RATE}
        bind:value={time}
      />
    </div>
  </div>
{:else if part === "path-pane"}
  <div class="demo display-demo">
    <div class="specimen-width">
      <RingSlider
        label="Time for the path"
        unit="s"
        digits={2}
        min={0}
        max={SECONDS}
        step={1 / TICK_RATE}
        bind:value={time}
      />
    </div>
    <PathPane {tracks} {tick} size={672} />
    <Legend {tracks} />
  </div>
{:else if part === "time-graph"}
  <div class="demo display-demo">
    <div class="specimen-width">
      <RingSlider
        label="Time for the examples"
        unit="s"
        digits={2}
        min={0}
        max={SECONDS}
        step={1 / TICK_RATE}
        bind:value={time}
      />
    </div>
    <Legend {tracks} />
    <div class="graph-stack">
      <div>
        <p class="caption">Speed</p>
        <TimeGraph measure="speed" {tracks} {tick} />
      </div>
      <div>
        <p class="caption">Turn acceleration</p>
        <TimeGraph measure="turn" {tracks} {tick} />
      </div>
    </div>
  </div>
{:else}
  <div class="demo display-demo">
    <div class="legend-stack">
      <Legend tracks={legendTracks.slice(0, 2)} />
      <Legend tracks={legendTracks} />
    </div>
  </div>
{/if}

<style>
.demo {
  display: grid;
  justify-items: start;
  gap: var(--spacing-md);
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: var(--spacing-md);
  background: var(--color-elev-1);
  font-family: var(--font-family-ui);
}
.timeline-demo {
  max-width: 900px;
  min-width: 672px;
}
.specimen-width {
  width: 672px;
}
.display-demo {
  overflow-x: auto;
}
.graph-stack {
  display: grid;
  gap: var(--spacing-lg);
}
.legend-stack {
  display: grid;
  gap: var(--spacing-md);
}
.caption {
  margin: 0 0 var(--spacing-sm);
  color: var(--color-text-muted);
  font: var(--font-size-caption) var(--font-family-ui);
}
</style>
