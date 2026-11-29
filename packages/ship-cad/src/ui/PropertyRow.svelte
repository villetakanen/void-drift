<script lang="ts">
import type { Snippet } from "svelte";

let {
  label,
  value,
  children,
}: { label: string; value?: string; children?: Snippet } = $props();
</script>
<div class="row">
  <span class="label">{label}</span
  ><span class="value"
    >{#if children}
      {@render children()}
    {:else}
      {value}
    {/if}</span
  >
</div>
<style>
.row {
  display: flex;
  justify-content: space-between;
  gap: var(--spacing-sm);
  font-size: var(--font-size-caption);
  font-family: var(--font-family-ui);
  font-variant-numeric: tabular-nums;
}
.label {
  color: var(--color-text-muted);
}
.value {
  color: var(--color-text);
  text-align: right;
}
</style>
