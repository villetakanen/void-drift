<script lang="ts">
let selected = $state("Start");
const choices = ["Start", "Settings", "Top scores"];
</script>

<div class="sample-panel panel">
  <p class="eyebrow">GENERATED SYSTEM</p>
  <h2>Flight menu</h2>
  <p>Select an option to preview the foreground.</p>
  <nav aria-label="Example flight menu">
    {#each choices as choice}
      <button
        type="button"
        class="btn"
        class:btn-filled={selected === choice}
        aria-pressed={selected === choice}
        onclick={() => (selected = choice)}
      >
        {choice}
      </button>
    {/each}
  </nav>
  <p aria-live="polite">Selected: {selected}</p>
</div>

<style>
.sample-panel {
  position: absolute;
  z-index: 4;
  top: 50%;
  left: 25%;
  width: min(22rem, 45%);
  transform: translate(-50%, -50%);
  display: grid;
  gap: var(--spacing-sm);
  text-align: center;
}

h2,
p {
  margin: 0;
}

nav {
  display: grid;
  gap: var(--spacing-sm);
}
</style>
