<script lang="ts">
import type { Snippet } from "svelte";

let {
  children,
  toolbar,
  sheet,
}: {
  children: Snippet;
  toolbar?: Snippet;
  sheet?: Snippet;
} = $props();
</script>

<div class="workbench">
  {#if toolbar}
    <div class="toolbar">{@render toolbar()}</div>
  {/if}
  <div class="workspace">
    <div class="content">{@render children()}</div>
    {#if sheet}
      {@render sheet()}
    {/if}
  </div>
</div>

<style>
.workbench {
  display: flex;
  container-type: size;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--color-elev-1);
  color: var(--color-text);
  font: var(--font-size-body) / var(--line-height-ui) var(--font-family-ui);
}
.toolbar {
  flex: 0 0 auto;
  min-width: 0;
}
.workspace {
  display: flex;
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.content {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
</style>
