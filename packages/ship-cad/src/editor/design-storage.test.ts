import { describe, expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import * as validity from "../lib/model-validity";
import { DesignStorage, LIBRARY_KEY } from "./design-storage";
import { DRAFT_KEY } from "./draft-storage";

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      data.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      data.delete(key);
    }),
  };
}

describe("design library", () => {
  it("leaves the seed unsaved, then stores both designs and restores selection", () => {
    const storage = memory();
    const session = DesignStorage.open(() => storage);
    expect(storage.setItem).not.toHaveBeenCalled();
    const first = seedModel();
    const second = seedModel();
    second.nodes[0].z = 0.25;
    expect(session.add(second, first)).toEqual({ id: 2, saved: true });
    const reopened = DesignStorage.open(() => storage);
    expect(reopened.active).toBe(2);
    expect(reopened.entries.map((e) => e.model)).toEqual([first, second]);
    expect(reopened.select(1)).toBe(true);
    expect(DesignStorage.open(() => storage).active).toBe(1);
  });

  it("converts a pre-version autosave, retaining it if writing fails", () => {
    const legacy =
      '{"parts":[{"kind":"mesh","id":"body","name":"Hull","colormap":"ship"}],"nodes":[],"faces":[],"panels":[]}';
    const storage = memory({ [DRAFT_KEY]: legacy });
    storage.setItem.mockImplementationOnce(() => {
      throw Error();
    });
    const session = DesignStorage.open(() => storage);
    expect(session.entries[0].model).toEqual(JSON.parse(legacy));
    expect(session.failed).toBe(true);
    expect(storage.data.get(DRAFT_KEY)).toBe(legacy);
    expect(session.save(1, seedModel())).toBe(true);
    expect(storage.data.has(DRAFT_KEY)).toBe(false);
    expect(
      JSON.parse(
        JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null").designs[0].model,
      ).version,
    ).toBe(0);
  });

  it("restores a healthy library when only the legacy read fails", () => {
    const storage = memory();
    DesignStorage.open(() => storage).save(1, seedModel());
    storage.getItem.mockImplementation((key) => {
      if (key === DRAFT_KEY) throw Error();
      return storage.data.get(key) ?? null;
    });
    const reopened = DesignStorage.open(() => storage);
    expect(reopened.entries[0].model).toEqual(seedModel());
    expect(reopened.failed).toBe(true);
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it("migrates a frozen legacy save without duplicating it in the library and retries cleanup safely", () => {
    const legacy = JSON.stringify(seedModel());
    const storage = memory({ [DRAFT_KEY]: legacy });
    storage.removeItem.mockImplementationOnce(() => {
      throw Error();
    });
    expect(DesignStorage.open(() => storage).failed).toBe(true);
    const library = JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null");
    expect(library.legacy).toBe(true);
    expect(library.designs[0].model).not.toBe(legacy);
    expect(storage.data.get(DRAFT_KEY)).toBe(legacy);
    expect(DesignStorage.open(() => storage).entries[0].model).toEqual(
      JSON.parse(legacy),
    );
    expect(storage.data.has(DRAFT_KEY)).toBe(false);
  });

  it("keeps a changed legacy save on reopen without importing another design", () => {
    const storage = memory({ [DRAFT_KEY]: JSON.stringify(seedModel()) });
    storage.removeItem.mockImplementationOnce(() => {
      throw Error();
    });
    DesignStorage.open(() => storage);
    const changed = seedModel();
    changed.nodes[0].z = 0.3;
    const raw = JSON.stringify(changed);
    storage.data.set(DRAFT_KEY, raw);
    const reopened = DesignStorage.open(() => storage);
    expect(reopened.entries).toHaveLength(1);
    expect(storage.data.get(DRAFT_KEY)).toBe(raw);
  });

  it("preserves unsupported documents when saving a fallback and peers", () => {
    const future = '{"version":42,"arbitrary":true}';
    const storage = memory({
      [LIBRARY_KEY]: JSON.stringify({
        version: 1,
        active: 1,
        designs: [{ id: 1, model: future }],
      }),
    });
    const session = DesignStorage.open(() => storage);
    expect(session.unsupported).toBe(true);
    expect(session.active).toBe(2);
    expect(session.save(2, seedModel())).toBe(true);
    expect(session.add(seedModel(), seedModel()).saved).toBe(true);
    expect(
      JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null").designs[0].model,
    ).toBe(future);
  });

  it("blocks destructive writes on malformed library, read errors and unexpected validation errors", () => {
    const malformed = memory({ [LIBRARY_KEY]: "{" });
    expect(DesignStorage.open(() => malformed).save(1, seedModel())).toBe(
      false,
    );
    expect(malformed.data.get(LIBRARY_KEY)).toBe("{");
    const unreadable = memory();
    unreadable.getItem.mockImplementation(() => {
      throw Error();
    });
    expect(DesignStorage.open(() => unreadable).save(1, seedModel())).toBe(
      false,
    );
    expect(unreadable.setItem).not.toHaveBeenCalled();
    const legacy = memory({ [DRAFT_KEY]: JSON.stringify(seedModel()) });
    const spy = vi.spyOn(validity, "validateModel").mockImplementation(() => {
      throw Error();
    });
    try {
      const session = DesignStorage.open(() => legacy);
      expect(session.failed).toBe(true);
      expect(legacy.removeItem).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it("retains failed serialization across selection and retries pending additions", () => {
    const storage = memory();
    const session = DesignStorage.open(() => storage);
    const first = seedModel();
    const second = seedModel();
    second.nodes[0].z = 0.3;
    const spy = vi
      .spyOn(validity, "validateModel")
      .mockImplementationOnce(() => {
        throw Error();
      });
    try {
      expect(session.add(second, first).saved).toBe(false);
      expect(session.select(2)).toBe(true);
      expect(
        DesignStorage.open(() => storage).entries.map((e) => e.model),
      ).toEqual([first, second]);
    } finally {
      spy.mockRestore();
    }
  });

  it("isolates unexpected slot errors and preserves their bytes", () => {
    const initial = memory();
    const source = DesignStorage.open(() => initial);
    source.add(seedModel(), seedModel());
    const raw = initial.data.get(LIBRARY_KEY) ?? "null";
    const spy = vi
      .spyOn(validity, "validateModel")
      .mockImplementationOnce(() => {
        throw Error();
      });
    try {
      const session = DesignStorage.open(() => initial);
      expect(session.entries.map((e) => e.status)).toEqual(["error", "valid"]);
      session.save(2, seedModel());
      expect(
        JSON.parse(initial.data.get(LIBRARY_KEY) ?? "null").designs[0].model,
      ).toBe(JSON.parse(raw).designs[0].model);
    } finally {
      spy.mockRestore();
    }
  });

  it("retries invalid cleanup and does not remove changed legacy bytes", () => {
    const invalid = memory({ [DRAFT_KEY]: "{" });
    invalid.removeItem.mockImplementationOnce(() => {
      throw Error();
    });
    const session = DesignStorage.open(() => invalid);
    expect(session.failed).toBe(true);
    expect(session.save(1, seedModel())).toBe(true);
    expect(invalid.data.has(DRAFT_KEY)).toBe(false);
    const legacy = JSON.stringify(seedModel());
    const storage = memory({ [DRAFT_KEY]: legacy });
    storage.removeItem.mockImplementationOnce(() => {
      throw Error();
    });
    const migrated = DesignStorage.open(() => storage);
    expect(migrated.failed).toBe(true);
    storage.data.set(DRAFT_KEY, '{"version":99}');
    migrated.save(1, seedModel());
    expect(storage.data.get(DRAFT_KEY)).toBe('{"version":99}');
  });

  it("removes confirmed invalid legacy and leaves unknown legacy untouched", () => {
    const invalid = memory({ [DRAFT_KEY]: "{" });
    expect(DesignStorage.open(() => invalid).failed).toBe(false);
    expect(invalid.data.has(DRAFT_KEY)).toBe(false);
    const future = memory({ [DRAFT_KEY]: '{"version":99}' });
    const session = DesignStorage.open(() => future);
    expect(session.unsupported).toBe(true);
    expect(session.save(1, seedModel())).toBe(true);
    expect(DesignStorage.open(() => future).unsupported).toBe(true);
    expect(future.data.get(DRAFT_KEY)).toBe('{"version":99}');
  });
});
