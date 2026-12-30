import { describe, expect, it, vi } from "vitest";
import { seedModel } from "../lib/body";
import * as validity from "../lib/model-validity";
import {
  DesignStorage,
  LIBRARY_KEY,
  NUMERIC_LIBRARY_KEY,
  SEMVER_LIBRARY_KEY,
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
  const seed = seedModel();
  const original = JSON.stringify({
    ...seed,
    version: "1.0.0",
    light: { direction: seed.light.direction, elevation: seed.light.elevation },
  });
  const legacyLibrary = JSON.stringify({
    version: 1,
    active: 1,
    designs: [
      { id: 1, model: original },
      { id: 2, model: JSON.stringify(seedModel()) },
    ],
  });

  it.each([LIBRARY_KEY, SEMVER_LIBRARY_KEY])(
    "converts %s once before editing and retains the original through peer saves",
    (key) => {
      const storage = memory({ [key]: legacyLibrary });
      const session = DesignStorage.open(() => storage);
      const model = session.entries[0].model;
      if (!model) throw Error("Missing legacy model");
      expect(model.version).toBe("2.0.0");
      expect(model.nodes[0].y).toBe(seedModel().nodes[0].y * 0.65);
      const reopened = DesignStorage.open(() => storage);
      expect(reopened.entries[0].model).toEqual(model);
      expect(storage.setItem).toHaveBeenCalledTimes(1);
      const edited = { ...model, light: { direction: 10, elevation: 90 } };
      expect(reopened.save(1, edited)).toBe(true);
      expect(reopened.save(2, seedModel())).toBe(true);
      const saved = JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null");
      expect(saved.designs[0].original).toBe(original);
      expect(DesignStorage.open(() => storage).entries[0].model).toEqual(
        edited,
      );
      if (key !== LIBRARY_KEY)
        expect(storage.data.get(key)).toBe(legacyLibrary);
    },
  );

  it("blocks saves after a refused protected conversion until reopening", () => {
    const storage = memory({ [LIBRARY_KEY]: legacyLibrary });
    storage.setItem.mockImplementationOnce(() => {
      throw Error("Quota exceeded");
    });
    const session = DesignStorage.open(() => storage);
    expect(session.failed).toBe(true);
    expect(session.save(2, seedModel())).toBe(false);
    expect(storage.data.get(LIBRARY_KEY)).toBe(legacyLibrary);
    expect(DesignStorage.open(() => storage).failed).toBe(false);
    expect(storage.setItem).toHaveBeenCalledTimes(2);
  });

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
  const unsupported = '{  "version": "3.0.0", "future" : [] }';
  const source = JSON.stringify({
    version: 1,
    active: 9,
    legacy: hull,
    designs: [
      { id: 2, model: unsupported },
      { id: 5, model: "{" },
      { id: 9, model: numeric },
    ],
  });
  const unrestorableDesigns = [
    { id: 2, model: unsupported },
    { id: 4, model: "{}" },
  ];
  const allUnrestorable = JSON.stringify({
    version: 1,
    active: 4,
    designs: unrestorableDesigns,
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
      [5, "invalid"],
      [9, "valid"],
    ]);
    expect(storage.getItem.mock.calls.flat()).toEqual([
      LIBRARY_KEY,
      SEMVER_LIBRARY_KEY,
      NUMERIC_LIBRARY_KEY,
    ]);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    const library = JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null");
    expect(library.legacy).toBe(hull);
    expect(library.designs[0]).toEqual({ id: 2, model: unsupported });
    expect(library.designs[1]).toEqual({ id: 5, model: "{" });
    expect(JSON.parse(library.designs[2].model)).toMatchObject({
      version: "2.0.0",
      ...JSON.parse(hull),
    });
    const model = copied.entries[2].model;
    if (!model) throw Error("Missing copied model");
    model.light = { direction: 10, elevation: 90 };
    expect(copied.save(9, model)).toBe(true);
    expect(storage.data.get(NUMERIC_LIBRARY_KEY)).toBe(source);
    expect(storage.data.get(DRAFT_KEY)).toBe(hull);
    storage.data.set(NUMERIC_LIBRARY_KEY, "{");
    storage.getItem.mockClear();
    const reopened = DesignStorage.open(() => storage);
    expect(reopened.active).toBe(9);
    expect(reopened.entries[2].model?.light).toEqual(model.light);
    expect(reopened.entries.map(({ status }) => status)).toEqual([
      "unsupported",
      "invalid",
      "valid",
    ]);
    const saved = JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null");
    expect(saved.legacy).toBe(hull);
    expect(saved.designs.slice(0, 2)).toEqual(library.designs.slice(0, 2));
    expect(storage.getItem.mock.calls.flat()).toEqual([LIBRARY_KEY]);
  });

  it("copies semantic-version models verbatim despite later changes by earlier editors", () => {
    const model = seedModel();
    const opaque = { kind: "future", id: "future-layer", data: [1, null] };
    const raw = JSON.stringify(
      { ...model, version: "2.7.3", parts: [...model.parts, opaque] },
      null,
      2,
    );
    const previous = JSON.stringify({
      version: 1,
      active: 3,
      designs: [
        { id: 1, model: unsupported },
        { id: 3, model: raw },
      ],
    });
    const storage = memory({
      [SEMVER_LIBRARY_KEY]: previous,
      [NUMERIC_LIBRARY_KEY]: source,
      [DRAFT_KEY]: hull,
    });
    expect(DesignStorage.open(() => storage).active).toBe(3);
    expect(storage.getItem.mock.calls.flat()).toEqual([
      LIBRARY_KEY,
      SEMVER_LIBRARY_KEY,
    ]);
    expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(
      LIBRARY_KEY,
      previous,
    );
    expect(storage.data.get(SEMVER_LIBRARY_KEY)).toBe(previous);
    const olderEdit = JSON.stringify({
      version: 1,
      active: 1,
      designs: [{ id: 1, model: unsupported }],
    });
    storage.data.set(SEMVER_LIBRARY_KEY, olderEdit);
    const reopened = DesignStorage.open(() => storage);
    const restored = reopened.entries[1].model;
    if (!restored) throw Error("Missing protected design");
    const light = { direction: 10, elevation: 90 };
    expect(reopened.save(3, { ...restored, light })).toBe(true);
    const saved = JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null");
    expect(JSON.parse(saved.designs[1].model)).toEqual({
      ...JSON.parse(raw),
      light,
    });
    expect(storage.data.get(SEMVER_LIBRARY_KEY)).toBe(olderEdit);
    expect(storage.data.get(NUMERIC_LIBRARY_KEY)).toBe(source);
    expect(storage.data.get(DRAFT_KEY)).toBe(hull);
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
    ).toBe("2.0.0");
    expect(storage.data.get(DRAFT_KEY)).toBe(hull);
  });

  it.each([LIBRARY_KEY, SEMVER_LIBRARY_KEY, NUMERIC_LIBRARY_KEY, DRAFT_KEY])(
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
      expect(session.active).toBe(1);
      expect(session.entries[0].model).toEqual(model);
      expect(storage.setItem).not.toHaveBeenCalled();
      const recovered = DesignStorage.open(() => storage);
      expect(recovered.failed).toBe(false);
      expect(recovered.active).toBe(key === DRAFT_KEY ? 1 : 9);
      expect(storage.setItem).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    { format: "mixed", raw: source, active: 9, ids: [2, 5, 9] },
    {
      format: "unrestorable",
      raw: allUnrestorable,
      active: 5,
      ids: [2, 4, 5],
    },
  ])(
    "keeps a failed $format migration in memory and retries the complete copy on reopen",
    ({ raw, active, ids }) => {
      const storage = memory({ [NUMERIC_LIBRARY_KEY]: raw });
      storage.setItem.mockImplementationOnce(() => {
        throw Error("Quota exceeded");
      });
      const session = DesignStorage.open(() => storage);
      expect(session.failed).toBe(true);
      expect(session.active).toBe(active);
      const edited = seedModel();
      edited.nodes[0].z = 0.25;
      expect(session.save(active, edited)).toBe(false);
      expect(session.add(seedModel(), seedModel())).toEqual({
        id: active + 1,
        saved: false,
      });
      expect(session.select(active)).toBe(false);
      expect(session.entries.find(({ id }) => id === active)?.model).toBe(
        edited,
      );
      expect(storage.data.has(LIBRARY_KEY)).toBe(false);
      expect(storage.data.get(NUMERIC_LIBRARY_KEY)).toBe(raw);
      expect(storage.setItem).toHaveBeenCalledTimes(1);
      const reopened = DesignStorage.open(() => storage);
      expect(reopened.active).toBe(active);
      expect(reopened.entries.map(({ id }) => id)).toEqual(ids);
      expect(storage.setItem).toHaveBeenCalledTimes(2);
    },
  );

  it("records completed migration from an empty higher-priority library", () => {
    const empty = '{"version":1,"active":null,"designs":[]}';
    const storage = memory({
      [SEMVER_LIBRARY_KEY]: empty,
      [NUMERIC_LIBRARY_KEY]: source,
    });
    expect(DesignStorage.open(() => storage).entries).toEqual([]);
    expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(LIBRARY_KEY, empty);
    storage.getItem.mockClear();
    expect(DesignStorage.open(() => storage).entries).toEqual([]);
    expect(storage.getItem.mock.calls.flat()).toEqual([LIBRARY_KEY]);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(storage.data.get(NUMERIC_LIBRARY_KEY)).toBe(source);
  });

  it.each([NUMERIC_LIBRARY_KEY, SEMVER_LIBRARY_KEY, LIBRARY_KEY])(
    "keeps unrestorable entries at %s and saves the fallback edit under a fresh id",
    (key) => {
      const storage = memory({
        [NUMERIC_LIBRARY_KEY]: source,
        [key]: allUnrestorable,
      });
      const session = DesignStorage.open(() => storage);
      expect(session.active).toBe(5);
      expect(session.entries).toEqual([
        { id: 2, model: null, status: "unsupported" },
        { id: 4, model: null, status: "invalid" },
        { id: 5, model: null, status: "valid" },
      ]);
      expect(storage.setItem).toHaveBeenCalledTimes(
        key === LIBRARY_KEY ? 0 : 1,
      );
      expect(storage.data.get(LIBRARY_KEY)).toBe(allUnrestorable);
      storage.getItem.mockClear();
      const reopened = DesignStorage.open(() => storage);
      expect(reopened.active).toBe(5);
      expect(storage.getItem.mock.calls.flat()).toEqual([LIBRARY_KEY]);
      const model = seedModel();
      model.nodes[0].z = 0.25;
      expect(reopened.save(5, model)).toBe(true);
      const afterEdit = DesignStorage.open(() => storage);
      expect(afterEdit.active).toBe(5);
      expect(afterEdit.entries[2].model).toEqual(model);
      expect(
        JSON.parse(storage.data.get(LIBRARY_KEY) ?? "null").designs.slice(0, 2),
      ).toEqual(unrestorableDesigns);
    },
  );

  it.each([
    [LIBRARY_KEY, "{"],
    [SEMVER_LIBRARY_KEY, '{"version":2,"active":null,"designs":[]}'],
  ])(
    "blocks writes for a malformed or unsupported envelope at %s",
    (key, raw) => {
      const initial = { [key]: raw, [NUMERIC_LIBRARY_KEY]: source };
      const storage = memory(initial);
      const session = DesignStorage.open(() => storage);
      expect(session.failed).toBe(true);
      expect(storage.getItem.mock.calls.flat()).toEqual(
        key === LIBRARY_KEY ? [LIBRARY_KEY] : [LIBRARY_KEY, SEMVER_LIBRARY_KEY],
      );
      const first = seedModel();
      first.nodes[0].z = 0.25;
      expect(session.save(1, first)).toBe(false);
      expect(session.add(seedModel(), first)).toEqual({ id: 2, saved: false });
      expect(session.select(1)).toBe(false);
      expect(session.active).toBe(1);
      expect(session.entries[0].model).toEqual(first);
      expect(storage.setItem).not.toHaveBeenCalled();
      expect(Object.fromEntries(storage.data)).toEqual(initial);
      storage.data.set(key, source);
      const recovered = DesignStorage.open(() => storage);
      expect(recovered.failed).toBe(false);
      expect(recovered.active).toBe(9);
      expect(recovered.entries.map(({ id }) => id)).toEqual([2, 5, 9]);
    },
  );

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
      expect(session.save(2, seedModel())).toBe(true);
      expect(session.failed).toBe(false);
      expect(
        JSON.parse(initial.data.get(LIBRARY_KEY) ?? "null").designs[0].model,
      ).toBe(JSON.parse(raw).designs[0].model);
    } finally {
      spy.mockRestore();
    }
  });
});
