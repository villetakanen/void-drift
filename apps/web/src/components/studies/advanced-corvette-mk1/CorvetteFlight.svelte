<script lang="ts">
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import { defaultLoadout } from "@void-drift/mode-a";
import { TOTAL_TICKS } from "../../../lib/instrument";
import FlightSceneInstrument from "../../lab/flight-scene/FlightSceneInstrument.svelte";
import { corvetteExperiment } from "./corvette-experiment";
import { type CorvetteOptions, corvetteStepper } from "./corvette-flight";
import { CORVETTE_DEFAULT, CORVETTE_DEFAULT_ENGINE_LAYERS } from "./propulsion";

const config = {
  system: "practice",
  loadout: { ...defaultLoadout("fighter-mk2"), stabilizers: false },
  encounter: { restTicks: TOTAL_TICKS },
  opening: { burn: "turn", view: "4x", tick: 390 },
} as const;

const PAIRS = ["1", "2", "3"];
const ENGINES = ["Service ion", "Light ion", "Heavy ion", "Plasma", "Fission"];
const ENGINE_IDS: Record<string, CorvetteOptions["engines"][number]> = {
  "Service ion": "service-ion",
  "Light ion": "ion",
  "Heavy ion": "heavy-ion",
  Plasma: "plasma",
  Fission: "fusion",
};

let { fittedStudy = false }: { fittedStudy?: boolean } = $props();
let fitting = $state("Default fitting");
let pairs = $state("3");
let firstEngine = $state("Light ion");
let secondEngine = $state("Light ion");
const options = $derived<CorvetteOptions>({
  engines: [ENGINE_IDS[firstEngine], ENGINE_IDS[secondEngine]],
  stabilizerPairs: Number(pairs),
  fitted: fittedStudy && fitting === "Default fitting",
});
const experiment = $derived(corvetteExperiment(options));
const stats = $derived(corvetteStepper(options));
const firstPair = CORVETTE_DEFAULT.sidePairs[0];
const secondPair = CORVETTE_DEFAULT.sidePairs[1];
</script>

<FlightSceneInstrument
  {config}
  {experiment}
  label="Advanced Corvette Mk.1 study flight over a Fighter Mk.2 carrier"
  summary={`Study motion · unlimited power · Fighter Mk.2 carrier · study fitted mass ${stats.mass.toFixed(1)} · study ceiling ${stats.ceiling.toFixed(1)} u/s`}
>
  {#snippet pane()}
    {#if fittedStudy}
      <h3>Fitting</h3>
      <SegmentedControl
        label="Fitting"
        options={["Default fitting", "Engines only"]}
        stretch
        bind:value={fitting}
      />
      <p>
        Equipment is visual and inertial only; it does not fire or affect
        combat.
      </p>
    {/if}
    <h3>Stabilizers</h3>
    <SegmentedControl
      label="Stabilizer pairs"
      options={PAIRS}
      stretch
      bind:value={pairs}
    />
    <p>
      First {pairs} of {CORVETTE_DEFAULT.stabilizerPairs.length} pairs, ordered
      from the bow.
    </p>

    <h3>
      Engine pair 1 · {firstPair.angle}° · {CORVETTE_DEFAULT_ENGINE_LAYERS[0]}
    </h3>
    <SegmentedControl
      label={`Engine pair 1, ${firstPair.angle} degrees, ${CORVETTE_DEFAULT_ENGINE_LAYERS[0]}`}
      options={ENGINES}
      stretch
      wrap
      bind:value={firstEngine}
    />
    <h3>
      Engine pair 2 · {secondPair.angle}° · {CORVETTE_DEFAULT_ENGINE_LAYERS[1]}
    </h3>
    <SegmentedControl
      label={`Engine pair 2, ${secondPair.angle} degrees, ${CORVETTE_DEFAULT_ENGINE_LAYERS[1]}`}
      options={ENGINES}
      stretch
      wrap
      bind:value={secondEngine}
    />
    <p>
      The Corvette uses study motion with unlimited power over a Fighter Mk.2
      carrier. The carrier supplies collision, mass and energy to the production
      simulation; its thrusters are withheld. Fission kicks are local
      predictions, not contacts or paid production events.
    </p>
  {/snippet}
</FlightSceneInstrument>
