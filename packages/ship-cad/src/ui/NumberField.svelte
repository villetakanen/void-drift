<script lang="ts">
import {
  commitNumberDraft,
  formatNumberValue,
  stepNumberDraft,
} from "./number-field";

let {
  value = $bindable(),
  min,
  max,
  step = 1,
  digits = 1,
  snapToStep = false,
  label,
  unit = "",
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  digits?: number;
  snapToStep?: boolean;
  label: string;
  unit?: string;
} = $props();
let editing = $state(false);
let dirty = $state(false);
let draft = $state("");
$effect(() => {
  if (!editing) draft = formatNumberValue(value, digits);
});
function commit() {
  if (dirty)
    value = commitNumberDraft(draft, value, { min, max, step, snapToStep });
  dirty = false;
  draft = formatNumberValue(value, digits);
}
function keydown(event: KeyboardEvent) {
  if (event.key === "Enter") {
    event.preventDefault();
    commit();
  } else if (event.key === "Escape") {
    event.preventDefault();
    dirty = false;
    draft = formatNumberValue(value, digits);
  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    value = stepNumberDraft(
      draft,
      dirty,
      value,
      event.key === "ArrowUp" ? 1 : -1,
      {
        min,
        max,
        step,
        snapToStep,
      },
    );
    dirty = false;
    draft = formatNumberValue(value, digits);
  }
}
</script>
<label
  ><span>{label}</span
  ><span class="box"
    ><input
      type="text"
      inputmode="decimal"
      bind:value={draft}
      oninput={() => {
        dirty = true;
      }}
      onfocus={() => {
        editing = true;
      }}
      onblur={() => {
        commit();
        editing = false;
      }}
      onkeydown={keydown}
    ><span class="unit">{unit}</span></span
  ></label
>
<style>
label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  min-height: var(--control-dense-height, 28px);
  font-size: var(--font-size-caption);
  color: var(--color-text-muted);
}
.box {
  display: flex;
  align-items: center;
  width: 90px;
  height: var(--control-dense-height, 28px);
  box-sizing: border-box;
  background: var(--color-void);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
}
.box:focus-within {
  border-color: var(--color-selected);
  outline: var(--focus-ring-width) solid var(--color-selected);
  outline-offset: -1px;
}
input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--color-text);
  font: inherit;
  font-family: var(--font-family-ui);
  text-align: right;
}
.unit {
  padding: 0 var(--spacing-sm);
}
</style>
