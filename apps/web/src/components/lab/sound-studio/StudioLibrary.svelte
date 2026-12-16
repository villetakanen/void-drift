<script lang="ts">
import { onMount } from "svelte";
import { z } from "zod";
import { type Patch, RecipeSchema } from "../../../lib/lab/sound-studio/recipe";

let {
  name,
  patch,
  onLoad,
}: {
  name: string;
  patch: Patch;
  onLoad: (name: string, patch: Patch) => void;
} = $props();
const key = "void-drift.sound-studio.library.v1";
const LibrarySchema = z
  .object({ version: z.literal(1), recipes: z.array(RecipeSchema) })
  .strict()
  .refine(
    (library) =>
      new Set(library.recipes.map((recipe) => recipe.name.toLocaleLowerCase()))
        .size === library.recipes.length,
  );
type Recipe = z.infer<typeof RecipeSchema>;
let recipes = $state<Recipe[]>([]);
let selected = $state("");
let copyName = $state("");
let editName = $state("");
let message = $state("");
let ready = $state(false);
let fileInput: HTMLInputElement;
const current = $derived(recipes.find((recipe) => recipe.name === selected));

function readLibrary(): Recipe[] {
  const raw = localStorage.getItem(key);
  return raw === null ? [] : LibrarySchema.parse(JSON.parse(raw)).recipes;
}
function refresh() {
  try {
    recipes = readLibrary();
    ready = true;
    if (!recipes.some((recipe) => recipe.name === selected))
      selected = recipes[0]?.name ?? "";
  } catch {
    ready = false;
    message =
      "Library unavailable or invalid. Existing browser data has not been changed.";
  }
}
onMount(() => {
  refresh();
  function sync(event: StorageEvent) {
    if (event.key === key || event.key === null) refresh();
  }
  window.addEventListener("storage", sync);
  return () => window.removeEventListener("storage", sync);
});
function save(
  change: (items: Recipe[]) => {
    items: Recipe[];
    selection: string;
    message: string;
  },
) {
  try {
    const result = change(readLibrary());
    const data = LibrarySchema.parse({ version: 1, recipes: result.items });
    localStorage.setItem(key, JSON.stringify(data));
    recipes = data.recipes;
    selected = result.selection;
    editName = selected;
    ready = true;
    message = result.message;
  } catch (error) {
    message =
      error instanceof Error && error.message === "duplicate"
        ? "That name is already in the library. Choose another name."
        : "Could not save. Check the name, patch and browser storage; existing data is unchanged.";
  }
}
function add(recipe: unknown) {
  save((items) => {
    const parsed = RecipeSchema.parse(recipe);
    if (
      items.some(
        (item) =>
          item.name.toLocaleLowerCase() === parsed.name.toLocaleLowerCase(),
      )
    )
      throw new Error("duplicate");
    return {
      items: [...items, parsed],
      selection: parsed.name,
      message: `Saved “${parsed.name}”.`,
    };
  });
}
function rename() {
  if (!current) return;
  const oldName = current.name;
  save((items) => {
    const existing = items.find((item) => item.name === oldName);
    if (!existing) throw new Error("missing");
    const renamed = RecipeSchema.parse({ ...existing, name: editName });
    if (
      items.some(
        (item) =>
          item.name !== oldName &&
          item.name.toLocaleLowerCase() === renamed.name.toLocaleLowerCase(),
      )
    )
      throw new Error("duplicate");
    return {
      items: items.map((item) => (item.name === oldName ? renamed : item)),
      selection: renamed.name,
      message: `Renamed to “${renamed.name}”.`,
    };
  });
}
function remove() {
  if (!current || !confirm(`Delete “${current.name}” from this browser?`))
    return;
  const oldName = current.name;
  save((items) => {
    if (!items.some((item) => item.name === oldName))
      throw new Error("missing");
    const remaining = items.filter((item) => item.name !== oldName);
    return {
      items: remaining,
      selection: remaining[0]?.name ?? "",
      message: `Deleted “${oldName}”.`,
    };
  });
}
function exportLibrary() {
  try {
    const data = LibrarySchema.parse({ version: 1, recipes: readLibrary() });
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "sound-studio-library.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message = "Library exported.";
  } catch {
    message =
      "Could not export the library. Existing browser data is unchanged.";
  }
}
async function importFile(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  try {
    if (file.size > 1024 * 1024) throw new Error("large");
    const value: unknown = JSON.parse(await file.text());
    const single = RecipeSchema.safeParse(value);
    const incoming = single.success
      ? [single.data]
      : LibrarySchema.parse(value).recipes;
    save((items) => {
      const names = new Set(items.map((item) => item.name.toLocaleLowerCase()));
      if (incoming.some((item) => names.has(item.name.toLocaleLowerCase())))
        throw new Error("duplicate");
      return {
        items: [...items, ...incoming],
        selection: incoming[0]?.name ?? selected,
        message: `Imported ${incoming.length} recipe(s).`,
      };
    });
  } catch {
    message =
      "Import failed. Choose a valid version 1 recipe or library under 1 MB; nothing was changed.";
  }
}
</script>

<section class="library" aria-label="Sound library">
  <div class="heading">
    <div>
      <h2>Sound library</h2>
      <p>Saved in this browser. Export a copy to keep or share.</p>
    </div>
  </div>
  <div class="row">
    <label class="field"
      >Name for current sound
      <input maxlength="100" placeholder={name} bind:value={copyName}>
    </label>
    <button
      class="btn btn-filled"
      type="button"
      disabled={!ready}
      onclick={() => add({ version: 1, name: copyName, patch })}
    >
      Save named copy
    </button>
  </div>
  <div class="row">
    <label class="field"
      >Saved sounds
      <select
        bind:value={selected}
        onchange={() => {
          editName = selected;
        }}
        disabled={!recipes.length}
      >
        {#if !recipes.length}
          <option value="">No saved sounds</option>
        {/if}
        {#each recipes as recipe (recipe.name)}
          <option value={recipe.name}>{recipe.name}</option>
        {/each}
      </select>
    </label>
    <button
      class="btn btn-normal"
      type="button"
      disabled={!current}
      onclick={() => {
        if (current) {
          onLoad(current.name, { ...current.patch });
          message = `Loaded “${current.name}”.`;
        }
      }}
    >
      Load
    </button>
    <button
      class="btn btn-normal"
      type="button"
      disabled={!current || !ready}
      onclick={() => {
        if (current) add({ ...current, name: copyName });
      }}
    >
      Duplicate to name above
    </button>
    <button
      class="btn btn-normal"
      type="button"
      disabled={!current || !ready}
      onclick={remove}
    >
      Delete
    </button>
  </div>
  <div class="row">
    <label class="field"
      >Rename selected
      <input
        maxlength="100"
        placeholder={selected || "Select a sound"}
        bind:value={editName}
        disabled={!current}
      >
    </label>
    <button
      class="btn btn-normal"
      type="button"
      disabled={!current || !ready}
      onclick={rename}
    >
      Rename
    </button>
    <button
      class="btn btn-normal"
      type="button"
      disabled={!ready || !recipes.length}
      onclick={exportLibrary}
    >
      Export library
    </button>
    <button
      class="btn btn-normal"
      type="button"
      disabled={!ready}
      onclick={() => fileInput.click()}
    >
      Import JSON
    </button>
    <input
      class="file"
      type="file"
      accept=".json,application/json"
      bind:this={fileInput}
      onchange={importFile}
    >
  </div>
  <p class="hint">
    Import adds recipes without replacing existing names. Duplicate uses the
    name above.
  </p>
  <p class="feedback" role="status">{message}</p>
</section>

<style>
.library {
  display: grid;
  gap: 12px;
  padding: 16px 0;
  border-top: 1px solid var(--color-bracket);
}
h2,
p {
  margin: 0;
}
h2 {
  font-size: 1.1rem;
}
.heading p,
.hint,
.feedback {
  color: var(--color-text-muted);
  font-size: 0.875rem;
}
.row {
  display: flex;
  align-items: end;
  gap: 8px;
  flex-wrap: wrap;
}
.field {
  display: grid;
  gap: 4px;
  flex: 1 1 240px;
  font-size: 0.875rem;
}
input:not(.file),
select {
  min-height: 44px;
  min-width: 0;
  padding: 8px;
  color: var(--color-text);
  background: var(--color-elev-2);
  border: 1px solid var(--color-bracket);
  font: inherit;
}
.file {
  display: none;
}
.feedback:empty {
  display: none;
}
</style>
