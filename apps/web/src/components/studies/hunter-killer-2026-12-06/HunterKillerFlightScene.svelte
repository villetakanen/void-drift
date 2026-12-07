<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import { CHASSIS, defaultLoadout } from "@void-drift/mode-a";
import FlightSceneInstrument from "../../lab/flight-scene/FlightSceneInstrument.svelte";
import { hunterKillerExperiment } from "./hk-experiment";
import { hunterKillerStats } from "./hk-flight";

const PAIRS = ["Forward pair", "Both pairs"];
const ENGINES = [
  { id: "fusion", label: "Fission" },
  { id: "heavy-ion", label: "Heavy ion" },
  { id: "ion", label: "Light ion" },
] as const;
const FIGHTER_MASS = CHASSIS.fighter.mass;
/** Selected in 02.4 as the working assumption. */
const ASSUMED = { hullMass: 70, ceiling: 375, maxTurn: 195 };

// The carrier gives the study hull its place in the simulation. Its thrusters
// are withheld for the whole burn and its stabilizers are off.
const config = {
  system: "practice",
  loadout: { ...defaultLoadout("fighter"), stabilizers: false },
  encounter: { restTicks: 840 },
  opening: { burn: "turn", view: "2x", tick: 0 },
};

let pairs = $state(PAIRS[1]);
let engineLabel = $state<string>(ENGINES[2].label);
let hullMass = $state(ASSUMED.hullMass);
let ceiling = $state(ASSUMED.ceiling);
const flight = $derived({
  hullMass,
  ceiling,
  maxTurn: ASSUMED.maxTurn,
  engine:
    ENGINES.find((option) => option.label === engineLabel)?.id ?? "fusion",
  stabilizerPairs: pairs === PAIRS[0] ? 1 : 2,
} as const);
const experiment = $derived(hunterKillerExperiment(flight));
const stats = $derived(hunterKillerStats(flight));
</script>

<FlightSceneInstrument
  {config}
  {experiment}
  label="Hunter-Killer in flight: a study hull over a withheld Fighter"
  summary={`Study hull · ${engineLabel} · ${pairs.toLowerCase()} · ceiling ${stats.ceiling} u/s · fitted mass ${stats.mass.toFixed(1)}`}
>
  {#snippet pane()}
    <h3>Stabilizers</h3>
    <SegmentedControl
      label="Stabilizer pairs"
      options={PAIRS}
      stretch
      bind:value={pairs}
    />
    <h3>Side engines</h3>
    <SegmentedControl
      label="Side engines"
      options={ENGINES.map((option) => option.label)}
      stretch
      bind:value={engineLabel}
    />
    <h3>Assumed hull</h3>
    <RingSlider
      label="Cruise ceiling"
      unit="u/s"
      min={100}
      max={600}
      step={5}
      bind:value={ceiling}
    />
    <RingSlider
      label="Bare hull mass"
      valueText={`${hullMass} · ${Math.round((hullMass / FIGHTER_MASS) * 100)}% of Fighter`}
      min={Math.round(FIGHTER_MASS * 0.2)}
      max={Math.round(FIGHTER_MASS * 2)}
      step={1}
      bind:value={hullMass}
    />
    <p>
      The Hunter-Killer is a study hull: a study model of the game’s laws flies
      it and the study draws it. Fission exhaust does not hit other bodies.
    </p>
  {/snippet}
</FlightSceneInstrument>
