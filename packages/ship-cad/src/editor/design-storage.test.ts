import { describe, expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import * as validity from "../lib/model-validity";
import {
  DesignStorage,
  LIBRARY_KEY,
  NUMERIC_LIBRARY_KEY,
} from "./design-storage";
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

  const hull =
    '{"parts":[{"kind":"mesh","id":"body","name":"Hull","colormap":"ship"}],"nodes":[],"faces":[],"panels":[]}';
  const numeric = JSON.stringify({ version: 0, ...JSON.parse(hull) });
  const unsupported = '{  "version": "2.0.0", "future" : [] }';
  const source = JSON.stringify({
    version: 1,
    active: 9,
    designs: [
      { id: 2, model: unsupported },
      { id: 5, model: "{" },
      { id: 9, model: numeric },
    ],
  });

  it("copies the numeric library in one write and keeps both editors independent", () => {
    const storage = memory({
      [NUMERIC_LIBRARY_KEY]: source,
      [DRAFT_KEY]: hull,
    });
    const copied = DesignStorage.open(() => storage);
    expect(copied.active).toBe(9);
    expect(copied.entries.map(({ id, status }) => [id, status])).toEqual([
      [2, "unsupported"],
      [9, "valid"],
    ]);
    expect(storage.getItem.mock.calls.flat()).toEqual([
      LIBRARY_KEY,
      NUMERIC_LIBRARY_KEY,
    ]);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    const library = JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null");
    expect(library.designs[0]).toEqual({ id: 2, model: unsupported });
    expect(JSON.parse(library.designs[1].model)).toMatchObject({
      version: "1.0.0",
      ...JSON.parse(hull),
    });
    const model = copied.entries[1].model;
    if (!model) throw Error("Missing copied model");
    model.light = { direction: 10, elevation: 90 };
    expect(copied.save(9, model)).toBe(true);
    expect(storage.data.get(NUMERIC_LIBRARY_KEY)).toBe(source);
    expect(storage.data.get(DRAFT_KEY)).toBe(hull);
    storage.data.set(NUMERIC_LIBRARY_KEY, "{");
    storage.getItem.mockClear();
    expect(DesignStorage.open(() => storage).entries[1].model?.light).toEqual(
      model.light,
    );
    expect(storage.getItem.mock.calls.flat()).toEqual([LIBRARY_KEY]);
  });

  it("migrates only the lone autosave to slot one", () => {
    const storage = memory({ [DRAFT_KEY]: hull });
    const copied = DesignStorage.open(() => storage);
    expect(copied.active).toBe(1);
    expect(copied.entries[0].model).toMatchObject(JSON.parse(hull));
    expect(
      JSON.parse(
        JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null").designs[0].model,
      ).version,
    ).toBe("1.0.0");
    expect(storage.data.get(DRAFT_KEY)).toBe(hull);
  });

  it.each([LIBRARY_KEY, NUMERIC_LIBRARY_KEY, DRAFT_KEY])(
    "blocks all writes after a failed read of %s until reopening",
    (key) => {
      const storage = memory(
        key === DRAFT_KEY
          ? { [DRAFT_KEY]: hull }
          : { [NUMERIC_LIBRARY_KEY]: source },
      );
      storage.getItem.mockImplementation((reading) => {
        if (reading === key) throw Error("Read denied");
        return storage.data.get(reading) ?? null;
      });
      const session = DesignStorage.open(() => storage);
      expect(session.failed).toBe(true);
      storage.getItem.mockImplementation(
        (reading) => storage.data.get(reading) ?? null,
      );
      const model = seedModel();
      model.nodes[0].z = 0.25;
      expect(session.save(1, model)).toBe(false);
      expect(session.add(seedModel(), model)).toEqual({ id: 2, saved: false });
      expect(session.select(1)).toBe(false);
      expect(session.entries[0].model).toEqual(model);
      expect(storage.setItem).not.toHaveBeenCalled();
      const recovered = DesignStorage.open(() => storage);
      expect(recovered.failed).toBe(false);
      expect(recovered.active).toBe(key === DRAFT_KEY ? 1 : 9);
      expect(storage.setItem).toHaveBeenCalledTimes(1);
    },
  );

  it("keeps a failed migration in memory and retries the complete copy on reopen", () => {
    const storage = memory({ [NUMERIC_LIBRARY_KEY]: source });
    storage.setItem.mockImplementationOnce(() => {
      throw Error("Quota exceeded");
    });
    const session = DesignStorage.open(() => storage);
    expect(session.failed).toBe(true);
    expect(session.active).toBe(9);
    expect(session.save(9, seedModel())).toBe(false);
    expect(session.add(seedModel(), seedModel())).toEqual({
      id: 10,
      saved: false,
    });
    expect(session.select(9)).toBe(false);
    expect(storage.data.has(LIBRARY_KEY)).toBe(false);
    expect(storage.data.get(NUMERIC_LIBRARY_KEY)).toBe(source);
    const reopened = DesignStorage.open(() => storage);
    expect(reopened.active).toBe(9);
    expect(reopened.entries.map(({ id }) => id)).toEqual([2, 9]);
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });

  it.each([NUMERIC_LIBRARY_KEY, LIBRARY_KEY])(
    "records completed cleanup of the last invalid entry at %s",
    (key) => {
      const storage = memory({
        [NUMERIC_LIBRARY_KEY]: source,
        [key]: JSON.stringify({
          version: 1,
          active: 4,
          designs: [{ id: 4, model: "{}" }],
        }),
      });
      expect(DesignStorage.open(() => storage).entries).toEqual([]);
      expect(JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null")).toEqual({
        version: 1,
        active: null,
        designs: [],
      });
      storage.getItem.mockClear();
      const reopened = DesignStorage.open(() => storage);
      expect(reopened.entries).toEqual([]);
      expect(storage.getItem.mock.calls.flat()).toEqual([LIBRARY_KEY]);
      expect(reopened.save(1, seedModel())).toBe(true);
      expect(DesignStorage.open(() => storage).entries[0].model).toEqual(
        seedModel(),
      );
    },
  );

  it.each([LIBRARY_KEY, NUMERIC_LIBRARY_KEY])(
    "preserves unsupported-only libraries at %s when saving a fallback and peers",
    (key) => {
      const future = '{"version":42,"arbitrary":true}';
      const storage = memory({
        [key]: JSON.stringify({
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
    },
  );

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
});
