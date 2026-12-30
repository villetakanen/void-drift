<script lang="ts">
import SegmentedControl from "./SegmentedControl.svelte";

let {
  framing,
  levels = [1, 2, 4, 8],
  value = $bindable(),
  label = "Zoom",
}: {
  framing: "Fit" | "Auto";
  levels?: number[];
  value: string;
  label?: string;
} = $props();

const options = $derived([
  framing,
  ...[...levels].sort((a, b) => a - b).map((level) => `${level}×`),
]);
</script>

<SegmentedControl {options} {label} bind:value />
