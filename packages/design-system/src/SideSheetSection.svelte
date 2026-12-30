<script lang="ts">
import type { Snippet } from "svelte";

let {
  title,
  titleId,
  meta,
  children,
  collapsible = false,
}: {
  title: string;
  titleId?: string;
  meta?: Snippet;
  children: Snippet;
  collapsible?: boolean;
} = $props();

let expanded = $state(false);
</script>
<section>
  <header>
    <h3 id={titleId}>
      {#if collapsible}
        <button
          type="button"
          aria-expanded={expanded}
          onclick={() => (expanded = !expanded)}
        >
          <span aria-hidden="true">{expanded ? "▾" : "▸"}</span> {title}
        </button>
      {:else}
        {title}
      {/if}
    </h3>
    {#if meta}
      {@render meta()}
    {/if}
  </header>
  <div class="body" hidden={collapsible && !expanded}>{@render children()}</div>
</section>
<style>
section {
  margin: 0;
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
h3 {
  margin: 0;
  font-size: var(--font-size-caption);
  text-transform: uppercase;
  letter-spacing: var(--tracking-eyebrow);
  color: var(--color-text-muted);
}
button {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-transform: inherit;
  letter-spacing: inherit;
  cursor: pointer;
}
button:focus-visible {
  outline: 2px solid var(--color-action);
  outline-offset: 2px;
}
.body {
  padding: var(--spacing-sm) var(--spacing-md);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--spacing-sm);
}
.body[hidden] {
  display: none;
}
</style>
