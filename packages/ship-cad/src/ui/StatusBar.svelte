<script lang="ts">
import type { Snippet } from "svelte";

let {
  leading,
  trailing,
  label = "Workspace status",
}: { leading?: Snippet; trailing?: Snippet; label?: string } = $props();
</script>
<section class="statusbar" aria-label={label}>
  <div class="group">
    {#if leading}
      {@render leading()}
    {/if}
  </div>
  <div class="group">
    {#if trailing}
      {@render trailing()}
    {/if}
  </div>
</section>
<style>
.statusbar {
  height: 26px;
  padding: 0 var(--spacing-md);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  background: var(--color-elev-1);
  border-top: 1px solid var(--color-border-subtle);
  font-family: var(--font-family-ui);
  font-size: var(--font-size-caption);
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  font-variant-numeric: tabular-nums;
}
.group {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
}
</style>
