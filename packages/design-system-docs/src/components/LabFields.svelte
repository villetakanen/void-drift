<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import NumberField from "@void-drift/design-system/NumberField.svelte";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SelectField from "@void-drift/design-system/SelectField.svelte";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import InstrumentWorkbench from "./InstrumentWorkbench.svelte";

const options = [
  {
    value: "orbit",
    label: "Orbit — survey around the outer navigation beacon",
  },
  { value: "drift", label: "Drift — straight trajectory" },
  {
    value: "approach",
    label: "Approach — restricted navigation corridor",
    disabled: true,
  },
];
let route = $state("orbit");
let distance = $state(12);
const digits = 4;
let view = $state("Plan");
let resetVersion = $state(0);
const angle = $derived((distance / 64) * Math.PI);
const markerX = $derived(
  route === "orbit" ? 200 + 112 * Math.cos(angle) : 200 + distance * 2,
);
const markerY = $derived(
  route === "orbit"
    ? 100 - (view === "Plan" ? 64 : 24) * Math.sin(angle)
    : view === "Side"
      ? 100 - (distance * 25) / 64
      : 100,
);
function commitDistance(next: number) {
  if (next < -64 || next > 64)
    return `Out of range. Offset stays at ${distance} u.`;
  if (Number(next.toFixed(digits)) !== next)
    return `Use at most ${digits} decimal places.`;
  distance = next;
}
function reset() {
  route = "drift";
  distance = 0;
  resetVersion += 1;
}
</script>

<div class="instrument-host">
  <InstrumentWorkbench>
    <Instrument>
      {#snippet activity()}
        <div class="scene">
          <svg
            viewBox="0 0 400 200"
            role="img"
            aria-label={`${route} ${view.toLowerCase()} preview at ${distance} units`}
          >
            <line class="axis" x1="40" y1="100" x2="360" y2="100" />
            {#if route === "orbit"}
              <ellipse
                class="trajectory"
                cx="200"
                cy="100"
                rx="112"
                ry={view === "Plan" ? 64 : 24}
              />
            {:else}
              <line
                class="trajectory"
                x1="72"
                y1={view === "Side" ? 125 : 100}
                x2="328"
                y2={view === "Side" ? 75 : 100}
              />
              {#if view === "Side"}
                <line class="horizon" x1="40" y1="142" x2="360" y2="142" />
              {/if}
            {/if}
            <rect
              class="beacon"
              x="196"
              y="96"
              width="8"
              height="8"
              transform="rotate(45 200 100)"
            />
            <circle class="marker" cx={markerX} cy={markerY} r="5" />
          </svg>
          <div class="scene-label">
            <span>Navigation preview</span>
            <strong
              >{route === "orbit" ? "Orbit" : "Drift"}
              / {view} view</strong
            >
          </div>
        </div>
      {/snippet}
      {#snippet controls()}
        <div class="controls">
          <ToolButton label="Reset preset" onActivate={reset}>Reset</ToolButton>
          <div class="readout">
            <span>Offset</span>
            <strong>{distance.toFixed(digits)} <small>u</small></strong>
          </div>
        </div>
      {/snippet}
      {#snippet sheet()}
        <SideSheet title="Navigation" label="Navigation settings">
          <SideSheetSection title="Route">
            <SelectField
              label="Trajectory"
              hint="Long names stay in one row. Restricted routes remain visible."
              {options}
              bind:value={route}
            />
            <div class="choice">
              <span>View</span>
              <SegmentedControl
                label="View"
                options={["Plan", "Side"]}
                bind:value={view}
                stretch
              />
            </div>
          </SideSheetSection>
          <SideSheetSection title="Offset">
            {#key resetVersion}
              <NumberField
                label="Exact offset"
                hint="Enter a value from -64 to 64."
                unit="u"
                value={distance}
                {digits}
                oncommit={commitDistance}
              />
            {/key}
            <RingSlider
              label="Adjust offset"
              unit="u"
              min={-64}
              max={64}
              {digits}
              bind:value={distance}
            />
          </SideSheetSection>
          <SideSheetSection title="Unavailable">
            <SelectField
              label="Locked route"
              hint="This field is disabled."
              {options}
              value="orbit"
              disabled
            />
            <NumberField
              label="Locked offset"
              hint="This field is disabled."
              unit="u"
              value={-4.5}
              oncommit={() => {}}
              disabled
            />
          </SideSheetSection>
        </SideSheet>
      {/snippet}
    </Instrument>
  </InstrumentWorkbench>
</div>

<style>
.instrument-host {
  width: 100%;
  --side-sheet-width: 260px;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm);
  background: var(--color-elev-1);
}
.scene {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--color-void);
}
.scene svg {
  display: block;
  width: 100%;
  height: 100%;
}
.scene-label {
  position: absolute;
  top: var(--spacing-md);
  left: var(--spacing-md);
  right: var(--spacing-md);
  display: grid;
  gap: var(--spacing-xs);
  color: var(--color-text-muted);
  font: var(--font-size-caption) var(--font-family-ui);
  pointer-events: none;
}
.scene-label strong {
  color: var(--color-text);
  font-size: var(--font-size-label);
}
.axis,
.horizon {
  stroke: var(--color-border-subtle);
  stroke-width: 1;
}
.trajectory {
  fill: none;
  stroke: var(--color-border);
  stroke-width: 1.5;
}
.beacon {
  fill: var(--color-void);
  stroke: var(--color-text-muted);
}
.marker {
  fill: var(--color-action);
}
.readout {
  display: flex;
  align-items: baseline;
  gap: var(--spacing-sm);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.readout strong {
  color: var(--color-text);
  font-size: var(--font-size-label);
  white-space: nowrap;
}
.readout small {
  font-size: var(--font-size-caption);
}
.choice > span {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.choice {
  display: grid;
  gap: var(--spacing-xs);
}
</style>
