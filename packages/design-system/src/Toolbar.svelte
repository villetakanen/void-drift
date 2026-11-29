<script module lang="ts">
export type ToolbarGroup = { id: string; items: readonly unknown[] };
</script>

<script lang="ts" generics="G extends ToolbarGroup">
import { type Snippet, setContext } from "svelte";

let {
  label,
  groups,
  group,
}: { label: string; groups: readonly G[]; group: Snippet<[G]> } = $props();
setContext("design-system-toolbar", true);
const visibleGroups = $derived(
  groups.filter((entry) => entry.items.length > 0),
);
</script>

<!-- biome-ignore lint/a11y/useSemanticElements: a visual grouping is not a form fieldset. -->
<div class="toolbar" role="group" aria-label={label}>
  {#each visibleGroups as entry (entry.id)}
    <div class="group">{@render group(entry)}</div>
  {/each}
</div>

<style>
.toolbar {
  display: flex;
  flex-direction: column;
  align-items: center;
  background: var(--color-elev-1);
  border-inline-end: 1px solid var(--color-border-subtle);
  position: relative;
  z-index: var(--layer-hud);
  flex-shrink: 0;
}
.group + .group {
  border-block-start: 1px solid var(--color-border-subtle);
}
</style>
