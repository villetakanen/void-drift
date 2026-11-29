<script lang="ts">
import type { Snippet } from "svelte";

let {
  stage,
  toolrail,
  inspector,
  statusbar,
  inspectorLabel = "Inspector",
}: {
  stage: Snippet;
  toolrail?: Snippet;
  inspector: Snippet;
  statusbar?: Snippet;
  inspectorLabel?: string;
} = $props();
</script>
<main class="workbench">
  <div class="row">
    {#if toolrail}
      {@render toolrail()}
    {/if}
    <div class="stage">{@render stage()}</div>
    <aside aria-label={inspectorLabel}>{@render inspector()}</aside>
  </div>
  {#if statusbar}
    {@render statusbar()}
  {/if}
</main>
<style>
.workbench {
  height: 100%;
  min-height: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  background: var(--color-void);
  --control-dense-height: 28px;
}
.row {
  display: flex;
  min-height: 0;
}
.stage {
  flex: 1;
  min-width: 0;
  min-height: 0;
  position: relative;
  overflow: hidden;
}
aside {
  width: var(--workbench-inspector-width, 296px);
  flex-shrink: 0;
  background: var(--color-elev-1);
  border-left: 1px solid var(--color-border-subtle);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}
</style>
