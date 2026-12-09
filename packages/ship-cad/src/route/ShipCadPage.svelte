<script lang="ts">
import { developmentSiteLinks } from "@void-drift/design-system/development-sites";
import PageHeader from "@void-drift/design-system/PageHeader.svelte";
import ShipCadEditor from "../editor/ShipCadEditor.svelte";
import type { CockpitPart } from "../lib/model-schema";

let {
  cockpits,
  draftEnabled,
}: { cockpits: CockpitPart[]; draftEnabled: boolean } = $props();
let editor: ShipCadEditor;
</script>

<div class="site-header">
  <PageHeader
    title="ShipCAD"
    navigationLabel="Development sites"
    links={developmentSiteLinks("/lab/ship-cad")}
  >
    {#snippet actions()}
      <button
        type="button"
        class="btn btn-normal"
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
</style>
