<script lang="ts">
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import {
  buildStats,
  defaultLoadout,
  type FlightLoadout,
} from "@void-drift/mode-a";
import FlightSceneInstrument from "../../lab/flight-scene/FlightSceneInstrument.svelte";
import { mk2Experiment, mk2Loadout } from "./mk2-experiment";

const PAIRS = ["Fixed pair", "Both pairs"];
const ENGINES = ["Side", "Side + aft"];

// The carrier gives the study hull its place in the simulation. Its thrusters
// are withheld for the whole burn and its stabilizers are off.
const config = {
  system: "practice",
  loadout: { ...defaultLoadout("fighter"), stabilizers: false },
  encounter: { restTicks: 840 },
  opening: { burn: "turn", view: "2x", tick: 0 },
} as const;

let pairs = $state(PAIRS[1]);
let engines = $state(ENGINES[0]);
const flight = $derived({
  pairs: pairs === PAIRS[0] ? 1 : 2,
  aft: engines === ENGINES[1],
} as const);
const experiment = $derived(mk2Experiment(flight));
const stats = $derived(buildStats(mk2Loadout(flight) as FlightLoadout));
</script>

<FlightSceneInstrument
  {config}
  {experiment}
  label="Advance Fighter Mk.2 in flight: a study hull over a withheld Fighter"
  summary={`Mk.2 study hull · Light ion ${flight.aft ? "side + aft" : "side"} · ${flight.pairs === 1 ? "fixed pair" : "both pairs"} · ceiling ${Math.round(stats.poweredCruiseCeiling)} u/s · fitted mass ${stats.mass.toFixed(1)}`}
>
  {#snippet pane()}
    <h3>Stabilizers</h3>
    <SegmentedControl
      label="Stabilizer pairs"
      options={PAIRS}
      stretch
      bind:value={pairs}
    />
    <h3>Engines</h3>
    <SegmentedControl
      label="Engines"
      options={ENGINES}
      stretch
      bind:value={engines}
    />
    <p>
      The Mk.2 is a study hull: a study model of the game’s laws flies it on
      Fighter chassis values and the study draws it.
    </p>
  {/snippet}
</FlightSceneInstrument>
