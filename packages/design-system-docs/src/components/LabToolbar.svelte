<script lang="ts">
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import Toolbar from "@void-drift/design-system/Toolbar.svelte";
import ToolRail from "@void-drift/design-system/ToolRail.svelte";
import ToolToggle from "@void-drift/design-system/ToolToggle.svelte";
import ToolToggleRail from "@void-drift/design-system/ToolToggleRail.svelte";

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
    id: "focus",
    label: "Focus",
    items: [
      { id: "near", label: "Near" },
      { id: "far", label: "Far" },
    ],
  },
  {
    id: "previews",
    label: "Zoom previews",
    items: [
      { id: "1x", label: "1x" },
      { id: "2x", label: "2x" },
      { id: "4x", label: "4x" },
      { id: "8x", label: "8x", disabled: true },
      { id: "16x", label: "16x" },
    ],
  },
] as const;
let selection = $state<string>("point");
let focus = $state<string>("near");
let previews = $state<string[]>(["1x", "4x"]);
let guides = $state(false);
let zoom = $state(1);
const status = $derived(
  `Selection: ${selection} · Focus: ${focus} · Zoom previews: ${previews.length ? previews.join(", ") : "none"} · Guides: ${guides ? "on" : "off"}`,
);
</script>

<div class="demo">
  <Toolbar label="Example tools" {groups}>
    {#snippet group(entry)}
      {#if entry.id === "previews"}
        <ToolToggleRail
          items={entry.items}
          label={entry.label}
          pressed={previews}
          onToggle={(id, next) => {
            previews = next
              ? [...previews, id]
              : previews.filter((value) => value !== id);
          }}
        >
          {#snippet icon(item)}
            <span class="glyph" aria-hidden="true">{item.label}</span>
          {/snippet}
        </ToolToggleRail>
      {:else}
        <ToolRail
          items={entry.items}
          label={entry.label}
          value={entry.id === "selection" ? selection : focus}
          onActivate={(id) => {
            if (entry.id === "selection") selection = id;
            else focus = id;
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
      {/if}
    {/snippet}
  </Toolbar>
  <div class="demo-content">
    <ToolToggle
      label="Guides"
      pressed={guides}
      onToggle={(value) => (guides = value)}
    />
    <fieldset aria-label="Example zoom commands" class="commands">
      <ToolButton
        label="Zoom out"
        disabled={zoom <= 1}
        onActivate={() => zoom--}
      />
      <ToolButton
        label="Zoom in"
        disabled={zoom >= 4}
        onActivate={() => zoom++}
      />
    </fieldset>
    <p>Zoom: {zoom}x</p>
    <p aria-live="polite">
      {status}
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
.commands {
  padding: 0;
  margin: 0;
  border: 0;
  display: flex;
  gap: var(--spacing-xs);
}
.glyph {
  font-size: 0.625rem;
  line-height: 1;
  letter-spacing: -0.04em;
}
.demo-content p {
  margin: 0;
}
</style>
