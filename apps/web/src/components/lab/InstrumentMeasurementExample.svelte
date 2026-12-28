<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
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
// Keep the full time axis clear of the restore strip in both sheet states.
const restoreWidth = 36;
const scale = $derived(Math.max(0, hostWidth - restoreWidth) / 1440);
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

<div class="measurement" bind:clientWidth={hostWidth}>
  <Instrument>
    {#snippet activity()}
      <div class="screen" style={`transform:translateY(-50%) scale(${scale})`}>
        <div class="path"><PathPane {tracks} {tick} {scale} size={672} /></div>
        <div class="burn"><BurnRow bind:burn {tick} /></div>
        <div class="graphs">
          <TimeGraph measure="speed" {tracks} {tick} />
          <TimeGraph measure="acceleration" {tracks} {tick} />
          <TimeGraph measure="turn" {tracks} {tick} />
        </div>
        <div
          class="slider"
          style={`padding-left:${GRAPH_MARGIN.left - 8}px;padding-right:${GRAPH_MARGIN.right - 8}px`}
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
          <span class="start" style={`left:${GRAPH_MARGIN.left}px`}>0</span>
          <span class="end" style={`right:${GRAPH_MARGIN.right}px`}
            >{SECONDS}
            s</span
          >
        </div>
        <div class="legend"><Legend {tracks} /></div>
      </div>
    {/snippet}
    {#snippet sheet()}
      <SideSheet
        title="Vehicles"
        label="Visible vehicles"
        placement="overlay"
        open={false}
      >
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
      </SideSheet>
    {/snippet}
  </Instrument>
</div>

<style>
.measurement {
  width: 100%;
  aspect-ratio: 1440 / 900;
}
.screen {
  position: relative;
  top: 50%;
  width: 1440px;
  height: 900px;
  transform-origin: center left;
  font-family: var(--font-family-ui);
}
.path,
.burn,
.graphs,
.slider,
.legend {
  position: absolute;
}
.path {
  left: 32px;
  top: 48px;
}
.burn {
  left: 32px;
  top: 744px;
  width: 672px;
}
.graphs {
  left: 736px;
  top: 48px;
  display: grid;
  gap: 24px;
}
.slider {
  box-sizing: border-box;
  left: 736px;
  top: 744px;
  width: 672px;
}
.time-label {
  position: absolute;
  right: calc(100% - 44px);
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
  transform: translateX(-50%);
}
.end {
  transform: translateX(50%);
}
.legend {
  left: 32px;
  top: 812px;
  width: 1376px;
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
