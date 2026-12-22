<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import SegmentedControl from "@void-drift/design-system/SegmentedControl.svelte";
import Switch from "@void-drift/design-system/Switch.svelte";

let enabled = $state(true);
let mode = $state("Plan");
let amount = $state(5);
</script>

<div class="controls">
  <Switch label="Preview" bind:checked={enabled} />
  <SegmentedControl label="Mode" options={["Plan", "View"]} bind:value={mode} />
  <RingSlider label="Amount" min={0} max={10} step={1} bind:value={amount} />
</div>

<style>
.controls {
  display: grid;
  gap: var(--spacing-md);
}
</style>
