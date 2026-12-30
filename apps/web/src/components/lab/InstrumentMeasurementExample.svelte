<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import Playback from "@void-drift/design-system/Playback.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import {
  BURNS,
  type BurnId,
  calculate,
  FLIGHT_MEASURES,
  InstrumentConfig,
  MEASURES,
  TICK_RATE,
  TOTAL_TICKS,
  TRACK_COLORS,
  traces,
} from "../../lib/instrument";
import { STARTER_DOCUMENT } from "../../lib/instrument/starter";
import BurnRow from "./instrument/BurnRow.svelte";
import Legend from "./instrument/Legend.svelte";
import PathPane from "./instrument/PathPane.svelte";
import TimeGraph from "./instrument/TimeGraph.svelte";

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
const pathLogicalSize = $derived(Math.max(540, paneSize));
const pathScale = $derived(paneSize / pathLogicalSize);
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
const settings = $derived.by(() => {
  const labels = { speed: "SPD", acceleration: "ACC", turn: "TURN" };
  const columns = FLIGHT_MEASURES.map(
    (measure) => `${labels[measure]}(${MEASURES[measure].unit})`,
  );
  const readings = tracks.map((track) => {
    const values = FLIGHT_MEASURES.map((measure) => {
      const trace = track.traces[measure];
      const value = trace[Math.max(0, Math.min(tick, trace.length - 1))];
      return Number.isFinite(value) ? value : "N/A";
    });
    return `${track.label}: ${values.join("  ")}`;
  });
  return [
    `DS/MOTION  BURN=${BURNS[burn].label}  T=${(tick / TICK_RATE).toFixed(2)}s  TICK=${tick}`,
    columns.join("  "),
    ...readings,
  ].join("\n");
});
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
    {settings}
  >
    {#snippet activity()}
      <div class="screen">
        <div class="path">
          <div class="path-content" style={`transform:scale(${pathScale})`}>
            <PathPane
              {tracks}
              {tick}
              size={pathLogicalSize}
              scale={pathScale}
            />
          </div>
        </div>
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
        <div class="playback">
          <Playback
            {tick}
            duration={TOTAL_TICKS}
            tickRate={TICK_RATE}
            onseek={(value) => (tick = value)}
          >
            {#snippet extension()}
              <BurnRow bind:burn {tick} />
            {/snippet}
          </Playback>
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
  grid-template-areas: "path graphs" "playback playback" "legend legend";
  align-content: start;
  gap: 24px;
  padding: 24px 60px 24px 24px;
  font-family: var(--font-family-ui);
}
.path {
  grid-area: path;
  height: var(--path-width);
}
.path-content {
  transform-origin: top left;
}
.graphs {
  grid-area: graphs;
}
.graph-stack {
  display: grid;
  transform-origin: top left;
}
.playback {
  grid-area: playback;
  min-width: 0;
}
.legend {
  grid-area: legend;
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
