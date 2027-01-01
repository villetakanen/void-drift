<script lang="ts">
import "./catalog.css";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { CHASSIS, SHIP_IDENTITY } from "@void-drift/mode-a";

const ships = ["wasp", "scout", "fighter", "corvette-mk1"] as const;
let detailed = $state("Fighter");
let availability = $state("Scout");
let two = $state("Fit all");
let three = $state("B1");
let stretched = $state("B2");
let wrapped = $state("Aegis/Advance Mk.2");
let zoom = $state("1×");
let stabilizers = $state(true);
let linkedEngines = $state(false);
let forcedOn = $state(true);

let { label = "Choices design system" }: { label?: string } = $props();
</script>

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
      <div style="width: 100%; max-width: 220px">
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
      <div class="switch-example">
        <span class="switch-example__copy"
          ><label class="switch-example__name" for="lab-stabilizers"
            >Ion stabilizers</label
          ><span class="switch-example__help" id="lab-stabilizers-help"
            >Assist turns and brake spin.</span
          ></span
        ><Switch
          id="lab-stabilizers"
          aria-describedby="lab-stabilizers-help"
          bind:checked={stabilizers}
        />
      </div>
      <label class="switch-example" for="lab-linkedEngines"
        ><span class="switch-example__copy"
          ><span class="switch-example__name">Linked engines</span
          ><span class="switch-example__help"
            >One input fires the aft engines.</span
          ></span
        ><Switch id="lab-linkedEngines" bind:checked={linkedEngines} /></label
      >
      <label class="switch-example" for="lab-forcedOn"
        ><span class="switch-example__copy"
          ><span class="switch-example__name">Forced on</span
          ><span class="switch-example__help"
            >Disabled, with its saved state visible.</span
          ></span
        ><Switch id="lab-forcedOn" bind:checked={forcedOn} disabled /></label
      >
    </div>
  </section>
</section>

<style>
.switch-examples {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
  align-items: start;
}
.switch-example {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  min-height: var(--control-min-height);
  padding: var(--spacing-sm);
  background: var(--color-void);
}
.switch-example__copy {
  display: grid;
  gap: var(--spacing-xs);
}
.switch-example__name {
  color: var(--color-text);
  font-size: var(--font-size-label);
}
.switch-example__help {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
</style>
