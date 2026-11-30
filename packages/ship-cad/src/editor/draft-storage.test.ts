import { describe, expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import * as validity from "../lib/model-validity";
import { DRAFT_KEY, openDraft, saveDraft } from "./draft-storage";

describe("model draft", () => {
  it("restores exact valid models including empty meshes and fractional heights", () => {
    const model = seedModel();
    model.nodes.forEach((node) => {
      node.z = 0.25;
    });
    const storage = {
      getItem: vi.fn(() => JSON.stringify(model)),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };
    expect(openDraft(() => storage)).toEqual({ model, failed: false });
    const empty = { parts: model.parts, nodes: [], faces: [], panels: [] };
    storage.getItem.mockReturnValue(JSON.stringify(empty));
    expect(openDraft(() => storage)).toEqual({ model: empty, failed: false });
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it("removes readable malformed, schema-invalid and semantically invalid drafts", () => {
    const broken = seedModel();
    broken.faces[0].nodes[0] = "missing";
    for (const raw of ["{", "{}", JSON.stringify(broken)]) {
      const storage = {
        getItem: () => raw,
        setItem: vi.fn(),
        removeItem: vi.fn(),
      };
      expect(openDraft(() => storage)).toEqual({ model: null, failed: false });
      expect(storage.removeItem).toHaveBeenCalledWith(DRAFT_KEY);
    }
  });

  it("preserves a draft when validation throws and refuses invalid writes", () => {
    const storage = {
      getItem: () => JSON.stringify(seedModel()),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };
    const invalid = seedModel();
    invalid.faces[0].nodes[0] = "missing";
    expect(saveDraft(() => storage, invalid)).toBe(false);
    expect(
      saveDraft(() => storage, { ...seedModel(), nodes: null } as never),
    ).toBe(false);
    const validator = vi
      .spyOn(validity, "validateModel")
      .mockImplementation(() => {
        throw Error("validator failed");
      });
    try {
      expect(openDraft(() => storage)).toEqual({ model: null, failed: true });
      expect(saveDraft(() => storage, seedModel())).toBe(false);
      expect(storage.removeItem).not.toHaveBeenCalled();
      expect(storage.setItem).not.toHaveBeenCalled();
    } finally {
      validator.mockRestore();
    }
  });

  it("reports I/O errors without deleting after a failed read and can recover on save", () => {
    const removeItem = vi.fn();
    const storage = {
      getItem: () => {
        throw Error();
      },
      setItem: vi.fn(),
      removeItem,
    };
    expect(openDraft(() => storage).failed).toBe(true);
    expect(removeItem).not.toHaveBeenCalled();
    expect(
      openDraft(() => {
        throw Error();
      }).failed,
    ).toBe(true);
    expect(
      openDraft(() => ({
        ...storage,
        getItem: () => "{",
        removeItem: () => {
          throw Error();
        },
      })).failed,
    ).toBe(true);
    expect(
      saveDraft(() => {
        throw Error();
      }, seedModel()),
    ).toBe(false);
    const model = seedModel();
    expect(saveDraft(() => storage, model)).toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(
      DRAFT_KEY,
      JSON.stringify(model),
    );
  });
});
