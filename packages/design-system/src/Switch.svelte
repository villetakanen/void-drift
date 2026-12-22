<script lang="ts">
let {
  id,
  "aria-describedby": describedBy,
  checked = $bindable(false),
  disabled = false,
  label,
  hint,
}: {
  id?: string;
  "aria-describedby"?: string;
  checked?: boolean;
  disabled?: boolean;
  label?: string;
  hint?: string;
} = $props();
const generatedId = $props.id();
let controlId = $derived(id ?? generatedId);
let hintId = $derived(`${controlId}-hint`);
let description = $derived(
  [describedBy, label && hint ? hintId : undefined].filter(Boolean).join(" ") ||
    undefined,
);
</script>

{#snippet control()}
  <span class="switch">
    <input
      id={controlId}
      aria-describedby={description}
      class="switch__input"
      type="checkbox"
      bind:checked
      {disabled}
    >
    <span class="switch__track" aria-hidden="true">
      <span class="switch__thumb">{checked ? "ON" : "OFF"}</span>
    </span>
  </span>
{/snippet}

{#if label}
  <div class="setting-row">
    <div class="setting-copy">
      <label for={controlId} class:disabled>{label}</label>
      {#if hint}
        <p id={hintId}>{hint}</p>
      {/if}
    </div>
    {@render control()}
  </div>
{:else}
  {@render control()}
{/if}

<style>
.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
}
.setting-copy {
  min-width: 0;
  display: grid;
  gap: var(--spacing-xs);
}
.setting-copy label {
  color: var(--color-text);
  font-size: var(--font-size-label);
  cursor: pointer;
}
.setting-copy label.disabled {
  cursor: not-allowed;
}
.setting-copy p {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
}
.switch {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 88px;
  height: var(--control-min-height);
  isolation: isolate;
}

.switch__input {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.switch:has(.switch__input:focus-visible) {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: var(--focus-ring-offset-inset);
}

.switch__track {
  position: relative;
  display: flex;
  align-items: center;
  width: 80px;
  height: 30px;
  padding: 2px;
  box-sizing: border-box;
  background: var(--color-text-muted);
  clip-path: polygon(
    var(--cut-size-sm) 0,
    100% 0,
    100% calc(100% - var(--cut-size-sm)),
    calc(100% - var(--cut-size-sm)) 100%,
    0 100%,
    0 var(--cut-size-sm)
  );
}

.switch__track::before {
  content: "";
  position: absolute;
  inset: 1px;
  background: var(--color-elev-2);
  clip-path: polygon(
    var(--cut-size-sm) 0,
    100% 0,
    100% calc(100% - var(--cut-size-sm)),
    calc(100% - var(--cut-size-sm)) 100%,
    0 100%,
    0 var(--cut-size-sm)
  );
}

.switch__thumb {
  position: absolute;
  left: 2px;
  display: grid;
  place-items: center;
  width: calc(50% - 2px);
  height: calc(100% - 4px);
  box-sizing: border-box;
  background: var(--color-border-subtle);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  font-weight: var(--font-weight-bold);
  clip-path: polygon(
    var(--cut-size-sm) 0,
    100% 0,
    100% calc(100% - var(--cut-size-sm)),
    calc(100% - var(--cut-size-sm)) 100%,
    0 100%,
    0 var(--cut-size-sm)
  );
  transition:
    transform var(--duration-fast) var(--ease-standard),
    background var(--duration-fast) var(--ease-standard),
    color var(--duration-fast) var(--ease-standard);
}

.switch:has(.switch__input:checked) .switch__thumb {
  background: var(--color-selected);
  color: var(--color-on-brand);
  transform: translateX(38px);
}

.switch:has(.switch__input:disabled) {
  cursor: not-allowed;
}

.switch:has(.switch__input:disabled) .switch__track {
  filter: saturate(0.25);
}

.switch:has(.switch__input:hover:not(:disabled)) .switch__track {
  filter: brightness(var(--state-hover-brightness));
}

.switch:has(.switch__input:disabled) .switch__thumb {
  background: var(--color-text-muted);
  color: var(--color-elev-2);
}

.switch__input:disabled {
  cursor: not-allowed;
}

@media (prefers-reduced-motion: reduce) {
  .switch__thumb {
    transition: none;
  }
}
</style>
