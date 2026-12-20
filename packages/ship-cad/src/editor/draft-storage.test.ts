import { describe, expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import * as validity from "../lib/model-validity";
import { DesignStorage, LIBRARY_KEY } from "./design-storage";
import { DRAFT_KEY } from "./draft-storage";

function storageWithDraft(raw: string | null) {
  const values = new Map<string, string>();
  if (raw !== null) values.set(DRAFT_KEY, raw);
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      values.delete(key);
    }),
  };
}

describe("legacy model draft", () => {
  it("restores exact valid models including empty meshes and fractional heights", () => {
    const seed = seedModel();
    const model = {
      ...seed,
      version: "1.0.0",
      light: {
        direction: seed.light.direction,
        elevation: seed.light.elevation,
      },
    };
    model.nodes.forEach((node) => {
      node.z = 0.25;
    });
    const empty = { ...model, nodes: [], faces: [], panels: [] };
    for (const source of [model, empty]) {
      const expected = {
        ...source,
        version: "2.0.0",
        nodes: source.nodes.map((node) => ({
          ...node,
          x: node.x * 0.65,
          y: node.y * 0.65,
          z: node.z * 0.65,
        })),
      };
      const { version: _version, light: _light, ...legacy } = source;
      const raw = JSON.stringify(legacy);
      const storage = storageWithDraft(raw);
      const session = DesignStorage.open(() => storage);
      expect(session.failed).toBe(false);
      expect(session.entries.find((entry) => entry.id === 1)?.model).toEqual(
        expected,
      );
      expect(storage.getItem(DRAFT_KEY)).toBe(raw);
      expect(DesignStorage.open(() => storage).entries[0].model).toEqual(
        expected,
      );
    }
  });

  it("preserves malformed, schema-invalid and semantically invalid drafts", () => {
    const broken = seedModel();
    broken.faces[0].nodes[0] = "missing";
    for (const raw of ["{", "{}", JSON.stringify(broken)]) {
      const storage = storageWithDraft(raw);
      const session = DesignStorage.open(() => storage);
      expect(session.entries).toEqual([
        { id: 1, model: null, status: "invalid" },
        { id: 2, model: null, status: "valid" },
      ]);
      expect(session.active).toBe(2);
      expect(session.failed).toBe(false);
      expect(JSON.parse(storage.getItem(LIBRARY_KEY) ?? "null")).toEqual({
        version: 1,
        active: 1,
        designs: [{ id: 1, model: raw }],
      });
      expect(storage.getItem(DRAFT_KEY)).toBe(raw);
    }
  });

  it("preserves a draft when validation throws and refuses invalid writes", () => {
    const invalid = seedModel();
    invalid.faces[0].nodes[0] = "missing";
    for (const model of [invalid, { ...seedModel(), nodes: null } as never]) {
      const storage = storageWithDraft(null);
      expect(DesignStorage.open(() => storage).save(1, model)).toBe(false);
      expect(storage.setItem).not.toHaveBeenCalled();
    }
    const raw = JSON.stringify(seedModel());
    const storage = storageWithDraft(raw);
    const validator = vi
      .spyOn(validity, "validateModel")
      .mockImplementation(() => {
        throw Error("validator failed");
      });
    try {
      const session = DesignStorage.open(() => storage);
      expect(session.failed).toBe(false);
      expect(session.entries[0].status).toBe("error");
      expect(storage.removeItem).not.toHaveBeenCalled();
      expect(
        JSON.parse(storage.getItem(LIBRARY_KEY) ?? "null").designs,
      ).toEqual([{ id: 1, model: raw }]);
    } finally {
      validator.mockRestore();
    }
  });

  it("reports I/O errors without deleting after a failed read and recovers in a new session", () => {
    const storage = storageWithDraft(null);
    const unreadable = {
      ...storage,
      getItem: () => {
        throw Error();
      },
    };
    const session = DesignStorage.open(() => unreadable);
    expect(session.failed).toBe(true);
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(session.save(1, seedModel())).toBe(false);
    expect(
      DesignStorage.open(() => {
        throw Error();
      }).failed,
    ).toBe(true);
    const invalid = storageWithDraft("{");
    expect(
      DesignStorage.open(() => ({
        ...invalid,
        setItem: () => {
          throw Error();
        },
      })).failed,
    ).toBe(true);
    const recovered = DesignStorage.open(() => storage);
    const model = seedModel();
    expect(recovered.save(1, model)).toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(
      LIBRARY_KEY,
      expect.any(String),
    );
    expect(DesignStorage.open(() => storage).entries[0].model).toEqual(model);
  });
});
