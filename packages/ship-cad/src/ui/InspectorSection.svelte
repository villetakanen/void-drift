<script lang="ts">
import type { Snippet } from "svelte";

let {
  title,
  meta,
  children,
}: { title: string; meta?: Snippet; children: Snippet } = $props();
</script>
<section>
  <header>
    <h2>{title}</h2>
    {#if meta}
      {@render meta()}
    {/if}
  </header>
  <div class="body">{@render children()}</div>
</section>
<style>
section {
  border-bottom: 1px solid var(--color-border-subtle);
}
header {
  min-height: 28px;
  padding: 0 var(--spacing-md);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  border-bottom: 1px solid var(--color-border-faint);
}
h2 {
  margin: 0;
  font-size: var(--font-size-caption);
  text-transform: uppercase;
  letter-spacing: var(--tracking-eyebrow);
  color: var(--color-text-muted);
}
.body {
  padding: var(--spacing-sm) var(--spacing-md);
  display: grid;
  gap: var(--spacing-sm);
}
</style>
