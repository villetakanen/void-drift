<script lang="ts">
import "./catalog.css";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { CHASSIS, SHIP_IDENTITY } from "@void-drift/mode-a";

const ships = ["wasp", "scout", "fighter", "corvette"] as const;
let detailed = $state("Fighter");
let availability = $state("Scout");
let two = $state("Fit all");
let three = $state("B1");
let stretched = $state("B2");
let wrapped = $state("Aegis/Advance Mk.2");
let zoom = $state("1×");
let stabilizers = $state(true);
let linkedEngines = $state(false);
let speedCamera = $state(true);

let {
  label = "Choices design system",
  speedOnly = false,
}: { label?: string; speedOnly?: boolean } = $props();
</script>

{#if speedOnly}
  <Switch
    label="Speed camera"
    hint="Zooms by speed alone."
    bind:checked={speedCamera}
  />
{:else}
  <section class="catalog" aria-label={label}>
    <section>
      <h2>Segmented control</h2>
      <div class="example">
        <span class="caption"
          >Five zoom levels · 8px inline padding per option</span
        >
        <SegmentedControl
          label="Zoom example"
          options={["1×", "2×", "4×", "8×", "16×"]}
          bind:value={zoom}
        />
        <span class="caption">Detailed selector · full width</span>
        <div style="width:100%">
          <SegmentedControl
            stretch
            label="Ship, detailed"
            options={ships.map((id) => SHIP_IDENTITY[id].shortName)}
            details={Object.fromEntries(
              ships.map((id) => [
                SHIP_IDENTITY[id].shortName,
                `${(id === "wasp" ? 1 : 2) + CHASSIS[id].hull + CHASSIS[id].aft} slots · ${CHASSIS[id].mass} mass`,
              ]),
            )}
            bind:value={detailed}
          />
        </div>
        <span class="caption"
          >Unavailable choice · arrows skip the disabled option</span
        >
        <SegmentedControl
          label="Ship availability example"
          options={["Wasp", "Scout", "Corvette"]}
          disabledOptions={["Corvette"]}
          bind:value={availability}
        >
          {#snippet optionSuffix(option)}
            {#if option === "Corvette"}
              <span class="caption">Unavailable</span>
            {/if}
          {/snippet}
        </SegmentedControl>
        <span class="caption">Two options</span>
        <SegmentedControl
          label="Path scale"
          options={["Fit all", "Default scale"]}
          bind:value={two}
        />
        <span class="caption">Three options beside a diagram</span>
        <SegmentedControl
          label="Burn"
          options={["B1", "B2", "B3"]}
          bind:value={three}
        />
        <span class="caption">Two-column wrap · long labels</span>
        <div style="width: 100%; max-width: 260px">
          <SegmentedControl
            stretch
            wrap
            label="Cockpit example"
            options={["Aegis", "Aegis/Advance Mk.2", "Daehan", "LHI"]}
            bind:value={wrapped}
          />
        </div>
        <span class="caption">Stretched to its container</span>
        <div style="width: 100%; max-width: 480px">
          <SegmentedControl
            stretch
            label="Burn, stretched"
            options={["B1", "B2", "B3"]}
            bind:value={stretched}
          />
        </div>
      </div>
    </section>

    <section>
      <h2>Switch</h2>
      <div class="example switch-examples">
        {#each ["void", "console", "options"] as surface}
          <div
            class:panel={surface === "options"}
            class="switch-example"
            data-surface={surface}
          >
            <span class="caption">{surface}</span>
            <Switch
              label="Ion stabilizers"
              hint="Assist turns and brake spin."
              bind:checked={stabilizers}
            />
            <Switch label="Linked engines" bind:checked={linkedEngines} />
            <span class="caption">Hangar · forced on</span>
            <Switch
              label="Ion stabilizers (forced on)"
              hint="Assist turns and brake spin."
              checked={true}
              disabled
            />
          </div>
        {/each}
      </div>
    </section>
  </section>
{/if}

<style>
.switch-examples {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
  align-items: start;
}
.switch-example {
  display: grid;
  align-items: center;
  gap: var(--spacing-sm);
  min-height: var(--control-min-height);
  padding: var(--spacing-sm);
  background: var(--color-void);
}
.switch-example[data-surface="console"] {
  background: var(--color-elev-1);
}
.switch-example[data-surface="options"] {
  background: transparent;
}
</style>
