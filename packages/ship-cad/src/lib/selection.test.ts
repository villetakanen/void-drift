import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHOULDER_WIDTH,
  faceCentroid,
  PRIMARY_BODY_ID,
  seedModel,
} from "./body";
import { resolveFaces } from "./model";
import { type Model, modelSchema, X_MAX } from "./model-schema";
import { validateModel } from "./model-validity";
import {
  addToSelection,
  createSelectionState,
  currentSelection,
  dropUnresolved,
  isSelected,
  removeFromSelection,
  replaceSelection,
  selectionOf,
  setHover,
  setMode,
  toggleSelection,
} from "./selection";
import {
  hitTestElement,
  listElements,
  mirrorOf,
  modelResolver,
  resolvesInModel,
} from "./selection-model";
import type { ElementKind, ElementRef } from "./selection-schema";

// The seeded model with some nodes moved to a height.
const shaped = (
  heights: Record<string, number> = {},
  width = DEFAULT_SHOULDER_WIDTH,
  mesh = PRIMARY_BODY_ID,
): Model => {
  const model = seedModel(width, mesh);
  return {
    ...model,
    nodes: model.nodes.map((node) =>
      node.id in heights ? { ...node, z: heights[node.id] } : node,
    ),
  };
};
const ref = (kind: ElementKind, id: string): ElementRef => ({ kind, id });
const nodes = (...ids: string[]) => ids.map((id) => ref("node", id));
const faces = (...ids: string[]) => ids.map((id) => ref("surface", id));
const ids = (refs: ElementRef[]) => refs.map((r) => r.id);
const model = seedModel();

describe("rules", () => {
  it("keeps one kind: a wrong-kind argument is ignored whole, never thrown", () => {
    const s = replaceSelection(createSelectionState("surface"), faces("a"));
    const mixed = [ref("surface", "b"), ref("node", "n")];
    for (const op of [
      replaceSelection,
      addToSelection,
      removeFromSelection,
      toggleSelection,
    ]) {
      expect(() => op(s, mixed)).not.toThrow();
      expect(op(s, mixed)).toBe(s);
      expect(op(s, nodes("n"))).toBe(s);
    }
    expect(setHover(s, ref("node", "n"))).toBe(s);
  });
  it("remembers each kind's selection across mode changes", () => {
    let s = replaceSelection(
      createSelectionState("node"),
      nodes("a", "b", "c"),
    );
    s = setHover(s, ref("node", "z"));
    s = setMode(s, "surface");
    expect(s.hover).toBeNull();
    s = replaceSelection(s, faces("f1", "f2"));
    expect(ids(currentSelection(s))).toEqual(["f1", "f2"]);
    expect(isSelected(s, ref("node", "a"))).toBe(false);
    s = setMode(s, "node");
    expect(ids(currentSelection(s))).toEqual(["a", "b", "c"]);
    expect(isSelected(s, ref("surface", "f1"))).toBe(false);
    expect(ids(selectionOf(s, "surface"))).toEqual(["f1", "f2"]);
  });
  it("clears hover when the mode changes, not on same-mode activation", () => {
    const s = setHover(createSelectionState("surface"), ref("surface", "f"));
    expect(setMode(s, "surface")).toBe(s);
    expect(setMode(s, "surface").hover).toEqual(ref("surface", "f"));
    expect(setMode(s, "node").hover).toBeNull();
  });
  it("drops unresolved references of every kind, leaves survivors", () => {
    let s = replaceSelection(createSelectionState("node"), nodes("a", "b"));
    s = setMode(
      replaceSelection(setMode(s, "surface"), faces("f", "g")),
      "mesh",
    );
    s = replaceSelection(s, [ref("mesh", "body")]);
    s = setHover(s, ref("mesh", "body"));
    const next = dropUnresolved(s, (r) => !["b", "g", "body"].includes(r.id));
    expect(ids(selectionOf(next, "node"))).toEqual(["a"]);
    expect(ids(selectionOf(next, "surface"))).toEqual(["f"]);
    expect(selectionOf(next, "mesh")).toEqual([]);
    expect(next.hover).toBeNull();
    expect(next.mode).toBe("mesh");
  });
});

describe("scenarios", () => {
  it("selecting a face does not select its mirror twin", () => {
    const first = "body/face:port-shoulder:port-wing-tip";
    const twin = mirrorOf(model, ref("surface", first));
    const s = addToSelection(
      createSelectionState("surface"),
      faces(first, "body/face:nose:port-shoulder"),
    );
    expect(twin).not.toBeNull();
    expect(twin && isSelected(s, twin)).toBe(false);
  });
});

describe("stable identities", () => {
  it("resolves references against the model", () => {
    expect(resolvesInModel(model, ref("node", "body/spine"))).toBe(true);
    expect(
      resolvesInModel(model, ref("node", "body/face:nose:port-shoulder")),
    ).toBe(false);
    expect(resolvesInModel(model, ref("surface", "body/nose"))).toBe(false);
    expect(resolvesInModel(model, ref("mesh", PRIMARY_BODY_ID))).toBe(true);
    const gone = { ...model, faces: model.faces.slice(1) };
    const s = replaceSelection(
      createSelectionState("surface"),
      faces(model.faces[0].id, model.faces[1].id),
    );
    expect(
      ids(currentSelection(dropUnresolved(s, modelResolver(gone)))),
    ).toEqual([model.faces[1].id]);
  });
});

describe("hit-testing", () => {
  it("hits nodes within tolerance, spine included", () => {
    expect(hitTestElement(model, { x: 0.5, y: -23.5 }, "node", 1)).toEqual(
      ref("node", "body/nose"),
    );
    expect(hitTestElement(model, { x: -13.8, y: 0.3 }, "node", 1)).toEqual(
      ref("node", "body/port-shoulder"),
    );
    expect(hitTestElement(model, { x: 0.2, y: 0.1 }, "node", 1)).toEqual(
      ref("node", "body/spine"),
    );
    // Between nodes: outside tolerance misses, a larger one includes a node.
    expect(hitTestElement(model, { x: 0, y: -10 }, "node", 1)).toBeNull();
    expect(hitTestElement(model, { x: -3.9, y: 19 }, "node", 2)).toEqual(
      ref("node", "body/port-transom"),
    );
  });
  it("picks the last drawn overlapping node rather than the nearest centre", () => {
    const overlap = {
      ...model,
      nodes: [
        { ...model.nodes[0], x: 0, y: 0 },
        { ...model.nodes[1], x: 0.75, y: 0 },
      ],
    };
    expect(hitTestElement(overlap, { x: 0.1, y: 0 }, "node", 1)).toEqual(
      ref("node", model.nodes[1].id),
    );
    expect(listElements(overlap, "node").map(({ id }) => id)).toEqual([
      model.nodes[0].id,
      model.nodes[1].id,
    ]);
  });
  it("follows moved shoulders", () => {
    const wide = shaped({}, X_MAX);
    expect(hitTestElement(wide, { x: X_MAX, y: 0 }, "node", 0.5)).toEqual(
      ref("node", "body/starboard-shoulder"),
    );
  });
});

describe("mirror pairs", () => {
  it("pairs every face with the index mirror", () => {
    model.faces.forEach((face, i) => {
      const twin = mirrorOf(model, ref("surface", face.id));
      expect(twin).toEqual(
        ref("surface", model.faces[model.faces.length - 1 - i].id),
      );
      expect(mirrorOf(model, twin as ElementRef)).toEqual(
        ref("surface", face.id),
      );
    });
  });
  it("pairs shoulders and leaves centreline nodes without a twin", () => {
    expect(mirrorOf(model, ref("node", "body/port-shoulder"))).toEqual(
      ref("node", "body/starboard-shoulder"),
    );
    for (const id of ["body/nose", "body/transom-centre", "body/spine"])
      expect(mirrorOf(model, ref("node", id))).toBeNull();
  });
  it("gives no twin to meshes or unresolved references", () => {
    expect(mirrorOf(model, ref("mesh", PRIMARY_BODY_ID))).toBeNull();
    expect(mirrorOf(model, ref("surface", "missing"))).toBeNull();
    expect(mirrorOf(model, ref("node", "missing"))).toBeNull();
  });
});

describe("document-wide identity and ownership", () => {
  const other = shaped({}, 14, "second");

  it("hits the mesh that owns the face, not the first mesh", () => {
    const both: Model = {
      ...model,
      parts: [...model.parts, ...other.parts],
      nodes: [...model.nodes, ...other.nodes],
      faces: [...model.faces, ...other.faces],
      panels: [],
    };
    expect(validateModel(both).valid).toBe(true);
    expect(hitTestElement(both, { x: 0, y: 5 }, "mesh", 1)).toEqual(
      ref("mesh", "second"),
    );
  });
  it("does not resolve a mesh hit whose owner is not in the model", () => {
    expect(
      hitTestElement({ ...model, parts: [] }, { x: 0, y: 5 }, "mesh", 1),
    ).toBeNull();
  });
});

describe("hit-testing edge cases", () => {
  it("resolves shared edges and the centreline seam to the last drawn face", () => {
    // The ridge-to-nose seam is shared by the first and last faces.
    expect(hitTestElement(model, { x: 0, y: -10 }, "surface", 1)).toEqual(
      ref("surface", model.faces[model.faces.length - 1].id),
    );
    // The edge between two port faces belongs to the later drawn one.
    const [, shoulder] = model.nodes;
    const shared = hitTestElement(
      model,
      { x: shoulder.x / 2, y: shoulder.y },
      "surface",
      1,
    );
    expect(shared).toEqual(ref("surface", model.faces[1].id));
  });
  it("resolves the spine point deterministically", () => {
    expect(hitTestElement(model, { x: 0, y: 0 }, "surface", 1)).toEqual(
      ref("surface", model.faces[model.faces.length - 1].id),
    );
    expect(hitTestElement(model, { x: 0, y: 0 }, "node", 1)).toEqual(
      ref("node", "body/spine"),
    );
  });
  it("picks the topmost overlapping face without changing traversal order", () => {
    const covered = model.faces[0];
    const top = { ...covered, id: "overlapping-face" };
    const overlapping = { ...model, faces: [covered, top] };
    const [centre] = resolveFaces(model).map(faceCentroid);
    expect(hitTestElement(overlapping, centre, "surface", 1)).toEqual(
      ref("surface", top.id),
    );
    expect(listElements(overlapping, "surface")).toEqual([
      ref("surface", covered.id),
      ref("surface", top.id),
    ]);
  });
  it("picks no node for a zero, negative or NaN tolerance", () => {
    const onNose = { x: 0, y: -24 };
    expect(hitTestElement(model, onNose, "node", 0)).toBeNull();
    expect(hitTestElement(model, onNose, "node", -1)).toBeNull();
    expect(hitTestElement(model, onNose, "node", Number.NaN)).toBeNull();
    expect(hitTestElement(model, onNose, "node", 0.001)).toEqual(
      ref("node", "body/nose"),
    );
  });
});

describe("placed layer selection", () => {
  const cockpit = {
    kind: "cockpit" as const,
    id: "cockpit",
    name: "Cockpit",
    cockpit: "aegis" as const,
    x: 0,
    y: 18,
  };
  const withCockpit = { ...model, parts: [...model.parts, cockpit] };
  const circle = {
    kind: "circle",
    id: "disc",
    name: "Disc",
    x: 0,
    y: 18,
    radius: 5,
    appearance: "raised",
    colormap: "weapon",
  } as const;
  it("includes the exact disc edge and misses its bounding-box corners", () => {
    const disc = { ...model, parts: [circle] };
    expect(hitTestElement(disc, { x: 3, y: 22 }, "mesh", 1)).toEqual(
      ref("mesh", circle.id),
    );
    expect(hitTestElement(disc, { x: 3, y: 22.01 }, "mesh", 1)).toBeNull();
    expect(hitTestElement(disc, { x: -5, y: 13 }, "mesh", 1)).toBeNull();
  });
  it("picks the topmost selectable layer and skips only cockpits in Color", () => {
    const stack = { ...model, parts: [...model.parts, circle, cockpit] };
    expect(hitTestElement(stack, circle, "mesh", 1)).toEqual(
      ref("mesh", cockpit.id),
    );
    expect(hitTestElement(stack, circle, "mesh", 1, undefined, true)).toEqual(
      ref("mesh", circle.id),
    );
    expect(listElements(stack, "mesh")).toEqual([
      ref("mesh", PRIMARY_BODY_ID),
      ref("mesh", circle.id),
      ref("mesh", cockpit.id),
    ]);
    const covered = { ...model, parts: [circle, ...model.parts] };
    expect(hitTestElement(covered, circle, "mesh", 1)).toEqual(
      ref("mesh", PRIMARY_BODY_ID),
    );
  });
  it("can pick only mesh bodies underneath a cockpit", () => {
    expect(
      hitTestElement(withCockpit, { x: 0, y: 18 }, "mesh", 1, undefined, true),
    ).toEqual(ref("mesh", "body"));
    const cockpitOnly = { ...withCockpit, faces: [] };
    expect(
      hitTestElement(cockpitOnly, { x: 0, y: 18 }, "mesh", 1, undefined, true),
    ).toBeNull();
  });
  it("picks production silhouette above the body but misses its empty bounding corner", () => {
    expect(modelSchema.safeParse(withCockpit).success).toBe(true);
    expect(validateModel(withCockpit).valid).toBe(true);
    // Gold trim extends beyond the Aegis glass polygon.
    expect(
      hitTestElement(withCockpit, { x: 3.1 * 0.65, y: 18 }, "mesh", 1),
    ).toEqual(ref("mesh", "cockpit"));
    expect(hitTestElement(withCockpit, { x: 0, y: 18 }, "mesh", 1)).toEqual(
      ref("mesh", "cockpit"),
    );
    expect(
      hitTestElement(
        withCockpit,
        { x: 2.9 * 0.65, y: 18 - 8 * 0.65 },
        "mesh",
        1,
      ),
    ).toEqual(ref("mesh", "body"));
    expect(listElements(withCockpit, "mesh")).toEqual([
      ref("mesh", "body"),
      ref("mesh", "cockpit"),
    ]);
  });
});
