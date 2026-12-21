<script lang="ts">
import type { Model, ModelNode } from "../lib/model-schema";
import { nodeProfiles } from "../lib/node-profiles";

let { geometry, nodes }: { geometry: Model; nodes: ModelNode[] } = $props();
const selected = $derived(nodes.length === 1 ? nodes[0] : null);
const profiles = $derived(selected ? nodeProfiles(geometry, selected) : []);
const project = $derived.by(() => {
  const xs = geometry.nodes.map((node) => node.x);
  const ys = geometry.nodes.map((node) => node.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  const scale = 40 / Math.max(width, height, 1);
  return ({ x, y }: ModelNode) =>
    `${24 + (x - left - width / 2) * scale},${24 + (y - top - height / 2) * scale}`;
});
</script>

{#if selected && profiles.length}
  <fieldset aria-label="Node profiles">
    {#each profiles as profile}
      <div class="profile">
        <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
          {#each geometry.nodes as point}
            <circle
              transform="translate({project(point)})"
              r="1"
              fill="currentColor"
            />
          {/each}
          {#each profile.triangles as triangle}
            <polygon points={triangle.map(project).join(" ")} />
          {/each}
          {#each profile.base as point}
            <rect
              transform="translate({project(point)})"
              x="-2"
              y="-2"
              width="4"
              height="4"
              fill="currentColor"
            />
          {/each}
          <circle
            transform="translate({project(selected)})"
            r="3"
            fill="none"
            stroke="currentColor"
          />
        </svg>
        <div>
          {profile.numbers.length === 1 ? "Face" : "Faces"}
          {profile.numbers.join(", ")}
          <strong>Rise {Number(profile.rise.toFixed(2))} WU</strong>
          <span>Baseline {Number(profile.baseline.toFixed(2))} WU</span>
        </div>
      </div>
    {/each}
  </fieldset>
{/if}

<style>
fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.profile {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  padding-block: var(--spacing-xs);
  font-size: var(--font-size-caption);
  border-top: 1px solid var(--color-border);
}
strong {
  display: block;
}
polygon {
  fill: var(--color-brand);
  fill-opacity: 0.6;
  stroke: var(--color-brand);
}
span::before {
  content: "■ ";
}
</style>
