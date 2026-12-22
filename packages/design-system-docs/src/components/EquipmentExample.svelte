<script lang="ts">
import "@void-drift/design-system/styles/buttons.css";
import "@void-drift/design-system/styles/workbench-fields.css";
import PartCard from "@ds-host/PartCard";
import { PARTS, type PartId, PLAYER_ROSTER } from "@void-drift/mode-a";
import ComponentFrame from "./ComponentFrame.svelte";

const choices: PartId[] = ["battery", "gravity-coil", "coil", "laser"];
const initial = {
  "Hull mount 01": "battery",
  "Hull mount 02": "coil",
} satisfies Record<string, PartId>;
type Mount = keyof typeof initial;

let fittings = $state<Record<Mount, PartId | null>>({ ...initial });
let mount = $state<Mount>("Hull mount 01");
let fitted = $derived(fittings[mount]);

function reset() {
  fittings = { ...initial };
  mount = "Hull mount 01";
}
</script>

<ComponentFrame>
  <section aria-label="Equipment card states">
    <label class="workbench-field">
      Compare examples
      <select bind:value={mount}>
        {#each Object.keys(initial) as name}
          <option value={name}>
            {name === "Hull mount 01"
              ? "Starts valid · Mount 01"
              : "Starts invalid · Mount 02"}
          </option>
        {/each}
      </select>
    </label>
    <p role="status">
      {fitted ? `${PARTS[fitted].name} is selected` : "No part selected"}.
      {#if fitted && PLAYER_ROSTER.partClass(fitted) === "preview"}
        This selection is invalid. Choose an available card or Keep empty.
      {:else}
        The selection is valid.
      {/if}
    </p>
    <fieldset class="cards" aria-label={mount}>
      <button
        type="button"
        class="btn btn-normal btn-card empty"
        aria-pressed={fitted === null}
        onclick={() => (fittings[mount] = null)}
      >
        Keep empty
      </button>
      {#each choices as id}
        <PartCard
          {id}
          fitted={fitted === id}
          playground={false}
          onchoose={() => (fittings[mount] = id)}
        />
      {/each}
    </fieldset>
    <button type="button" class="btn btn-normal" onclick={reset}>
      Reset example
    </button>
  </section>
</ComponentFrame>

<style>
section {
  display: grid;
  gap: var(--spacing-md);
  padding: var(--spacing-md);
  justify-items: start;
}
p {
  margin: 0;
}
.cards {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
}
.empty {
  width: 300px;
  min-height: 80px;
}
.empty[aria-pressed="true"] {
  --btn-edge: var(--color-selected);
  background: var(--color-void);
}
</style>
