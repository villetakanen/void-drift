<script lang="ts">
import RingSlider from "@void-drift/design-system/RingSlider.svelte";
import {
  CIRCLE_RADIUS_MAX,
  CIRCLE_RADIUS_MIN,
  CIRCLE_RADIUS_STEP,
  type CircleAxis,
  COCKPIT_STEP,
  COCKPIT_X_MAX,
  COCKPIT_X_MIN,
  COCKPIT_Y_MAX,
  COCKPIT_Y_MIN,
} from "../lib/model-schema";
import { boundedStepFrom, isOffStep } from "../lib/step-from";

let {
  axis,
  values,
  onedit,
}: {
  axis: CircleAxis;
  values: number[];
  onedit: (value: number) => void;
} = $props();

const limits = {
  x: { label: "X", min: COCKPIT_X_MIN, max: COCKPIT_X_MAX, step: COCKPIT_STEP },
  y: { label: "Y", min: COCKPIT_Y_MIN, max: COCKPIT_Y_MAX, step: COCKPIT_STEP },
  radius: {
    label: "Radius",
    min: CIRCLE_RADIUS_MIN,
    max: CIRCLE_RADIUS_MAX,
    step: CIRCLE_RADIUS_STEP,
  },
};
const { label, min, max, step } = $derived(limits[axis]);
const mixed = $derived(values.some((value) => value !== values[0]));
const value = $derived(
  mixed
    ? values.reduce((sum, item) => sum + item, 0) / values.length
    : (values[0] ?? 0),
);
// Imported centres and radii can lie outside the slider or between steps.
// Preserve the stored value until the user actually edits this axis.
const offGrid = $derived(value < min || value > max || isOffStep(value, step));
function handleStep(event: KeyboardEvent) {
  if (
    !offGrid ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  const direction = ["ArrowUp", "ArrowRight"].includes(event.key)
    ? 1
    : ["ArrowDown", "ArrowLeft"].includes(event.key)
      ? -1
      : 0;
  if (!direction) return;
  event.preventDefault();
  const next = boundedStepFrom(value, step, direction, min, max);
  if (next !== null) onedit(next);
}
</script>

<div onkeydowncapture={handleStep}>
  <RingSlider
    {label}
    {min}
    {max}
    {step}
    unit="u"
    digits={2}
    disabled={!values.length}
    valueText={!values.length
      ? ""
      : mixed
        ? "Mixed"
        : offGrid
          ? `${value} u`
          : undefined}
    bind:value={() => value, onedit}
  />
</div>
