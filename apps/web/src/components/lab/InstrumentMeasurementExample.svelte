<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import {
  type BurnId,
  calculate,
  InstrumentConfig,
  SECONDS,
  TICK_RATE,
  TRACK_COLORS,
  traces,
} from "../../lib/instrument";
import { STARTER_DOCUMENT } from "../../lib/instrument/starter";
import BurnRow from "./instrument/BurnRow.svelte";
import Legend from "./instrument/Legend.svelte";
import PathPane from "./instrument/PathPane.svelte";
import TimeGraph from "./instrument/TimeGraph.svelte";
import { GRAPH_MARGIN } from "./instrument/time-graph";

const doc = InstrumentConfig.parse(STARTER_DOCUMENT);
let burn = $state<BurnId>("course");
let tick = $state(7 * TICK_RATE);
let showIon = $state(true);
let showPlasma = $state(true);
let hostWidth = $state(1440);
// Reserve the right edge for the collapsed sheet and give the path readout
// enough room at the smallest supported Lab width.
const contentWidth = $derived(Math.max(2, hostWidth - 108));
const paneSize = $derived(contentWidth * 0.58);
const graphWidth = $derived(contentWidth - paneSize);
const graphLogicalWidth = $derived(Math.max(530, graphWidth));
const graphScale = $derived(graphWidth / graphLogicalWidth);
const graphHeight = $derived((paneSize - 48) / (3 * graphScale));
const tracks = $derived(
  doc.vehicles.flatMap((vehicle, i) => {
    if (!(i === 0 ? showIon : showPlasma)) return [];
    const samples = calculate(vehicle, burn, {}, doc.properties);
    return [
      {
        label: vehicle.label,
        color: TRACK_COLORS[i],
        samples,
        traces: traces(samples),
      },
    ];
  }),
);
</script>

<div
  class="measurement"
  bind:clientWidth={hostWidth}
  style={`height:${paneSize + 168}px;--path-width:${paneSize}px;--graph-width:${graphWidth}px`}
>
  <Instrument
    sheetTitle="Vehicles"
    sheetLabel="Visible vehicles"
    sheetOpen={false}
  >
    {#snippet activity()}
      <div class="screen">
        <div class="path"><PathPane {tracks} {tick} size={paneSize} /></div>
        <div class="burn"><BurnRow bind:burn {tick} /></div>
        <div class="graphs" style={`height:${paneSize}px`}>
          <div
            class="graph-stack"
            style={`width:${graphLogicalWidth}px;gap:${24 / graphScale}px;transform:scale(${graphScale})`}
          >
            <TimeGraph
              measure="speed"
              {tracks}
              {tick}
              width={graphLogicalWidth}
              height={graphHeight}
            />
            <TimeGraph
              measure="acceleration"
              {tracks}
              {tick}
              width={graphLogicalWidth}
              height={graphHeight}
            />
            <TimeGraph
              measure="turn"
              {tracks}
              {tick}
              width={graphLogicalWidth}
              height={graphHeight}
            />
          </div>
        </div>
        <div
          class="slider"
          style={`--axis-start:${GRAPH_MARGIN.left * graphScale}px;padding-right:${GRAPH_MARGIN.right * graphScale - 8}px`}
        >
          <RingSlider
            compact
            label="Time"
            unit="s"
            digits={2}
            min={0}
            max={SECONDS}
            step={1 / TICK_RATE}
            bind:value={
              () => tick / TICK_RATE,
              (v) => (tick = Math.round(v * TICK_RATE))
            }
          />
          <span class="time-label">Time</span>
          <span class="start">0</span>
          <span class="end" style={`right:${GRAPH_MARGIN.right * graphScale}px`}
            >{SECONDS}
            s</span
          >
        </div>
        <div class="legend"><Legend {tracks} /></div>
      </div>
    {/snippet}
    {#snippet sheet()}
      <div class="settings">
        <label for="measurement-ion"
          >Ion aft
          <Switch
            id="measurement-ion"
            bind:checked={showIon}
            disabled={!showPlasma}
          /></label
        >
        <label for="measurement-plasma"
          >Plasma aft
          <Switch
            id="measurement-plasma"
            bind:checked={showPlasma}
            disabled={!showIon}
          /></label
        >
      </div>
    {/snippet}
  </Instrument>
</div>

<style>
.measurement {
  width: 100%;
}
.screen {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: var(--path-width) var(--graph-width);
  grid-template-areas: "path graphs" "burn slider" "legend legend";
  align-content: start;
  gap: 24px;
  padding: 24px 60px 24px 24px;
  font-family: var(--font-family-ui);
}
.path {
  grid-area: path;
}
.burn {
  grid-area: burn;
}
.graphs {
  grid-area: graphs;
}
.graph-stack {
  display: grid;
  transform-origin: top left;
}
.slider {
  grid-area: slider;
  position: relative;
  box-sizing: border-box;
  padding-left: calc(var(--axis-start) - 8px);
}
.legend {
  grid-area: legend;
}
.time-label {
  position: absolute;
  right: calc(100% - var(--axis-start) + 12px);
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-text-muted);
  font-size: 13px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.start,
.end {
  position: absolute;
  top: 38px;
  color: var(--color-text-muted);
  font-size: 13px;
}
.start {
  left: var(--axis-start);
  transform: translateX(-50%);
}
.end {
  transform: translateX(50%);
}
.settings {
  display: grid;
  gap: var(--spacing-sm);
  padding: var(--spacing-md);
}
.settings label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
}
</style>
