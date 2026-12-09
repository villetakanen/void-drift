<script lang="ts">
import "@void-drift/design-system/styles/facet-shade-ramps.css";
import ComponentFrame from "./ComponentFrame.svelte";

let { ramps }: { ramps: { label: string; tokens: string[] }[] } = $props();
const selectId = $props.id();
let selected = $state(0);
const facets = [
  { points: "50,50 15,50 50,15", angle: -135 },
  { points: "50,50 50,15 85,50", angle: -45 },
  { points: "50,50 85,50 50,85", angle: 45 },
  { points: "50,50 50,85 15,50", angle: 135 },
];
// Fixed orthographic projections of a dodecahedron and an icosahedron.
// Angles describe the projected face normals, not the ShipCAD lighting model.
const d12 = [
  {
    points: "139.5,85.4 116.6,85.4 113.6,100.0 134.6,109.0 150.6,100.0",
    angle: 101.5,
  },
  {
    points: "116.6,85.4 139.5,85.4 147.8,63.7 130.1,50.2 110.8,63.7",
    angle: -133.7,
  },
  {
    points: "110.8,63.7 130.1,50.2 135.4,43.0 119.4,52.0 104.2,64.8",
    angle: -125.2,
  },
  {
    points: "130.1,50.2 147.8,63.7 164.1,64.8 156.4,52.0 135.4,43.0",
    angle: -61.0,
  },
  {
    points: "116.6,85.4 110.8,63.7 104.2,64.8 105.9,87.2 113.6,100.0",
    angle: 170.4,
  },
  {
    points: "147.8,63.7 139.5,85.4 150.6,100.0 165.8,87.2 164.1,64.8",
    angle: 12.8,
  },
];
const d20 = [
  { points: "94.9,165.1 92.4,132.0 68.8,145.3", angle: 152.9 },
  { points: "94.9,165.1 92.4,132.0 123.3,145.3", angle: 64.6 },
  { points: "94.9,165.1 85.2,166.7 118.9,166.7", angle: 90.7 },
  { points: "94.9,165.1 85.2,166.7 68.8,145.3", angle: 131.8 },
  { points: "94.9,165.1 118.9,166.7 123.3,145.3", angle: 57.0 },
  { points: "92.4,132.0 81.1,113.3 114.8,113.3", angle: -100.8 },
  { points: "92.4,132.0 81.1,113.3 68.8,145.3", angle: -153.0 },
  { points: "92.4,132.0 114.8,113.3 123.3,145.3", angle: -43.9 },
  { points: "118.9,166.7 131.2,134.7 123.3,145.3", angle: 20.0 },
  { points: "114.8,113.3 131.2,134.7 123.3,145.3", angle: -21.1 },
];
let angle = $state(-45);
let playing = $state(false);

function shade(facetAngle: number) {
  const light = (1 + Math.cos(((angle - facetAngle) * Math.PI) / 180)) / 2;
  const tokens = ramps[selected].tokens;
  return `var(${tokens[Math.round(light * (tokens.length - 1))]})`;
}

$effect(() => {
  if (!playing) return;
  let frame: number;
  let previous: number | undefined;
  function tick(time: number) {
    if (previous !== undefined)
      angle = (angle + ((time - previous) * 360) / 12000) % 360;
    previous = time;
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
});
</script>

<div class="demo">
  <div class="frame">
    <ComponentFrame>
      <div class="stage">
        <svg
          viewBox="0 0 200 200"
          role="img"
          aria-label={`D8, d12 and d20 ${ramps[selected].label} facets under a rotating light`}
        >
          <circle class="track" cx="100" cy="100" r="92" />
          <g transform="translate(15 26)">
            {#each facets as facet}
              <polygon points={facet.points} fill={shade(facet.angle)} />
            {/each}
          </g>
          {#each [...d12, ...d20] as facet}
            <polygon points={facet.points} fill={shade(facet.angle)} />
          {/each}
          <g transform={`rotate(${angle + 90} 100 100)`}>
            <path class="spotlight" d="M 100 26 L 92 10 L 108 10 Z" />
          </g>
        </svg>
      </div>
    </ComponentFrame>
  </div>
  <div class="controls">
    <button
      class="btn btn-normal"
      type="button"
      onclick={() => (playing = !playing)}
    >
      {playing ? "Pause" : "Play"}
    </button>
    <div class="ramp-control">
      <label for={selectId}>Ramp</label>
      <select id={selectId} bind:value={selected}>
        {#each ramps as ramp, index}
          <option value={index}>{ramp.label}</option>
        {/each}
      </select>
    </div>
  </div>
</div>

<style>
.demo {
  display: flex;
  align-items: flex-start;
  gap: var(--spacing-md);
}
.frame {
  width: 536px;
  max-width: 100%;
  flex: 0 1 536px;
  min-width: 0;
}
.controls {
  display: flex;
  align-items: start;
  flex-direction: column;
  gap: var(--spacing-md);
}
.ramp-control {
  display: grid;
  gap: var(--spacing-xs);
}
label {
  color: var(--color-text-muted);
}
select {
  padding: 0.5rem;
  background: var(--color-void);
  color: var(--color-text);
  border: 1px solid var(--color-border-subtle);
  font-family: inherit;
}
.stage {
  box-sizing: border-box;
  aspect-ratio: 1;
  padding: var(--spacing-lg);
}
svg {
  display: block;
  width: 100%;
  aspect-ratio: 1;
}
.track,
.spotlight {
  fill: none;
  stroke: var(--color-brand);
  stroke-width: 1.2;
}
.track {
  stroke-dasharray: 4 4;
}
.spotlight {
  stroke-linejoin: round;
}
</style>
