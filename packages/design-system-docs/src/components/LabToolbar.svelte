<script lang="ts">
import Toolbar from "@void-drift/design-system/Toolbar.svelte";
import ToolRail from "@void-drift/design-system/ToolRail.svelte";
import ToolToggle from "@void-drift/design-system/ToolToggle.svelte";

const groups = [
  {
    id: "selection",
    label: "Selection",
    items: [
      { id: "point", label: "Point", shortcut: "P" },
      { id: "line", label: "Line", shortcut: "L", disabled: true },
      { id: "area", label: "Area", shortcut: "A" },
    ],
  },
  {
    id: "zoom",
    label: "Zoom",
    items: [
      { id: "near", label: "Near" },
      { id: "far", label: "Far" },
    ],
  },
] as const;
let selection = $state<string>("point");
let zoom = $state<string>("near");
let guides = $state(false);
</script>

<div class="demo">
  <Toolbar label="Example tools" {groups}>
    {#snippet group(entry)}
      <ToolRail
        items={entry.items}
        label={entry.label}
        value={entry.id === "selection" ? selection : zoom}
        onActivate={(id) => {
          if (entry.id === "selection") selection = id;
          else zoom = id;
        }}
      >
        {#snippet icon(item)}
          <span aria-hidden="true"
            >{item.id === "point"
              ? "•"
              : item.id === "line"
                ? "╱"
                : item.id === "area"
                  ? "□"
                  : item.id === "near"
                    ? "+"
                    : "−"}</span
          >
        {/snippet}
      </ToolRail>
    {/snippet}
  </Toolbar>
  <div class="demo-content">
    <ToolToggle
      label="Guides"
      pressed={guides}
      onToggle={(value) => (guides = value)}
    />
    <p aria-live="polite">
      Selection: {selection} · Zoom: {zoom} · Guides: {guides ? "on" : "off"}
    </p>
  </div>
</div>

<style>
.demo {
  display: flex;
  align-items: flex-start;
  gap: var(--spacing-xl);
}
.demo-content {
  display: grid;
  justify-items: start;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm);
}
.demo-content p {
  margin: 0;
}
</style>
