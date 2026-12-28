<script lang="ts">
import "./catalog.css";
import RingSlider from "@void-drift/design-system/RingSlider.svelte";

let { label = "Slider design system" }: { label?: string } = $props();
let time = $state(7);
let thrust = $state(38000);
let height = $state(2.5);
let precise = $state(18.3754);
let mixed = $state(true);
function setHeight(value: number) {
  height = value;
  mixed = false;
}
</script>

<section class="catalog" aria-label={label}>
  <section>
    <h2>Ring slider</h2>
    <p>
      A faint 2px track, lime up to the value, and a lime ring knob; the label
      and value stay neutral. Under a pointer the unfilled track takes the same
      faint lime tint. The native range input stays on top, so keys, touch and
      forms behave as usual, at a 44px touch height.
      <a href="/lab/studies/lab-instrument-2026-11-01#slider">Study →</a>
    </p>
    <div class="example" style="justify-items: stretch">
      <RingSlider
        label="Time"
        unit="s"
        digits={2}
        min={0}
        max={14}
        step={1 / 60}
        bind:value={time}
      />
      <RingSlider
        label="Plasma thrust"
        unit="force"
        min={20000}
        max={60000}
        step={500}
        bind:value={thrust}
      />
      <RingSlider
        label="Precise host value"
        min={-64}
        max={64}
        digits={4}
        bind:value={precise}
      />
      <RingSlider
        label="Height, mixed until moved"
        unit="u"
        digits={1}
        min={-12}
        max={12}
        step={0.5}
        valueText={mixed ? "Mixed" : undefined}
        bind:value={() => height, setHeight}
      />
      <RingSlider
        label="Height, nothing selected"
        unit="u"
        min={-12}
        max={12}
        step={0.5}
        value={0}
        valueText=""
        disabled
      />
    </div>
    <p>
      <code>RingSlider</code>: <code>min</code>, <code>max</code>, optional
      <code>step</code>
      (default 0.01), bindable <code>value</code>,
      <code>label</code>, <code>unit</code>, <code>digits</code> (default 2, or
      0 for an integer value with an integer step). Arrow keys step from the
      value the host applies, including values between steps.
      <code>compact</code>
      hides the label line where the host shows it.
      <code>valueText</code>
      replaces the shown and announced value, unit included, such as
      <code>Mixed</code>; an empty string shows no value, fill or knob.
      <code>disabled</code>
      disables the input.
    </p>
  </section>
</section>
