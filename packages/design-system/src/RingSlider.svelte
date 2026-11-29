<script lang="ts">
// Design-system input (lab-instrument study, 02.5): a native range input drawn
// as a faint 2px track, lime up to the value, and a lime ring knob. The input
// stays on top, transparent, so keyboard, touch and forms behave natively.
let {
  value = $bindable(),
  min,
  max,
  step,
  label,
  unit = "",
  digits = 0,
  compact = false,
  valueText,
  disabled = false,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  unit?: string;
  digits?: number;
  /** Hides the label and value line where the host shows them itself. */
  compact?: boolean;
  /**
   * Replaces the shown and announced value, unit included, such as `Mixed`.
   * An empty string shows no value: no text, fill or knob.
   */
  valueText?: string;
  disabled?: boolean;
} = $props();

const id = `slider-${Math.random().toString(36).slice(2, 8)}`;
const p = $derived(Math.max(0, Math.min(1, (value - min) / (max - min))));
const text = $derived(
  valueText ?? `${value.toFixed(digits)}${unit ? ` ${unit}` : ""}`,
);
</script>

<div
  class="slider"
  class:disabled
  class:blank={valueText === ""}
  style={`--_p:${p}`}
>
  <div class="head" class:compact>
    <label for={id}>{label}</label>
    <!-- The input's aria-valuetext announces the value; this is visual only. -->
    <span class="value" aria-hidden="true">{text}</span>
  </div>
  <div class="control">
    <div class="track" aria-hidden="true"><div class="fill"></div></div>
    <div class="thumb" aria-hidden="true"></div>
    <input
      {id}
      type="range"
      {min}
      {max}
      {step}
      {value}
      {disabled}
      oninput={(event) => {
        const input = event.currentTarget;
        value = input.valueAsNumber;
        // A host may apply a different value than asked; keep the input on it
        // so the next key step starts from the value shown.
        if (input.valueAsNumber !== value) input.value = String(value);
      }}
      aria-valuetext={text || "No value"}
    >
  </div>
</div>

<style>
.slider {
  --_thumb: 16px;
  /* Thumb travel matches the native thumb, so pointer and drawing agree. */
  --_x: calc(var(--_p) * (100% - var(--_thumb)));
  display: grid;
  gap: var(--spacing-xs);
  width: 100%;
  font-family: var(--font-family-ui);
}
.head {
  display: flex;
  justify-content: space-between;
  gap: var(--spacing-sm);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.value {
  color: var(--color-text);
}
/* Still read by assistive technology. */
.head.compact {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.control {
  position: relative;
  height: var(--control-min-height);
}
.track,
.thumb {
  position: absolute;
  top: 50%;
  pointer-events: none;
  transform: translateY(-50%);
}
.track {
  left: 0;
  right: 0;
  height: 2px;
  background: var(--color-border-subtle);
  transition: background var(--duration-fast) var(--ease-standard);
}
.fill {
  height: 100%;
  width: calc(var(--_x) + var(--_thumb) / 2);
  background: var(--color-action);
}
.thumb {
  left: var(--_x);
  width: var(--_thumb);
  height: var(--_thumb);
  box-sizing: border-box;
  border: 2px solid var(--color-action);
  border-radius: 50%;
  background: var(--color-void);
}
input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
  appearance: none;
}
input::-webkit-slider-thumb {
  appearance: none;
  width: var(--_thumb);
  height: var(--control-min-height);
}
input::-moz-range-thumb {
  width: var(--_thumb);
  height: var(--control-min-height);
  border: 0;
}
.control:has(input:focus-visible) {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: 2px;
}
/* The unfilled track takes a faint lime tint under a pointer. */
.control:hover .track {
  background: color-mix(in srgb, var(--color-action) 28%, transparent);
}
.slider.disabled {
  opacity: var(--state-disabled-opacity);
}
.slider.disabled input {
  cursor: not-allowed;
}
.slider.blank .fill,
.slider.blank .thumb {
  display: none;
}
.slider.disabled .control:hover .track {
  background: var(--color-border-subtle);
}
@media (prefers-reduced-motion: reduce) {
  .track {
    transition: none;
  }
}
</style>
