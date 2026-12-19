import { expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import { decodeModel, migrateLegacyModel } from "../lib/saved-model";
import { DesignStorage, LIBRARY_KEY } from "./design-storage";
import { DRAFT_KEY } from "./draft-storage";
import { ShipCadModelState } from "./model-state.svelte";

it("restores before selection and saves only accepted commits after revalidation", () => {
  const saved = { ...seedModel(), version: "1.0.0" };
  const { version: _version, light: _light, ...legacy } = saved;
  const values = new Map([[DRAFT_KEY, JSON.stringify(legacy)]]);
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
  const converted = decodeModel(
    migrateLegacyModel(JSON.stringify(legacy)) ?? "",
  );
  expect(converted.kind).toBe("valid");
  if (converted.kind !== "valid") throw Error("Legacy conversion failed");
  expect(state.model).toEqual(converted.model);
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
  expect(reload()).toEqual({
    ...state.model,
    parts: [],
    nodes: [],
    faces: [],
    panels: [],
  });
  expect(new ShipCadModelState(() => {}, [], reload()).model).toEqual(
    state.model,
  );
});

it("saves the first accepted edit alongside unrestorable models under a fresh ID", () => {
  const originals = [
    { id: 3, model: "{}" },
    { id: 8, model: '{ "version": "2.0.0" }' },
  ];
  const original = JSON.stringify({
    version: 1,
    active: 3,
    designs: originals,
  });
  const values = new Map([[LIBRARY_KEY, original]]);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => values.set(key, value)),
  };
  const library = DesignStorage.open(() => storage);
  expect(library.active).toBe(9);
  const state = new ShipCadModelState(
    () => {},
    [],
    null,
    (model) => library.save(library.active, model),
  );
  state.renamePart("missing", "Refused");
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(values.get(LIBRARY_KEY)).toBe(original);
  state.renamePart("body", "Restored hull");
  const reopened = DesignStorage.open(() => storage);
  expect(reopened.active).toBe(9);
  expect(reopened.entries.find((entry) => entry.id === 9)?.model).toEqual(
    state.model,
  );
  expect(
    JSON.parse(values.get(LIBRARY_KEY) ?? "null").designs.slice(0, 2),
  ).toEqual(originals);
});
