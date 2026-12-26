<script lang="ts">
import Instrument from "@void-drift/design-system/Instrument.svelte";
import InstrumentBand from "@void-drift/design-system/InstrumentBand.svelte";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import ToolToggle from "@void-drift/design-system/ToolToggle.svelte";

let {
  band = false,
  placement = "docked",
}: { band?: boolean; placement?: "docked" | "overlay" } = $props();
let phase = $state(38);
let spread = $state(55);
let trails = $state(true);
let glow = $state(35);
let markerSize = $state(5);
let companionOpacity = $state(32);
const x = $derived(500 + 285 * Math.cos((phase / 100) * Math.PI * 2));
const y = $derived(300 + 150 * Math.sin((phase / 100) * Math.PI * 2));
</script>

{#snippet instrument()}
  <Instrument>
    {#snippet activity()}
      <div class="scene">
        <svg
          viewBox="0 0 1000 600"
          role="img"
          aria-label={`Orbital position ${phase} percent`}
        >
          <defs>
            <radialGradient id="glow-{band}-{placement}">
              <stop
                stop-color="var(--color-action)"
                stop-opacity={glow / 100}
              />
              <stop
                offset="1"
                stop-color="var(--color-action)"
                stop-opacity="0"
              />
            </radialGradient>
            <linearGradient id="orbit-{band}-{placement}">
              <stop stop-color="var(--color-action)" />
              <stop
                offset="1"
                stop-color="var(--color-grid)"
                stop-opacity=".25"
              />
            </linearGradient>
          </defs>
          <rect width="1000" height="600" fill="var(--color-void)" />
          <circle
            cx="510"
            cy="300"
            r="250"
            fill="url(#glow-{band}-{placement})"
          />
          <g fill="var(--color-text)" opacity=".55">
            <circle cx="100" cy="100" r="2" />
            <circle cx="192" cy="435" r="1.5" />
            <circle cx="340" cy="88" r="1" />
            <circle cx="792" cy="120" r="2" />
            <circle cx="900" cy="413" r="1.5" />
            <circle cx="725" cy="510" r="1" />
            <circle cx="86" cy="340" r="1" />
            <circle cx="930" cy="230" r="1" />
          </g>
          <g fill="none" stroke="url(#orbit-{band}-{placement})">
            <ellipse cx="500" cy="300" rx="285" ry="150" stroke-width="2" />
            {#if trails}
              <ellipse
                cx="500"
                cy="300"
                rx={285 + spread}
                ry={150 + spread * 0.45}
                opacity={companionOpacity / 100}
              />
              <ellipse
                cx="500"
                cy="300"
                rx={285 - spread}
                ry={150 - spread * 0.45}
                opacity={companionOpacity / 100}
              />
            {/if}
          </g>
          <circle
            cx="500"
            cy="300"
            r="38"
            fill="var(--color-action)"
            opacity=".12"
          />
          <circle cx="500" cy="300" r="19" fill="var(--color-text)" />
          <circle
            cx={x}
            cy={y}
            r="15"
            fill="var(--color-action)"
            opacity=".18"
          />
          <circle cx={x} cy={y} r={markerSize} fill="var(--color-text)" />
        </svg>
        <div class="scene-label">
          <span>ORBIT STUDY / 01</span>
          <strong>Follow the path</strong>
        </div>
      </div>
    {/snippet}
    {#snippet controls()}
      <div class="controls">
        <ToolButton
          label="Advance position"
          onActivate={() => (phase = (phase + 10) % 100)}
          >Advance +10</ToolButton
        >
        <ToolButton label="Reset position" onActivate={() => (phase = 38)}
          >Reset</ToolButton
        >
        <span>Position {phase}%</span>
      </div>
    {/snippet}
    {#snippet sheet()}
      <SideSheet title="Orbit" label="Orbit settings" {placement}>
        <SideSheetSection title="Primary settings">
          <RingSlider
            label="Position"
            min={0}
            max={100}
            step={1}
            bind:value={phase}
            unit="%"
          />
          <RingSlider
            label="Spread"
            min={10}
            max={90}
            step={1}
            bind:value={spread}
          />
          <ToolToggle
            label="Show companion paths"
            pressed={trails}
            onToggle={(value) => (trails = value)}
          />
        </SideSheetSection>
        <SideSheetSection title="Supplementary defaults" collapsible>
          <RingSlider
            label="Glow"
            min={0}
            max={100}
            step={1}
            bind:value={glow}
            unit="%"
          />
          <RingSlider
            label="Marker size"
            min={2}
            max={20}
            step={1}
            bind:value={markerSize}
          />
          <RingSlider
            label="Companion opacity"
            min={0}
            max={100}
            step={1}
            bind:value={companionOpacity}
            unit="%"
          />
        </SideSheetSection>
      </SideSheet>
    {/snippet}
  </Instrument>
{/snippet}

{#if band}
  <InstrumentBand>{@render instrument()}</InstrumentBand>
{:else}
  <div class="workbench">{@render instrument()}</div>
{/if}

<style>
.workbench {
  width: 100%;
  height: 480px;
  min-width: 500px;
  min-height: 260px;
  max-width: 100%;
  resize: both;
  overflow: auto;
  border: 1px solid var(--color-border-subtle);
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
  letter-spacing: 0.08em;
  pointer-events: none;
}
.scene-label strong {
  color: var(--color-text);
  font-size: var(--font-size-label);
  letter-spacing: 0;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm);
  background: var(--color-elev-1);
  color: var(--color-text-muted);
  font: var(--font-size-caption) var(--font-family-ui);
}
</style>
