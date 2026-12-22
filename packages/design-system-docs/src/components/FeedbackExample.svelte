<script lang="ts">
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import { onDestroy } from "svelte";

type Scenario = "Loading" | "Empty" | "Failed" | "Loaded";
const scenarios: Scenario[] = ["Loading", "Empty", "Failed", "Loaded"];
const messages: Record<Scenario, string> = {
  Loading: "Loading scores…",
  Empty: "No scores yet.",
  Failed: "Couldn’t load scores.",
  Loaded: "Scores loaded.",
};
let scenario = $state<Scenario>("Failed");
let action = $state("Retry");
const busy = $derived(scenario === "Loading");
let timer: ReturnType<typeof setTimeout> | undefined;

function selectScenario(value: string) {
  clearTimeout(timer);
  scenario = value as Scenario;
  action = scenario === "Failed" ? "Retry" : "Refresh";
}

function refresh() {
  if (busy) return;
  scenario = "Loading";
  timer = setTimeout(() => selectScenario("Loaded"), 1000);
}

onDestroy(() => clearTimeout(timer));
</script>

<div class="example">
  <SegmentedControl
    label="Feedback scenario"
    options={scenarios}
    bind:value={() => scenario, selectScenario}
  />
  <section class="panel feedback" aria-label="Score feedback">
    <p role="status">{messages[scenario]}</p>
    <button
      class="btn btn-normal"
      type="button"
      aria-disabled={busy}
      onclick={refresh}
    >
      {action}
    </button>
  </section>
</div>

<style>
.example {
  display: grid;
  max-width: 36rem;
  gap: var(--spacing-md);
}
.feedback {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--spacing-md);
}
p {
  margin: 0;
}
</style>
