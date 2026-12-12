import { expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import { DesignStorage } from "./design-storage";
import { DRAFT_KEY } from "./draft-storage";
import { ShipCadModelState } from "./model-state.svelte";

it("restores before selection and saves only accepted commits after revalidation", () => {
  const saved = seedModel();
  const values = new Map([[DRAFT_KEY, JSON.stringify(saved)]]);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      values.delete(key);
    }),
  };
  const library = DesignStorage.open(() => storage);
  const restored =
    library.entries.find((entry) => entry.id === 1)?.model ?? null;
  storage.setItem.mockClear();
  const revalidate = vi.fn(() =>
    expect(storage.setItem).not.toHaveBeenCalled(),
  );
  const state = new ShipCadModelState(revalidate, [], restored, (model) =>
    library.save(1, model),
  );
  expect(state.model).toEqual(saved);
  expect(storage.setItem).not.toHaveBeenCalled();
  state.removeFace("missing");
  expect(storage.setItem).not.toHaveBeenCalled();
  state.removeFace(saved.faces[0].id);
  expect(revalidate).toHaveBeenCalledOnce();
  expect(storage.setItem).toHaveBeenCalledOnce();
  expect(DesignStorage.open(() => storage).entries[0].model).toEqual(
    state.model,
  );
});

it("reloads the edited layer stack and keeps an empty design after its last deletion", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
  const library = DesignStorage.open(() => storage);
  const state = new ShipCadModelState(
    () => {},
    [],
    null,
    (model) => library.save(1, model),
  );
  const cockpit = state.addCockpit([]);
  const mesh = state.addMesh([]);
  state.renamePart(mesh, "Fin");
  state.moveMeshes([mesh], "lower");
  state.deleteLayer("body");
  const reload = () => DesignStorage.open(() => storage).entries[0].model;
  expect(reload()?.parts).toMatchObject([
    { id: mesh, name: "Fin" },
    { id: cockpit },
  ]);
  expect(reload()).toEqual(state.model);
  state.deleteLayer(mesh);
  state.deleteLayer(cockpit);
  expect(reload()).toEqual({ parts: [], nodes: [], faces: [], panels: [] });
  expect(new ShipCadModelState(() => {}, [], reload()).model).toEqual(
    state.model,
  );
});
