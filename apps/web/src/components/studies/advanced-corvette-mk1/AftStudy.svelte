<script lang="ts">
import ToolToggle from "@void-drift/design-system/ToolToggle.svelte";
import {
  buildMounts,
  ENGINE_ART,
  PARTS,
  starterLoadout,
} from "@void-drift/mode-a";
import medium from "./pivot-medium.svg.txt?raw";

// CAD: +x across, +y aft. Game: +x forward, +y across.
const pivot = 9.9125;
const baseline = buildMounts(starterLoadout("corvette"))
  .filter((mount) => mount.group === "aft")
  .map((mount) => ({ x: mount.y, y: pivot - mount.x }));
const variants = [
  {
    title: "Cruiser baseline",
    description: "Current mounts transferred about the pivot",
    mounts: baseline,
  },
  {
    title: "Forward · tighter",
    description: "Outer engines close to the centre fin",
    mounts: [
      { x: -10, y: 30 },
      { x: 0, y: 26 },
      { x: 10, y: 30 },
    ],
  },
  {
    title: "Forward · wider",
    description: "Outer engines along the swept fins",
    mounts: [
      { x: -17, y: 33 },
      { x: 0, y: 26 },
      { x: 17, y: 33 },
    ],
  },
];
const faces = ENGINE_ART.ion[3];
let showMounts = $state(true);
</script>

<figure class="aft-study">
  <div class="controls">
    <ToolToggle
      label="Show mount footprints and centres"
      pressed={showMounts}
      onToggle={(pressed) => (showMounts = pressed)}
    />
  </div>
  <div class="columns">
    {#each variants as variant}
      <div class="column">
        <h4>{variant.title}</h4>
        <p>{variant.description}</p>
        <svg
          viewBox="-42 -40 84 110"
          xmlns="http://www.w3.org/2000/svg"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          role="img"
          aria-label="{variant.title}: bow-up Corvette with three Light ion engines"
        >
          {@html medium}
          {#each variant.mounts as mount}
            <!-- Aft engines are above the hull in the production Cruiser. -->
            <g
              transform="translate({mount.x} {mount.y}) rotate(-90) translate({PARTS
                .ion.mount} 0)"
            >
              {#each faces as face}
                <polygon
                  points={face.points.map((point) => point.join(",")).join(" ")}
                  fill={face.color}
                />
              {/each}
            </g>
          {/each}
          {#if showMounts}
            {#each variant.mounts as mount, index}
              <rect
                class="footprint"
                x={mount.x - 4.5}
                y={mount.y - 5.5}
                width="9"
                height="11"
              />
              <path
                class="cross"
                d="M {mount.x - 1.5} {mount.y} h 3 M {mount.x} {mount.y -
                  1.5} v 3"
              />
              <text x={mount.x + 2} y={mount.y - 2}>{index + 1}</text>
            {/each}
          {/if}
          <circle class="pivot-halo" cx="0" cy={pivot} r="1.7" />
          <circle class="pivot" cx="0" cy={pivot} r="0.8" />
        </svg>
        <p class="coordinates">
          CAD centres (across, aft):<br>
          {variant.mounts.map((m) => `(${m.x}, ${m.y})`).join(" · ")}
        </p>
      </div>
    {/each}
  </div>
  <figcaption>
    Same B · Medium hull and scale in each view; pivot at CAD (0, 9.9125),
    marked in lime. One CAD unit equals one hull unit. Three production Light
    ion engines, straight aft and above the hull; no exhaust. Dashed rectangles
    are the Cruiser's 11 × 9 unit universal mount footprints, not engine
    outlines. Placements are visual proposals, not clearance or flight
    validation.
  </figcaption>
</figure>

<style>
.aft-study {
  margin: var(--spacing-lg) 0;
  max-width: 80rem;
}
.controls {
  padding: var(--spacing-sm);
  background: var(--color-elev-1);
  border: 1px solid var(--color-border-subtle);
  font: var(--font-size-caption) var(--font-family-ui);
}
.columns {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  background: #080e15;
  border: var(--flight-border);
}
.column {
  min-width: 0;
  text-align: center;
  padding: var(--spacing-sm);
}
.column + .column {
  border-left: 1px solid var(--color-border-subtle);
}
h4 {
  margin: 0;
  color: var(--color-text);
}
p {
  margin: 0.3rem 0;
  color: var(--color-text-muted);
  font: var(--font-size-caption) var(--font-family-ui);
}
svg {
  display: block;
  width: 100%;
  height: auto;
}
.footprint {
  fill: none;
  stroke: #f7e696;
  stroke-width: 0.45;
  stroke-dasharray: 1.3 0.8;
}
.cross {
  fill: none;
  stroke: #fff2b5;
  stroke-width: 0.55;
}
text {
  fill: #fff2b5;
  paint-order: stroke;
  stroke: #080e15;
  stroke-width: 0.7;
  font-size: 3px;
}
.pivot-halo {
  fill: #080e15;
}
.pivot {
  fill: #e6f4a8;
}
.coordinates {
  font-variant-numeric: tabular-nums;
}
figcaption {
  margin-top: var(--spacing-sm);
}
</style>
