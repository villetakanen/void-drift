<script lang="ts">
import type { Snippet } from "svelte";

let {
  children,
  title,
  label,
  actions,
  footer,
  scroll = false,
  sheet,
}: {
  children: Snippet;
  title?: string;
  label?: string;
  actions?: Snippet;
  footer?: Snippet;
  scroll?: boolean;
  sheet?: Snippet;
} = $props();
</script>

<section class="pane" aria-label={label ?? title}>
  <div class="main">
    {#if title || actions}
      <header>
        {#if title}
          <h2>{title}</h2>
        {/if}
        {#if actions}
          <div class="actions">{@render actions()}</div>
        {/if}
      </header>
    {/if}
    <div class="body" class:scroll>{@render children()}</div>
    {#if footer}
      <footer>{@render footer()}</footer>
    {/if}
  </div>
  {#if sheet}
    {@render sheet()}
  {/if}
</section>

<style>
.pane {
  display: flex;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--color-elev-1);
}
.main {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
header {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  flex: 0 0 auto;
  min-width: 0;
  min-height: 36px;
  box-sizing: border-box;
  padding: 0 var(--spacing-md);
  border-bottom: 1px solid var(--color-border-subtle);
}
h2 {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: var(--font-size-label);
  font-weight: var(--font-weight-medium);
}
.actions {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  margin-inline-start: auto;
}
.body {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.body.scroll {
  overflow: auto;
}
footer {
  flex: 0 0 auto;
  min-width: 0;
  padding: var(--spacing-sm);
  border-top: 1px solid var(--color-border-subtle);
}
</style>
