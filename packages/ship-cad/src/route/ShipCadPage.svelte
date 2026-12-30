<script lang="ts">
import { developmentSiteLinks } from "@void-drift/design-system/development-sites";
import PageHeader from "@void-drift/design-system/PageHeader.svelte";
import ShipCadEditor from "../editor/ShipCadEditor.svelte";
import type { CockpitPart } from "../lib/model-schema";

let {
  cockpits,
  draftEnabled,
}: { cockpits: CockpitPart[]; draftEnabled: boolean } = $props();
let editor: ShipCadEditor = $state();
</script>

<div class="site-header">
  <PageHeader
    title="ShipCAD"
    navigationLabel="Development sites"
    links={developmentSiteLinks("/lab/ship-cad")}
  >
    {#snippet actions()}
      {#each ["undo", "redo"] as command}
        {@const action = command as "undo" | "redo"}
        {@const name = action === "undo" ? "Undo" : "Redo"}
        {@const label = editor?.historyLabel(action)}
        <span class="history-control">
          <button
            type="button"
            class="btn btn-normal"
            disabled={!label}
            aria-label={label ? `${name} ${label}` : name}
            onclick={() => editor.runHistory(action)}
          >
            {name}
          </button>
          {#if label}
            <span class="history-tooltip" aria-hidden="true"
              >{name} {label}</span
            >
          {/if}
        </span>
      {/each}
      <button
        type="button"
        class="btn btn-normal download"
        onclick={() => editor.downloadMaster()}
      >
        Download SVG
      </button>
    {/snippet}
  </PageHeader>
</div>
<ShipCadEditor bind:this={editor} {cockpits} {draftEnabled} />

<style>
.site-header {
  padding: var(--spacing-xs) var(--spacing-md);
  background: var(--color-elev-1);
  border-bottom: 1px solid var(--color-border-subtle);
}
.site-header :global(.trailing),
.site-header :global(.actions) {
  flex: 1;
}
.download {
  margin-inline-start: auto;
}
.history-control {
  position: relative;
}
.history-tooltip {
  display: none;
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 10;
  white-space: nowrap;
  padding: var(--spacing-xs);
  color: var(--color-text);
  background: var(--color-elev-1);
  border: 1px solid var(--color-border-subtle);
}
.history-control:hover .history-tooltip,
.history-control:focus-within .history-tooltip {
  display: block;
}
</style>
