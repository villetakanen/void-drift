<script lang="ts">
import { directionStep } from "./light-direction";

let {
  stage,
  direction,
  handle = $bindable(),
  pointer = $bindable(null),
  onchange,
}: {
  stage: HTMLElement | undefined;
  direction: number;
  handle?: HTMLDivElement;
  pointer?: number | null;
  onchange: (direction: number) => void;
} = $props();

const diameter = 44;
let radius = $state(0);
const radians = $derived((direction * Math.PI) / 180);

$effect(() => {
  const element = stage;
  if (!element) return;
  const obstacles = element.querySelectorAll(
    ".flight-previews, .view-controls, .active-layer-status, .bow",
  );
  const measure = () => {
    const bounds = element.getBoundingClientRect();
    const cx = bounds.left + bounds.width / 2;
    const cy = bounds.top + bounds.height / 2;
    let clearance = Math.min(bounds.width, bounds.height) / 2;
    for (const obstacle of element.querySelectorAll(
      ".flight-previews > *, .view-controls, .active-layer-status, .bow",
    )) {
      const rect = obstacle.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const dx = Math.max(0, rect.left - cx, cx - rect.right);
      const dy = Math.max(0, rect.top - cy, cy - rect.bottom);
      clearance = Math.min(clearance, Math.hypot(dx, dy));
    }
    radius = Math.max(0, clearance - diameter / 2);
  };
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(element);
  for (const obstacle of obstacles) observer.observe(obstacle);
  return () => observer.disconnect();
});

function move(event: PointerEvent) {
  if (pointer !== event.pointerId || !stage) return;
  const bounds = stage.getBoundingClientRect();
  const dx = event.clientX - (bounds.left + bounds.width / 2);
  const dy = event.clientY - (bounds.top + bounds.height / 2);
  if (!dx && !dy) return;
  const degrees = (Math.atan2(dx, -dy) * 180) / Math.PI;
  onchange((degrees + 360) % 360);
}

function end(event: PointerEvent) {
  if (pointer !== event.pointerId) return;
  pointer = null;
  if (handle?.hasPointerCapture(event.pointerId))
    handle.releasePointerCapture(event.pointerId);
}
</script>

<svg class="light-guide" aria-hidden="true" width="100%" height="100%">
  <circle cx="50%" cy="50%" r={radius} />
</svg>

<div
  class="light-handle"
  bind:this={handle}
  style:width={`${diameter}px`}
  style:height={`${diameter}px`}
  style:left={`calc(50% + ${Math.sin(radians) * radius}px)`}
  style:top={`calc(50% - ${Math.cos(radians) * radius}px)`}
  role="slider"
  tabindex="0"
  aria-label="Light direction on stage"
  aria-valuemin={0}
  aria-valuemax={360}
  aria-valuenow={direction}
  aria-valuetext={`${Math.round(direction) % 360}°`}
  onpointerdown={(event) => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId;
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
  }}
  onpointermove={move}
  onpointerup={end}
  onpointercancel={end}
  onlostpointercapture={end}
  onkeydown={(event) => {
    const next = directionStep(event, direction);
    if (next === undefined) return;
    event.preventDefault();
    onchange(next);
  }}
>
  <svg
    aria-hidden="true"
    width={diameter}
    height={diameter}
    viewBox="0 0 44 44"
    stroke="currentColor"
    fill="none"
  >
    <polygon
      points="22,1 40.2,32.5 3.8,32.5"
      fill="var(--color-void)"
      stroke-linejoin="round"
      transform={`rotate(${direction} 22 22)`}
    />
    <svg
      aria-hidden="true"
      x="11"
      y="11"
      width="22"
      height="22"
      viewBox="0 0 16 16"
    >
      <circle cx="8" cy="8" r="3" />
      <path
        d="M8 1v2m0 10v2M1 8h2m10 0h2M3 3l1.5 1.5m7 7L13 13M3 13l1.5-1.5m7-7L13 3"
      />
    </svg>
  </svg>
</div>

<style>
.light-guide {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  fill: none;
  stroke: var(--color-brand);
  stroke-dasharray: 4 4;
}

.light-handle {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 1;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: var(--color-action);
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.light-handle:active {
  cursor: grabbing;
}
.light-handle:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: -2px;
}
</style>
