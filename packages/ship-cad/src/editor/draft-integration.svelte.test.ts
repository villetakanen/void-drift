import { expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import { openDraft, saveDraft } from "./draft-storage";
import { ShipCadModelState } from "./model-state.svelte";

it("restores before selection and saves only accepted commits after revalidation", () => {
  const saved = seedModel();
  const storage = {
    getItem: () => JSON.stringify(saved),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  };
  const restored = openDraft(() => storage).model;
  const revalidate = vi.fn(() =>
    expect(storage.setItem).not.toHaveBeenCalled(),
  );
  const state = new ShipCadModelState(revalidate, [], restored, (model) =>
    saveDraft(() => storage, model),
  );
  expect(state.model).toEqual(saved);
  expect(storage.setItem).not.toHaveBeenCalled();
  state.removeFace("missing");
  expect(storage.setItem).not.toHaveBeenCalled();
  state.removeFace(saved.faces[0].id);
  expect(revalidate).toHaveBeenCalledOnce();
  expect(JSON.parse(storage.setItem.mock.calls[0][1])).toEqual(state.model);
});
