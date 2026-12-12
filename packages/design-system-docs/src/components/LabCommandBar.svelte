<script lang="ts">
import CommandBar from "@void-drift/design-system/CommandBar.svelte";

let heading = $state(0);
const commands = $derived([
  {
    id: "rotate",
    label: "Rotate clockwise",
    available: true,
    onActivate: () => (heading = (heading + 90) % 360),
  },
  {
    id: "reset",
    label: "Reset heading",
    available: heading !== 0,
    onActivate: () => (heading = 0),
  },
]);
</script>

<div class="example">
  <CommandBar label="Heading commands" {commands}>
    {#snippet icon(id)}
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        aria-hidden="true"
      >
        {#if id === "rotate"}
          <path d="M13 3v4H9 M13 7a5 5 0 1 0-1 5" />
        {:else}
          <path d="M3 3v4h4 M3 7a5 5 0 1 1 1 5" />
        {/if}
      </svg>
    {/snippet}
  </CommandBar>

  <output aria-label="Heading preview">
    <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
      <path
        d="M12 2 20 21 12 17 4 21Z"
        fill="currentColor"
        transform={`rotate(${heading} 12 12)`}
      />
    </svg>
    {heading}°
  </output>
</div>

<style>
.example,
output {
  display: flex;
  align-items: center;
}
.example {
  gap: var(--spacing-lg);
  padding: var(--spacing-lg);
}
output {
  gap: var(--spacing-sm);
  min-inline-size: 8ch;
  font-variant-numeric: tabular-nums;
}
</style>
