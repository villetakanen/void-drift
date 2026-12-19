<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import {
  buildStats,
  defaultLoadout,
  LoadoutSchema,
  PARTS,
} from "@void-drift/mode-a";
import {
  type BurnId,
  FLIGHT_MEASURES,
  TICK_RATE,
} from "../../../lib/instrument";
import MotionInstrumentScreen from "../../lab/instrument/MotionInstrumentScreen.svelte";
import { corvetteTracks } from "./corvette-tracks";
import { CORVETTE_DEFAULT } from "./propulsion";

let burn = $state<BurnId>("turn");
let tick = $state(7 * TICK_RATE);
let bareMass = $state(CORVETTE_DEFAULT.bareMass);
let pairs = $state(String(CORVETTE_DEFAULT.stabilizerPairs.length));
const tracks = $derived(corvetteTracks(burn, bareMass, Number(pairs)));
const fighterMasses = [false, true].map(
  (aft) =>
    buildStats(
      LoadoutSchema.parse({
        ...defaultLoadout("fighter-mk2"),
        aft: aft ? ["ion", "ion"] : [null, null],
        linkedEngines: false,
      }),
    ).mass,
);
const masses = $derived([
  ...fighterMasses,
  bareMass + 4 * PARTS.ion.mass,
  bareMass + 4 * PARTS["heavy-ion"].mass,
]);
function reset() {
  bareMass = CORVETTE_DEFAULT.bareMass;
  pairs = String(CORVETTE_DEFAULT.stabilizerPairs.length);
  burn = "turn";
  tick = 7 * TICK_RATE;
}
</script>

<MotionInstrumentScreen
  {tracks}
  bind:burn
  bind:tick
  measures={[...FLIGHT_MEASURES, "consumption"]}
  label="Fighter and Corvette motion and energy comparison"
  note="From rest · no gravity, field collection or power cut · energy includes stabilizers and life support"
>
  <h3>Corvette motion</h3>
  <p>
    Fighter Mk.2 references are fixed: Light ions on the side, with or without
    two aft Light ions. Corvette candidates have four side ions.
  </p>
  <div class="controls">
    <div>
      <h4>Stabilizer pairs</h4>
      <SegmentedControl
        label="Corvette stabilizer pairs"
        stretch
        options={["1", "2", "3"]}
        bind:value={pairs}
      />
    </div>
    <RingSlider
      label="Corvette bare mass"
      unit="mass"
      min={50}
      max={250}
      step={1}
      bind:value={bareMass}
    />
    <ToolButton label="Reset motion comparison" onActivate={reset}
      >Reset</ToolButton
    >
  </div>
  <table>
    <caption>
      Energy used · selected 14 s burn
    </caption>
    <thead>
      <tr>
        <th>Fitting</th>
        <th>Mass</th>
        <th>At cursor</th>
        <th>Total</th>
      </tr>
    </thead>
    <tbody>
      {#each tracks as track, i}
        <tr>
          <th scope="row">{track.label}</th>
          <td>{masses[i].toFixed(1)}</td>
          <td>{(-(track.traces.batteryChange?.[tick] ?? 0)).toFixed(1)} E</td>
          <td>{(-(track.traces.batteryChange?.at(-1) ?? 0)).toFixed(1)} E</td>
        </tr>
      {/each}
    </tbody>
  </table>
  <p>
    Energy used is the negative, unclamped battery change; it does not limit
    motion.
  </p>
</MotionInstrumentScreen>

<style>
.controls {
  display: grid;
  gap: var(--spacing-lg);
  margin-block: var(--spacing-lg);
}
p {
  margin-block: var(--spacing-md);
}
table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
  font-size: 14px;
}
caption {
  text-align: left;
  margin-bottom: var(--spacing-sm);
}
th,
td {
  padding: var(--spacing-sm) var(--spacing-sm) var(--spacing-sm) 0;
  border-bottom: 1px solid var(--color-border);
  text-align: right;
}
th:first-child {
  text-align: left;
}
</style>
