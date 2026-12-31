<script lang="ts">
import NumberField from "@void-drift/design-system/NumberField.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import Workbench from "@void-drift/design-system/Workbench.svelte";
import WorkbenchPane from "@void-drift/design-system/WorkbenchPane.svelte";
import WorkbenchSplit from "@void-drift/design-system/WorkbenchSplit.svelte";

let { example }: { example: "peer" | "results" | "diagnostics" } = $props();
let gain = $state(45);
let view = $state("Orbit");
let thresholds = $state<Record<string, number>>({ A: 60, B: 60, C: 60 });
let selected = $state("A");
let sample = $state(1);
const tracks = ["A", "B", "C"];
const confidence: Record<string, number> = { A: 75, B: 50, C: 90 };
</script>

<div class="example">
  {#if example === "peer"}
    <Workbench>
      {#snippet toolbar()}
        <div class="bar">
          <span>Signal editor</span
          ><ToolButton label="Reset signal" onActivate={() => (gain = 45)}
            >Reset</ToolButton
          >
        </div>
      {/snippet}
      <WorkbenchSplit sizes="minmax(190px, 1fr) minmax(0, 1.4fr)">
        <WorkbenchPane title="Editor" scroll>
          <div class="content">
            <NumberField
              label="Gain"
              value={gain}
              unit="%"
              digits={0}
              oncommit={(value) => {
                if (value < 0 || value > 100) return "Use 0–100.";
                gain = value;
              }}
            />
            <p>Change gain to shape the signal beside the editor.</p>
          </div>
        </WorkbenchPane>
        <WorkbenchPane title="Signal">
          <div class="signal">
            <div class="signal-track">
              <div class="signal-line" style:width={`${gain}%`}></div>
            </div>
            <strong>{gain}%</strong><span>Output gain</span>
          </div>
        </WorkbenchPane>
      </WorkbenchSplit>
    </Workbench>
  {:else if example === "results"}
    <Workbench>
      <WorkbenchSplit
        direction="vertical"
        sizes="minmax(0, 1.2fr) minmax(0, 1fr)"
      >
        <WorkbenchPane label="Preview">
          <div class="preview">
            <span class="orbit-frame"
              ><span
                class="orbit"
                class:detail={view === "Detail"}
              ></span></span
            ><span>{view} view</span>
          </div>
          {#snippet sheet()}
            <SideSheet title="View" label="Preview settings" placement="docked">
              <SideSheetSection title="Framing"
                ><SegmentedControl
                  label="Preview framing"
                  options={["Orbit", "Detail"]}
                  bind:value={view}
                  stretch
                /></SideSheetSection
              >
            </SideSheet>
          {/snippet}
        </WorkbenchPane>
        <WorkbenchPane title="Results" scroll>
          {#snippet actions()}
            <ToolButton label="Add result" onActivate={() => (sample += 1)}
              >Add</ToolButton
            >
          {/snippet}
          {#snippet footer()}
            <span class="foot">{sample + 5} observations · {view} view</span>
          {/snippet}
          <div class="rows">
            {#each Array.from({ length: sample + 5 }, (_, i) => i + 1) as row}
              <div>
                <span>Observation {String(row).padStart(2, "0")}</span
                ><span>{(row * 1.24).toFixed(2)} u</span>
              </div>
            {/each}
          </div>
        </WorkbenchPane>
      </WorkbenchSplit>
    </Workbench>
  {:else}
    <Workbench>
      <WorkbenchSplit sizes="minmax(160px, 0.8fr) minmax(0, 1.5fr)">
        <WorkbenchPane title="Tracks" scroll>
          <div class="content">
            <SegmentedControl
              label="Selected track"
              options={tracks}
              bind:value={selected}
              stretch
            />
          </div>
        </WorkbenchPane>
        <WorkbenchSplit
          direction="vertical"
          sizes="minmax(0, 1fr) minmax(0, 1fr)"
        >
          <WorkbenchPane title="Targeting">
            <div class="diagnostic">
              <span class="crosshair">＋</span><strong>Track {selected}</strong
              ><span>Confidence {confidence[selected]}%</span>
            </div>
          </WorkbenchPane>
          <WorkbenchPane title="Diagnostics" scroll>
            <div class="content">
              <NumberField
                label="Confidence threshold"
                value={thresholds[selected]}
                unit="%"
                digits={0}
                oncommit={(value) => {
                  if (value < 0 || value > 100) return "Use 0–100.";
                  thresholds[selected] = value;
                }}
              />
              <p>
                Track {selected} ·
                {confidence[selected] >= thresholds[selected]
                  ? "Acquired"
                  : "Searching"}
              </p>
            </div>
          </WorkbenchPane>
        </WorkbenchSplit>
      </WorkbenchSplit>
    </Workbench>
  {/if}
</div>

<style>
.example {
  height: 360px;
  --side-sheet-width: 190px;
}
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  padding: var(--spacing-xs) var(--spacing-sm);
  border-bottom: 1px solid var(--color-border-subtle);
}
.content {
  display: grid;
  gap: var(--spacing-sm);
  padding: var(--spacing-md);
}
p,
.foot {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.signal,
.diagnostic,
.preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-sm);
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  background: var(--color-void);
}
.signal span,
.diagnostic span,
.preview span {
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.signal-track {
  width: 80%;
  height: 3px;
  background: var(--color-border-subtle);
}
.signal-line {
  height: 100%;
  background: var(--color-action);
}
.orbit-frame {
  display: grid;
  width: 120px;
  height: 120px;
  place-items: center;
}
.orbit {
  width: 84px;
  height: 84px;
  border: 1px solid var(--color-action);
  border-radius: 50%;
  transition: transform 150ms;
}
.orbit.detail {
  transform: scale(1.4);
}
.rows {
  padding: 0 var(--spacing-md);
}
.rows div {
  display: flex;
  justify-content: space-between;
  gap: var(--spacing-md);
  padding: var(--spacing-sm) 0;
  border-bottom: 1px solid var(--color-border-subtle);
}
.rows div span:last-child {
  color: var(--color-text-muted);
}
.diagnostic .crosshair {
  font-size: var(--font-size-heading);
  color: var(--color-action);
}
</style>
