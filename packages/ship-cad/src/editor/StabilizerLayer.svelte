<script lang="ts">
import type { StabilizerPair } from "../lib/model-schema";
import {
  type StabilizerPreviewCommand,
  stabilizerPreview,
} from "./stabilizer-preview";

let {
  pairs,
  selectedIndex,
  preview,
  scale,
}: {
  pairs: StabilizerPair[];
  selectedIndex: number | null;
  preview: StabilizerPreviewCommand;
  scale: number;
} = $props();
const result = $derived(stabilizerPreview(pairs, preview));
</script>
<g class="stabilizers" aria-hidden="true">
  <defs>
    <marker
      id="stabilizer-exhaust-arrow"
      viewBox="0 0 4 4"
      refX="4"
      refY="2"
      markerUnits="userSpaceOnUse"
      markerWidth={7 / scale}
      markerHeight={7 / scale}
      orient="auto"
    >
      <path d="M0 0 L4 2 L0 4 Z" fill="var(--color-brand)" />
    </marker>
    <marker
      id="stabilizer-force-arrow"
      viewBox="0 0 4 4"
      refX="4"
      refY="2"
      markerUnits="userSpaceOnUse"
      markerWidth={7 / scale}
      markerHeight={7 / scale}
      orient="auto"
    >
      <path d="M0 0 L4 2 L0 4 Z" fill="var(--color-text)" />
    </marker>
  </defs>
  <circle cx="0" cy="0" r={4 / scale} class="origin" />
  {#each pairs as pair, index}
    {#each [-1, 1] as side}
      {@const active = result.outlets[index].side === side}
      <circle
        cx={side * pair.x}
        cy={pair.y}
        r={7 / scale}
        class="outlet"
        class:selected={selectedIndex === index}
        class:active
      />
      {#if selectedIndex === index}
        <line
          x1={side * pair.x}
          y1={pair.y}
          x2={side * pair.x + side * Math.sin((pair.aim * Math.PI) / 180) * 14}
          y2={pair.y - Math.cos((pair.aim * Math.PI) / 180) * 14}
          stroke-dasharray="4 4"
          class="aim"
        />
        <circle
          cx={side * pair.x + side * Math.sin((pair.aim * Math.PI) / 180) * 14}
          cy={pair.y - Math.cos((pair.aim * Math.PI) / 180) * 14}
          r={4 / scale}
          class="handle"
        />
      {/if}
      {#if active}
        <line
          marker-end="url(#stabilizer-exhaust-arrow)"
          x1={side * pair.x}
          y1={pair.y}
          x2={side * pair.x + result.outlets[index].exhaust.x * 10}
          y2={pair.y + result.outlets[index].exhaust.y * 10}
          class="exhaust"
        />
        <line
          marker-end="url(#stabilizer-force-arrow)"
          x1={side * pair.x}
          y1={pair.y}
          x2={side * pair.x + result.outlets[index].force.x * 7}
          y2={pair.y + result.outlets[index].force.y * 7}
          stroke-dasharray="4 3"
          class="force"
        />
      {/if}
    {/each}
  {/each}
</g>
<style>
.stabilizers {
  pointer-events: none;
}
line {
  stroke: var(--color-text-muted);
  stroke-width: 3;
  vector-effect: non-scaling-stroke;
  stroke-linecap: round;
}
circle.outlet.selected,
.handle {
  stroke: var(--color-action);
}
circle.outlet.active {
  stroke: var(--color-text);
}
.outlet {
  fill: none;
  stroke: transparent;
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}
line.exhaust {
  stroke: var(--color-brand);
}
line.aim {
  stroke: var(--color-action);
  stroke-width: 1;
}
line.exhaust,
line.force {
  stroke-linecap: butt;
}
line.force {
  stroke: var(--color-text);
  stroke-width: 1.5;
}
.handle,
.origin {
  fill: var(--color-void);
  stroke: var(--color-action);
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}
</style>
