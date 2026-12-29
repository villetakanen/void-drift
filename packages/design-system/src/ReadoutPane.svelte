<script module lang="ts">
export type Readout =
  | { label: string; value: string | number; unit?: string }
  | { label: string; state: "waiting" | "unavailable" };

export type ReadoutGroup = {
  label: string;
  readings: readonly Readout[];
};
</script>

<script lang="ts">
let { groups }: { groups: readonly ReadoutGroup[] } = $props();
</script>

<div class="readout-pane">
  {#each groups as group}
    <section class="group">
      <h3>{group.label}</h3>
      <dl>
        {#each group.readings as reading}
          <div class="row">
            <dt>{reading.label}</dt>
            <dd>
              {#if "state" in reading}
                {reading.state === "waiting" ? "Waiting" : "Unavailable"}
              {:else}
                {reading.value}{reading.unit ? ` ${reading.unit}` : ""}
              {/if}
            </dd>
          </div>
        {/each}
      </dl>
    </section>
  {/each}
</div>

<style>
.readout-pane {
  min-width: 0;
  font-family: var(--font-family-ui);
  font-size: var(--font-size-caption);
}
.group {
  margin: 0;
}
.group + .group {
  border-top: 1px solid var(--color-border-subtle);
  margin-top: var(--spacing-sm);
  padding-top: var(--spacing-sm);
}
h3 {
  margin: 0 0 var(--spacing-xs);
  color: var(--color-text-muted);
  font-size: var(--font-size-caption);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-eyebrow);
  text-transform: uppercase;
}
dl {
  margin: 0;
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 45%);
  gap: var(--spacing-sm);
  padding: 2px 0;
  line-height: 1.4;
}
dt,
dd {
  min-width: 0;
  overflow-wrap: anywhere;
}
dt {
  color: var(--color-text-muted);
}
dd {
  margin: 0;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
  font-weight: var(--font-weight-regular);
  text-align: end;
}
</style>
