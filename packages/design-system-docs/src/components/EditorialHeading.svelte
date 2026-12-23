<script lang="ts">
import CommandBar from "@void-drift/design-system/CommandBar.svelte";

let heading = $state(0);
const bearings = ["North", "East", "South", "West"];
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

<div class="example" data-specimen="">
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
  <table>
    <thead>
      <tr>
        <th scope="col">Heading</th>
        <th scope="col">Bearing</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>{heading}°</td>
        <td>{bearings[heading / 90]}</td>
      </tr>
    </tbody>
  </table>
</div>

<style>
.example {
  display: flex;
  align-items: center;
  gap: var(--spacing-lg);
  padding: var(--spacing-lg);
}
table {
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}
th,
td {
  padding: var(--spacing-xs) var(--spacing-sm);
  text-align: left;
}
th {
  color: var(--color-text-muted);
}
</style>
