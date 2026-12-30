<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import ToolButton from "@void-drift/design-system/ToolButton.svelte";
import { onMount } from "svelte";
import fighterSource from "./pivot-fighter.svg.txt?raw";
import medium from "./pivot-medium.svg.txt?raw";

// The Fighter fragment already contains the lineup's 26/27.05625 artwork scale.
// Production places its bow at noseX, rather than centering the artwork.
const fighterScale = 26 / 27.05625;
const fighterLength = (22.303125 + 27.4625) * fighterScale;
const fighterNose = 31.2 + (fighterLength - 47.45) / 2;
const fighterPivot = fighterNose - 22.303125 * fighterScale;
const instanceId = $props.id();
const fighter = fighterSource.replaceAll(
  "cockpit-aegis-advance-mk2-",
  `${instanceId}-cockpit-`,
);
const columns = [
  {
    title: "Original",
    detail: "CAD (0, 0) · bow 22.75 WU",
    pivot: 0,
    art: medium,
  },
  {
    title: "Overall midpoint",
    detail: "CAD (0, 7.3125) · bow 30.0625 WU",
    pivot: 7.3125,
    art: medium,
  },
  {
    title: "Wing fold root",
    detail: "CAD (0, 13.8125) · bow 36.5625 WU",
    pivot: 13.8125,
    art: medium,
  },
  {
    title: "Fighter Mk.2",
    detail: `Production pivot · bow ${fighterNose.toFixed(2)} u`,
    pivot: fighterPivot,
    art: fighter,
  },
];

let angle = $state(0);
let playing = $state(false);

onMount(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  playing = !motion.matches;
  const stopForReducedMotion = (event: MediaQueryListEvent) => {
    if (event.matches) playing = false;
  };
  motion.addEventListener("change", stopForReducedMotion);
  return () => motion.removeEventListener("change", stopForReducedMotion);
});

$effect(() => {
  if (!playing) return;
  let frame: number;
  let previous: number | undefined;
  const tick = (time: number) => {
    if (previous !== undefined)
      angle = (angle + (time - previous) * 0.02) % 360;
    previous = time;
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
});

function reset() {
  playing = false;
  angle = 0;
}

function scrub(value: number) {
  playing = false;
  angle = value;
}
</script>

<figure class="pivot-study">
  <div class="controls">
    <ToolButton
      label={playing ? "Pause rotation" : "Play rotation"}
      onActivate={() => (playing = !playing)}
    >
      {playing ? "Pause" : "Play"}
    </ToolButton>
    <ToolButton label="Reset bow up" onActivate={reset}>Reset</ToolButton>
    <div class="angle">
      <RingSlider
        label="Angle"
        unit="°"
        min={0}
        max={360}
        step={1}
        bind:value={() => angle, scrub}
      />
    </div>
  </div>
  <div class="columns">
    {#each columns as column}
      <div class="column">
        <svg
          viewBox="-65 -65 130 130"
          xmlns="http://www.w3.org/2000/svg"
          xmlns:xlink="http://www.w3.org/1999/xlink"
          aria-hidden="true"
        >
          <path class="guide" d="M -65 0 H 65 M 0 -65 V 65" />
          <circle class="guide" r="60" />
          <g transform="rotate({angle})">
            <g transform="translate(0 {-column.pivot})">{@html column.art}</g>
          </g>
          <circle class="marker-halo" r="2.3" />
          <circle class="marker" r="1.1" />
        </svg>
        <div class="label">
          <strong>{column.title}</strong><br>{column.detail}
        </div>
      </div>
    {/each}
  </div>
  <figcaption>
    Medium Corvette and Fighter Mk.2 bare hulls at the same scale; 1 CAD unit =
    1 hull unit. Rotation is a comparison, not a flight simulation. Markers stay
    at each pivot.
  </figcaption>
</figure>

<style>
.pivot-study {
  margin: var(--spacing-lg) 0;
  max-width: 80rem;
}
.controls {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm);
  background: var(--color-elev-1);
  border: 1px solid var(--color-border-subtle);
  font: var(--font-size-caption) var(--font-family-ui);
  flex-wrap: wrap;
}
.angle {
  width: 12rem;
}
.columns {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  background: #080e15;
  border: var(--flight-border);
}
.column {
  min-width: 0;
  text-align: center;
}
.column + .column {
  border-left: 1px solid var(--color-border-subtle);
}
svg {
  display: block;
  width: 100%;
  height: auto;
}
.guide {
  fill: none;
  stroke: #91a5b5;
  stroke-opacity: 0.19;
  stroke-width: 0.35;
}
.marker-halo {
  fill: #080e15;
  stroke: #080e15;
  stroke-width: 1;
}
.marker {
  fill: #e6f4a8;
}
.label {
  padding: var(--spacing-sm);
  color: var(--color-text-muted);
  font: var(--font-size-caption) var(--font-family-ui);
}
.label strong {
  color: var(--color-text);
}
figcaption {
  margin-top: var(--spacing-sm);
}
</style>
