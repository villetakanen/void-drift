<script lang="ts">
let {
  id,
  title,
  side = "right",
  onRestore,
  button = $bindable(),
}: {
  id: string;
  title: string;
  side?: "left" | "right";
  onRestore: () => void;
  button?: HTMLButtonElement;
} = $props();
</script>
<div class="heading">
  <button
    bind:this={button}
    type="button"
    aria-label={`Restore ${title}`}
    aria-expanded="false"
    aria-controls={id}
    onclick={onRestore}
  >
    {side === "left" ? "›" : "‹"}
  </button>
  <span>{title}</span>
</div>
<style>
.heading {
  display: flex;
  flex-direction: column;
  align-items: center;
}
span {
  writing-mode: vertical-rl;
  font-size: var(--font-size-label);
  font-weight: var(--font-weight-medium);
}
button {
  width: 35px;
  max-width: 100%;
  box-sizing: border-box;
  height: 36px;
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: var(--font-size-heading);
  cursor: pointer;
  flex: none;
}
button:hover {
  color: var(--color-text);
  background: var(--color-surface-hover);
}
button:focus-visible {
  outline: var(--focus-ring-width) solid var(--color-focus-ring);
  outline-offset: var(--focus-ring-offset-inset);
}
</style>
