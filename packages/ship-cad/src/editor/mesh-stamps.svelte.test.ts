import { describe, expect, it, vi } from "vitest";
import { assessAddFace } from "../lib/add-face";
import { seedModel } from "../lib/body";
import { addCockpit } from "../lib/cockpit";
import { addMesh } from "../lib/mesh-order";
import { addMeshStamp } from "../lib/mesh-stamps";
import { modelSchema } from "../lib/model-schema";
import { validateModel } from "../lib/model-validity";
import { TINY_PNG } from "../lib/test-png";
import { DesignStorage, LIBRARY_KEY } from "./design-storage";
import { DRAFT_KEY } from "./draft-storage";
import { ShipCadModelState } from "./model-state.svelte";

const input = {
  name: "Mark",
  dataUrl: TINY_PNG,
  x: 1.25,
  y: -2,
  width: 3,
  height: 4,
  rotation: 0.5,
};

describe("mesh stamps", () => {
  it("commits ordered independent edits and round-trips the draft", () => {
    const changed = vi.fn();
    const saved = vi.fn();
    const state = new ShipCadModelState(changed, [], null, saved);
    const first = state.addMeshStamp("body", input);
    const second = state.addMeshStamp("body", { ...input, x: -1 });
    if (!first || !second) throw Error("stamp not added");
    state.updateMeshStamp("body", first, { x: 8, rotation: 1 });
    state.setShoulderWidth(5);
    const mesh = state.model.parts[0];
    if (mesh.kind !== "mesh") throw Error("missing mesh");
    expect(mesh.stamps?.map((stamp) => stamp.id)).toEqual([first, second]);
    expect(mesh.stamps?.[0]).toMatchObject({ x: 8, rotation: 1 });
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
      removeItem: (key: string) => {
        values.delete(key);
      },
    };
    expect(DesignStorage.open(() => storage).save(1, state.model)).toBe(true);
    expect(DesignStorage.open(() => storage).entries[0].model).toEqual(
      state.model,
    );
    state.removeMeshStamp("body", first);
    state.removeMeshStamp("body", first);
    expect(changed).toHaveBeenCalledTimes(5);
    expect(saved).toHaveBeenCalledTimes(5);
  });

  it("enforces the draft asset budget on add and restore across meshes", () => {
    // Insert a large ancillary chunk into a genuine PNG container.
    const bytes = atob(TINY_PNG.split(",")[1]);
    const size = 1_125_000;
    const length = String.fromCharCode(
      (size >>> 24) & 255,
      (size >>> 16) & 255,
      (size >>> 8) & 255,
      size & 255,
    );
    const dataUrl = `data:image/png;base64,${btoa(`${bytes.slice(0, 33)}${length}tEXt${"a".repeat(size)}\0\0\0\0${bytes.slice(33)}`)}`;
    const seed = addMesh(seedModel(), [], "other");
    const first = addMeshStamp(seed, "body", { ...input, id: "one", dataUrl });
    expect(first).not.toBe(seed);
    const second = addMeshStamp(first, "other", {
      ...input,
      id: "two",
      dataUrl,
    });
    expect(second).toBe(first);
    const invalid = {
      ...first,
      parts: first.parts.map((part) =>
        part.id === "other" && part.kind === "mesh"
          ? { ...part, stamps: [{ ...input, id: "two", dataUrl }] }
          : part,
      ),
    };
    expect(modelSchema.safeParse(invalid).success).toBe(false);
    const raw = JSON.stringify(invalid);
    const storage = {
      getItem: (key: string) => (key === DRAFT_KEY ? raw : null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };
    const session = DesignStorage.open(() => storage);
    expect(session.active).toBe(2);
    expect(session.entries[0]).toEqual({
      id: 1,
      model: null,
      status: "invalid",
    });
    expect(storage.setItem).toHaveBeenCalledWith(
      LIBRARY_KEY,
      JSON.stringify({
        version: 1,
        active: 1,
        designs: [{ id: 1, model: raw }],
      }),
    );
  });

  it("reserves stamp identities for other creation routes", () => {
    const seed = seedModel();
    const model = addMeshStamp(seed, "body", { ...input, id: "body/token/1" });
    expect(() =>
      assessAddFace(
        model,
        "body",
        [
          { kind: "position", x: 30, y: 30 },
          { kind: "position", x: 32, y: 30 },
          { kind: "position", x: 30, y: 32 },
        ],
        "token",
      ),
    ).toThrow(/Identity already in use/);
    expect(() => addMesh(model, [], "body/token/1")).toThrow(
      /Identity already in use/,
    );
    expect(() => addCockpit(model, [], "body/token/1")).toThrow(
      /Identity already in use/,
    );
  });

  it("rejects malformed artwork, invalid dimensions, unknown hosts and duplicate identities", () => {
    const state = new ShipCadModelState(() => {});
    expect(state.addMeshStamp("missing", input)).toBeNull();
    for (const dataUrl of [
      "https://example.com/a.png",
      "<svg/>",
      "data:image/svg+xml,<svg/>",
      "data:image/png;base64,!!!",
      "data:image/png;base64,YQ==",
      `data:image/svg+xml;base64,${btoa("<svg/>")}`,
      TINY_PNG.slice(0, -4),
    ]) {
      expect(state.addMeshStamp("body", { ...input, dataUrl })).toBeNull();
    }
    const id = state.addMeshStamp("body", input);
    if (!id) throw Error("stamp not added");
    const before = state.model;
    state.updateMeshStamp("body", id, { width: 0 });
    state.updateMeshStamp("body", id, { x: Infinity });
    expect(state.model).toBe(before);
    const mesh = before.parts[0];
    if (mesh.kind !== "mesh" || !mesh.stamps) throw Error("missing stamp");
    expect(
      validateModel({
        ...before,
        parts: [
          {
            ...mesh,
            stamps: [...mesh.stamps, { ...mesh.stamps[0], id: "body" }],
          },
        ],
      }).valid,
    ).toBe(false);
    expect(modelSchema.safeParse(seedModel()).success).toBe(true);
  });
});
