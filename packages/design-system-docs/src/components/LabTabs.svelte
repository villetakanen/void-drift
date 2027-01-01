<script lang="ts">
import "./catalog.css";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import Tabs, { type TabItem } from "@void-drift/design-system/Tabs.svelte";
import { CHASSIS, SHIP_IDENTITY } from "@void-drift/mode-a";

let { label = "Tabs design system" }: { label?: string } = $props();

// The Tabs reference. Every example is the shared component over the ship
// catalog; all state is local to this page.
type ShipId = keyof typeof CHASSIS & keyof typeof SHIP_IDENTITY;
const fleet: ShipId[] = ["wasp", "scout", "fighter", "corvette-mk1", "fiddler"];
const three = fleet.slice(0, 3);
const four = fleet.slice(0, 4);

const slots = (id: ShipId) =>
  (id === "wasp" ? 1 : 2) + CHASSIS[id].hull + CHASSIS[id].aft;
const facts = (id: ShipId) => [
  `${slots(id)} slots`,
  `${CHASSIS[id].mass} mass`,
];
const factTabs = (ids: ShipId[]): TabItem[] =>
  ids.map((id) => ({
    id,
    label: SHIP_IDENTITY[id].shortName,
    facts: facts(id),
  }));
const plainTabs = (ids: ShipId[]): TabItem[] =>
  ids.map((id) => ({ id, label: SHIP_IDENTITY[id].shortName }));

let first = $state<string>("scout");
let plain = $state<string>("scout");
let detailed = $state<string>("scout");
let manual = $state<string>("wasp");
let narrow = $state<string>("wasp");
let stretched = $state<string>("fighter");
let lastAvailable = $state(false);

let compareTab = $state<string>("scout");
let compareSegmentedValue = $state("Plan");
let compareSwitch = $state(true);

const detailedTabs = $derived<TabItem[]>(
  four.map((id, index) => {
    const unavailable = index === four.length - 1 && !lastAvailable;
    return {
      id,
      label: SHIP_IDENTITY[id].shortName,
      facts: facts(id),
      unavailable,
    };
  }),
);
</script>

{#snippet shipPanel(tab: TabItem)}
  {@const id = tab.id as ShipId}
  <div class="ship-panel">
    <h3>{SHIP_IDENTITY[id].longName}</h3>
    <p>{SHIP_IDENTITY[id].trait}</p>
    <dl>
      <div>
        <dt>Mass</dt>
        <dd>{CHASSIS[id].mass}</dd>
      </div>
      <div>
        <dt>Base speed</dt>
        <dd>{CHASSIS[id].baseSpeed}</dd>
      </div>
      <div>
        <dt>Hull slots</dt>
        <dd>{CHASSIS[id].hull}</dd>
      </div>
      <div>
        <dt>Aft slots</dt>
        <dd>{CHASSIS[id].aft}</dd>
      </div>
    </dl>
  </div>
{/snippet}

<section class="catalog" aria-label={label}>
  <section>
    <h2>Tabs</h2>
    <div class="example" data-testid="tabs-default">
      <span class="caption"
        >Name and two facts · parts size to their content</span
      >
      <Tabs
        label="Ship"
        tabs={factTabs(four)}
        bind:value={first}
        panel={shipPanel}
      />
    </div>
  </section>

  <section>
    <h2>Tabs, SegmentedControl or Switch</h2>
    <div class="compare">
      <div class="example">
        <span class="caption">Tabs · which view am I looking at?</span>
        <Tabs
          label="Ship, comparison"
          tabs={plainTabs(three)}
          bind:value={compareTab}
        >
          {#snippet panel(tab)}
            <p class="note">
              Each tab owns a panel: {SHIP_IDENTITY[tab.id as ShipId].longName}.
            </p>
          {/snippet}
        </Tabs>
      </div>
      <div class="example">
        <span class="caption"
          >SegmentedControl · which value does this setting have?</span
        >
        <SegmentedControl
          label="Preview mode, comparison"
          options={["Plan", "View"]}
          bind:value={compareSegmentedValue}
        />
      </div>
      <div class="example">
        <span class="caption">Switch · is this setting on?</span>
        <label class="switch-row" for="tabs-compare-switch">
          <span>Ion stabilizers</span>
          <Switch id="tabs-compare-switch" bind:checked={compareSwitch} />
        </label>
      </div>
    </div>
  </section>

  <section>
    <h2>Facts and unavailable tabs</h2>
    <div class="example" data-testid="tabs-detailed">
      <label class="switch-row" for="tabs-last-available">
        <span>Fixture: last tab available</span>
        <Switch id="tabs-last-available" bind:checked={lastAvailable} />
      </label>
      <Tabs
        label="Ship, detailed"
        tabs={detailedTabs}
        bind:value={detailed}
        panel={shipPanel}
      />
    </div>
    <div class="example" data-testid="tabs-plain">
      <span class="caption">Without facts</span>
      <Tabs
        label="Ship, plain"
        tabs={plainTabs(four)}
        bind:value={plain}
        panel={shipPanel}
      />
    </div>
  </section>

  <section>
    <h2>Activation</h2>
    <div class="example" data-testid="tabs-manual">
      <span class="caption"
        >Manual activation · arrows, then Enter or Space</span
      >
      <Tabs
        label="Ship, manual activation"
        activation="manual"
        tabs={factTabs(four)}
        bind:value={manual}
        panel={shipPanel}
      />
    </div>
  </section>

  <section>
    <h2>Width and overflow</h2>
    <div class="example">
      <span class="caption">Five tabs in a 360px host · the row scrolls</span>
      <div class="narrow" data-testid="tabs-narrow">
        <Tabs
          label="Ship, narrow host"
          tabs={factTabs(fleet)}
          bind:value={narrow}
          panel={shipPanel}
        />
      </div>
      <span class="caption"
        >Stretched · name at the start, facts at the end</span
      >
      <div class="full" data-testid="tabs-stretch">
        <Tabs
          stretch
          label="Ship, stretched"
          tabs={factTabs(four)}
          bind:value={stretched}
          panel={shipPanel}
        />
      </div>
    </div>
  </section>
</section>

<style>
.compare {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--spacing-md);
  align-items: stretch;
}
.compare .example {
  align-content: start;
}
.note {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.switch-row {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
  min-height: var(--control-min-height);
  font-size: var(--font-size-label);
}
.narrow {
  width: 360px;
}
.full {
  width: 100%;
}
.ship-panel {
  display: grid;
  gap: var(--spacing-sm);
}
.ship-panel h3 {
  font-size: var(--font-size-lead);
}
.ship-panel p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-label);
}
.ship-panel dl {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-sm) var(--spacing-lg);
  margin: 0;
}
.ship-panel dt {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.ship-panel dd {
  margin: 0;
}
</style>
