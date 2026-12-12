<script lang="ts">
import SideSheet from "@void-drift/design-system/SideSheet.svelte";
import SideSheetList from "@void-drift/design-system/SideSheetList.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";

const titleId = $props.id();
let canopyName = $state("Canopy");
const entries = $derived([
  { id: "hull", label: "1. Hull", trailing: "Ready" },
  {
    id: "canopy",
    label: `2. ${canopyName}`,
    editable: true,
    editableName: canopyName,
    trailing: "Ready",
  },
  { id: "decals", label: "3. Decals", trailing: "Locked", disabled: true },
]);
let selectedIds = $state(["hull"]);
let reportedId = $state<string>();

function selectReady() {
  selectedIds = entries
    .filter((row) => row.trailing === "Ready")
    .map((row) => row.id);
}

function applySelection() {
  if (reportedId !== undefined) selectedIds = [reportedId];
}

function rename(id: string, text: string) {
  const name = text.trim();
  if (id === "canopy" && name) canopyName = name;
}
</script>

<SideSheet title="Layers" label="Layer settings">
  <SideSheetSection title="Surface layers" {titleId}>
    {#snippet meta()}
      <ToolButton label="Select ready" onActivate={selectReady} />
    {/snippet}
    <SideSheetList
      labelledby={titleId}
      {entries}
      {selectedIds}
      onactivate={(id) => (reportedId = id)}
      renameMaxLength={32}
      onrename={rename}
    />
    <output>Reported ID: {reportedId ?? "—"}</output>
    <ToolButton
      label="Apply selection"
      disabled={reportedId === undefined}
      onActivate={applySelection}
    />
  </SideSheetSection>
</SideSheet>
