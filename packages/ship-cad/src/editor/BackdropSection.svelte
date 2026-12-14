<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { REFERENCE_IMAGE_ACCEPT } from "../lib/reference-image";
import type {
  BackdropState,
  LayerPlacement,
  ReferenceSource,
} from "./backdrop-state.svelte";

let { backdrop }: { backdrop: BackdropState } = $props();
const id = $props.id();
const placementLabels: Record<LayerPlacement, string> = {
  off: "Off",
  under: "Under",
  over: "Over",
};
const placementOptions = Object.values(placementLabels);
const layers = [
  { key: "grid", label: "Grid" },
  { key: "guides", label: "Guides" },
] as const;

const sourceLabels: Record<ReferenceSource, string> = {
  wasp: "Wasp",
  scout: "Scout",
  "fighter-mk2": "Fighter Mk.2",
  upload: "Uploaded image",
};
const sourceOptions = Object.values(sourceLabels);
function selectSource(label: string) {
  const source = (Object.keys(sourceLabels) as ReferenceSource[]).find(
    (key) => sourceLabels[key] === label,
  );
  if (source) backdrop.selectSource(source);
}

// Native radios do not emit change when the already-selected source is chosen.
function reselectSource(event: MouseEvent) {
  if (
    event.target instanceof HTMLInputElement &&
    event.target.value === sourceLabels[backdrop.source]
  )
    selectSource(event.target.value);
}

function choose(event: Event & { currentTarget: HTMLInputElement }) {
  const file = event.currentTarget.files?.[0];
  // Clear the input so choosing the same file again fires change.
  event.currentTarget.value = "";
  if (file) void backdrop.choose(file);
}
</script>

<SideSheetSection title="Guides">
  {#each layers as { key, label } (key)}
    <div class="placement">
      <span>{label}</span>
      <SegmentedControl
        {label}
        options={placementOptions}
        stretch
        bind:value={
          () => placementLabels[backdrop[key]],
          (value) => {
  backdrop[key] = value.toLowerCase() as LayerPlacement;
}
        }
      />
    </div>
  {/each}
  <label class="row" for={`${id}-slot`}>
    <span>Slot</span>
    <Switch id={`${id}-slot`} bind:checked={backdrop.slot} />
  </label>
</SideSheetSection>

<SideSheetSection title="Reference">
  <div class="placement">
    <span>Reference</span>
    <SegmentedControl
      label="Reference"
      options={placementOptions}
      stretch
      bind:value={
        () => placementLabels[backdrop.reference],
        (value) => {
  backdrop.reference = value.toLowerCase() as LayerPlacement;
}
      }
    />
  </div>
  <!-- svelte-ignore a11y_click_events_have_key_events a11y_no_static_element_interactions (native radios also dispatch click on keyboard activation) -->
  <div class="placement" onclickcapture={reselectSource}>
    <span>Source</span>
    <SegmentedControl
      label="Source"
      options={sourceOptions}
      disabledOptions={backdrop.image ? [] : [sourceLabels.upload]}
      stretch
      wrap
      bind:value={() => sourceLabels[backdrop.source], selectSource}
    />
  </div>
  <div class="file">
    <label for={`${id}-file`}>Choose image</label>
    <input
      id={`${id}-file`}
      type="file"
      accept={REFERENCE_IMAGE_ACCEPT}
      aria-describedby={`${id}-error`}
      onchange={choose}
    >
    <p class="error" id={`${id}-error`} role="status" aria-live="polite">
      {backdrop.error}
    </p>
  </div>
  <RingSlider
    label="Reference zoom"
    min={5}
    max={400}
    step={1}
    unit="%"
    bind:value={backdrop.referenceZoom}
  />
  <label class="row" for={`${id}-sky`}>
    <span>Practice sky</span>
    <Switch id={`${id}-sky`} bind:checked={backdrop.sky} />
  </label>
</SideSheetSection>

<style>
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  color: var(--color-text);
  font-size: var(--font-size-label);
  cursor: pointer;
}
.placement,
.file {
  display: grid;
  gap: var(--spacing-xs);
}
.placement > span,
.file label {
  color: var(--color-text);
  font-size: var(--font-size-label);
}
.file input {
  max-width: 100%;
  color: var(--color-text-muted);
  font: inherit;
  font-size: var(--font-size-caption);
}
.file input:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: 2px;
}
.error {
  margin: 0;
  color: var(--color-alert);
  font-size: var(--font-size-caption);
}
</style>
