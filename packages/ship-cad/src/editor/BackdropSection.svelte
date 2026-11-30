<script lang="ts">
import SideSheetSection from "@void-drift/design-system/SideSheetSection.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";
import { REFERENCE_IMAGE_ACCEPT } from "../lib/reference-image";
import type { BackdropState, StageSize } from "./backdrop-state.svelte";

// The Tool options sheet's last section: what shows behind the model.
let { backdrop, stage }: { backdrop: BackdropState; stage: () => StageSize } =
  $props();
const id = $props.id();

function choose(event: Event & { currentTarget: HTMLInputElement }) {
  const file = event.currentTarget.files?.[0];
  // Clear the input so choosing the same file again fires change.
  event.currentTarget.value = "";
  if (file) void backdrop.choose(file, stage());
}
</script>

<SideSheetSection title="Backdrop">
  <label class="row" for={`${id}-grid`}>
    <span>Grid</span>
    <Switch id={`${id}-grid`} bind:checked={backdrop.grid} />
  </label>
  <label class="row" for={`${id}-reference`}>
    <span>Reference image</span>
    <Switch
      id={`${id}-reference`}
      bind:checked={backdrop.reference}
      disabled={!backdrop.image}
    />
  </label>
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
.file {
  display: grid;
  gap: var(--spacing-xs);
}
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
