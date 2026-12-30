<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import SideSheetDock from "@void-drift/design-system/SideSheetDock.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import ToolToggle from "@void-drift/design-system/ToolToggle.svelte";

let { dock = false }: { dock?: boolean } = $props();
let placement = $state("Docked");
let width = $state(0);
const uid = $props.id();
let scale = $state(40);
let view = $state("Plan");
let grid = $state(true);
let guides = $state(false);
let draft = $state("12.");
let edits = $state(0);
</script>
{#if !dock}
  <div class="placement">
    <SegmentedControl
      label="Sheet placement"
      options={["Docked", "Overlay"]}
      bind:value={placement}
    />
    <span>Workspace width {width} px</span>
  </div>
{/if}
<div class="workbench" class:dock>
  <div class="workspace" bind:clientWidth={width}>
    <strong>Workspace</strong>
    <p>View: {view} · Scale: {scale} · Edits: {edits}</p>
    <button type="button" onclick={() => edits++}>Edit workspace</button>
  </div>
  {#snippet geometry()}
    <SideSheetSection title="Geometry">
      {#snippet meta()}
        <span class="meta">Shape</span>
      {/snippet}
      <RingSlider label="Scale" min={0} max={100} step={1} bind:value={scale} />
      <label class="field"
        >Draft width <input type="text" bind:value={draft}></label
      >
    </SideSheetSection>
    <SideSheetSection title="View" collapsible={!dock}>
      <SegmentedControl
        label="View"
        options={["Plan", "Side"]}
        bind:value={view}
        stretch
      />
      <div class="row">
        <label for={`${uid}-grid`}>Grid</label>
        <Switch id={`${uid}-grid`} bind:checked={grid} />
      </div>
      <ToolToggle
        label="Guides"
        pressed={guides}
        onToggle={(next) => (guides = next)}
      />
      <label class="field"
        >Notes <input type="text" placeholder="Last control"></label
      >
    </SideSheetSection>
  {/snippet}
  {#snippet layers()}
    <SideSheetSection title="Visibility">
      <div class="row">
        <label for={`${uid}-layer`}>Grid layer</label>
        <Switch id={`${uid}-layer`} bind:checked={grid} />
      </div>
    </SideSheetSection>
    <SideSheetSection title="Order"
      ><p>Geometry above background</p></SideSheetSection
    >
  {/snippet}
  {#snippet tools()}
    <SideSheetSection title="Tool">
      <p>Adjust the active tool.</p>
    </SideSheetSection>
  {/snippet}
  {#if dock}
    <SideSheetDock
      sheets={[
        {
          id: "tools",
          title: "Tool options",
          label: "Tool options",
          content: tools,
        },
        {
          id: "layers",
          title: "Layers",
          label: "Layer settings",
          content: layers,
        },
        {
          id: "geometry",
          title: "Geometry",
          label: "Geometry settings",
          content: geometry,
        },
      ]}
    />
  {:else}
    <SideSheet
      title="Geometry"
      label="Geometry settings"
      placement={placement === "Docked" ? "docked" : "overlay"}
    >
      {@render geometry()}
    </SideSheet>
  {/if}
</div>
<style>
.placement {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
  padding: var(--spacing-sm);
  color: var(--color-text);
  font: var(--font-size-label) var(--font-family-ui);
}
.workbench.dock {
  --side-sheet-width: 260px;
}
.workbench {
  position: relative;
  container-type: size;
  display: flex;
  height: 360px;
  min-width: 0;
  background: var(--color-void);
  color: var(--color-text);
  font: var(--font-size-caption) var(--font-family-ui);
}
.workspace {
  flex: 1;
  min-width: 0;
  padding: var(--spacing-md);
  background: var(--color-elev-2);
}
p {
  margin: var(--spacing-sm) 0;
}
.workspace button,
input {
  font: inherit;
  color: var(--color-text);
  background: var(--color-void);
  border: 1px solid var(--color-border);
  padding: var(--spacing-sm);
}
.workspace button {
  cursor: pointer;
}
.field {
  display: grid;
  gap: var(--spacing-xs);
}
input {
  min-width: 0;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.meta {
  color: var(--color-text-muted);
}
</style>
