import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHOULDER_WIDTH,
  faceCentroid,
  PRIMARY_BODY_ID,
  seedModel,
} from "./body";
import { resolveFaces } from "./model";
import {
  HEIGHT_MAX,
  HEIGHT_MIN,
  MIRROR_X_MIN,
  type Model,
  modelSchema,
  X_MAX,
} from "./model-schema";
import { validateModel } from "./model-validity";
import {
  addToSelection,
  clearHover,
  clearSelection,
  createSelectionState,
  currentSelection,
  dropUnresolved,
  isHover,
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
  openingSelection,
  resolvesInModel,
} from "./selection-model";
import {
  type ElementKind,
  type ElementRef,
  elementRefSchema,
  selectionStateSchema,
} from "./selection-schema";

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
const deepFreeze = <T>(value: T): T => {
  if (value && typeof value === "object") {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
};
const model = seedModel();

describe("selection schemas", () => {
  it("parses a valid state and a reference", () => {
    const state = addToSelection(
      setHover(createSelectionState("node"), ref("node", "nose")),
      nodes("a", "b"),
    );
    expect(selectionStateSchema.parse(state)).toEqual(state);
    expect(elementRefSchema.safeParse(ref("surface", "x")).success).toBe(true);
  });
  it("rejects empty ids, unknown kinds and numeric ids", () => {
    expect(elementRefSchema.safeParse(ref("node", "")).success).toBe(false);
    expect(elementRefSchema.safeParse({ kind: "edge", id: "a" }).success).toBe(
      false,
    );
    expect(elementRefSchema.safeParse({ kind: "node", id: 3 }).success).toBe(
      false,
    );
  });
  it("rejects duplicate ids in a selection and empty ids in it", () => {
    const base = createSelectionState();
    const dup = {
      ...base,
      selections: { ...base.selections, node: ["a", "a"] },
    };
    expect(selectionStateSchema.safeParse(dup).success).toBe(false);
    const empty = { ...base, selections: { ...base.selections, node: [""] } };
    expect(selectionStateSchema.safeParse(empty).success).toBe(false);
  });
  it("rejects a hover candidate of another kind than the mode", () => {
    const state = {
      ...createSelectionState("node"),
      hover: ref("surface", "f"),
    };
    expect(selectionStateSchema.safeParse(state).success).toBe(false);
  });
});

describe("operations", () => {
  const start = (mode: ElementKind = "surface") => createSelectionState(mode);

  it("creates an empty state", () => {
    const s = createSelectionState();
    expect(s.mode).toBe("node");
    expect(currentSelection(s)).toEqual([]);
    expect(s.hover).toBeNull();
  });
  it("replaces the selection exactly", () => {
    const s = replaceSelection(start(), faces("a", "b", "c"));
    expect(ids(currentSelection(replaceSelection(s, faces("d"))))).toEqual([
      "d",
    ]);
  });
  it("adds elements once", () => {
    const s = addToSelection(
      addToSelection(start(), faces("a")),
      faces("b", "a", "b"),
    );
    expect(ids(currentSelection(s))).toEqual(["a", "b"]);
  });
  it("removes elements and ignores unselected ones", () => {
    const s = replaceSelection(start(), faces("a", "b", "c"));
    expect(
      ids(currentSelection(removeFromSelection(s, faces("b", "zz")))),
    ).toEqual(["a", "c"]);
  });
  it("toggles each given element", () => {
    const s = toggleSelection(
      replaceSelection(start(), faces("a", "b")),
      faces("a", "c"),
    );
    expect(ids(currentSelection(s))).toEqual(["b", "c"]);
    expect(
      ids(currentSelection(toggleSelection(start(), faces("a", "a")))),
    ).toEqual(["a"]);
  });
  it("clears the selection and keeps the mode", () => {
    const s = clearSelection(replaceSelection(start(), faces("a", "b")));
    expect(currentSelection(s)).toEqual([]);
    expect(s.mode).toBe("surface");
  });
  it("sets and clears hover without touching the selection", () => {
    const sel = replaceSelection(start(), faces("a"));
    const hovered = setHover(sel, ref("surface", "b"));
    expect(hovered.hover).toEqual(ref("surface", "b"));
    expect(hovered.selections).toEqual(sel.selections);
    expect(isHover(hovered, ref("surface", "b"))).toBe(true);
    expect(isSelected(hovered, ref("surface", "a"))).toBe(true);
    const cleared = clearHover(hovered);
    expect(cleared.hover).toBeNull();
    expect(cleared.selections).toEqual(sel.selections);
    expect(setHover(hovered, ref("surface", "c")).hover?.id).toBe("c");
  });
  it("read helpers report only the current selection as selected", () => {
    const s = setMode(
      replaceSelection(createSelectionState("node"), nodes("n")),
      "surface",
    );
    expect(isSelected(s, ref("node", "n"))).toBe(false);
    expect(ids(selectionOf(s, "node"))).toEqual(["n"]);
    expect(currentSelection(s)).toEqual([]);
  });
});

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
  it("keeps the selection until the model drops an element (scenario)", () => {
    const s = setHover(
      replaceSelection(createSelectionState("surface"), faces("a", "b")),
      ref("surface", "b"),
    );
    const next = dropUnresolved(s, (r) => r.id !== "b");
    expect(ids(currentSelection(next))).toEqual(["a"]);
    expect(next.hover).toBeNull();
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
  it("keeps a surviving hover candidate", () => {
    const s = setHover(createSelectionState("node"), ref("node", "a"));
    expect(dropUnresolved(s, () => true)).toBe(s);
  });
  it("returns the same state when nothing changes", () => {
    const s = replaceSelection(createSelectionState("node"), nodes("a", "b"));
    expect(replaceSelection(s, nodes("a", "b"))).toBe(s);
    expect(addToSelection(s, nodes("a"))).toBe(s);
    expect(addToSelection(s, [])).toBe(s);
    expect(removeFromSelection(s, nodes("z"))).toBe(s);
    expect(toggleSelection(s, [])).toBe(s);
    expect(clearSelection(createSelectionState())).toEqual(
      createSelectionState(),
    );
    const empty = createSelectionState();
    expect(clearSelection(empty)).toBe(empty);
    expect(clearHover(empty)).toBe(empty);
  });
  it("never mutates its input", () => {
    let s = createSelectionState("surface");
    s = setHover(replaceSelection(s, faces("a", "b")), ref("surface", "c"));
    deepFreeze(s);
    const frozenArgs = deepFreeze(faces("a", "x"));
    expect(() => {
      replaceSelection(s, frozenArgs);
      addToSelection(s, frozenArgs);
      removeFromSelection(s, frozenArgs);
      toggleSelection(s, frozenArgs);
      clearSelection(s);
      setHover(s, ref("surface", "d"));
      clearHover(s);
      setMode(s, "node");
      dropUnresolved(s, () => false);
    }).not.toThrow();
    expect(ids(currentSelection(s))).toEqual(["a", "b"]);
  });
  it("every operation yields a valid state", () => {
    let s = createSelectionState("node");
    s = addToSelection(s, nodes("a", "b", "a"));
    s = toggleSelection(s, nodes("b", "c"));
    s = setHover(s, ref("node", "q"));
    expect(selectionStateSchema.safeParse(s).success).toBe(true);
    s = setMode(s, "mesh");
    expect(selectionStateSchema.safeParse(s).success).toBe(true);
  });
});

describe("scenarios", () => {
  it("select several, toggle and remove nodes", () => {
    const seven = ["a", "b", "c", "d", "e", "f", "g"];
    let s = replaceSelection(createSelectionState("node"), nodes(...seven));
    s = removeFromSelection(toggleSelection(s, nodes("a")), nodes("b"));
    expect(currentSelection(s)).toHaveLength(5);
    s = toggleSelection(s, nodes("a"));
    expect(currentSelection(s)).toHaveLength(6);
  });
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
  it("mesh select, remove and replace on the shared state", () => {
    let s = replaceSelection(createSelectionState("mesh"), [
      ref("mesh", PRIMARY_BODY_ID),
    ]);
    s = removeFromSelection(s, [ref("mesh", PRIMARY_BODY_ID)]);
    expect(currentSelection(s)).toEqual([]);
    s = replaceSelection(s, [ref("mesh", PRIMARY_BODY_ID)]);
    expect(isSelected(s, ref("mesh", PRIMARY_BODY_ID))).toBe(true);
  });
});

describe("opening selection", () => {
  it("opens with nothing selected", () => {
    const s = openingSelection(model);
    expect(s.mode).toBe("node");
    expect(currentSelection(s)).toEqual([]);
    expect(selectionOf(s, "surface")).toEqual([]);
    expect(selectionOf(s, "mesh")).toEqual([]);
  });
});

describe("stable identities", () => {
  it("lists unique non-empty ids for every element", () => {
    expect(model.nodes).toHaveLength(11);
    expect(model.faces).toHaveLength(10);
    expect(model.parts).toEqual([
      { kind: "mesh", id: PRIMARY_BODY_ID, name: "Hull", colormap: "ship" },
    ]);
    for (const kind of ["node", "surface", "mesh"] as const) {
      const list = ids(listElements(model, kind));
      expect(new Set(list).size).toBe(list.length);
      for (const id of list) expect(id.length).toBeGreaterThan(0);
    }
    expect(ids(listElements(model, "node"))).toEqual([
      "body/nose",
      "body/port-shoulder",
      "body/port-wing-tip",
      "body/port-wing-root",
      "body/port-transom",
      "body/transom-centre",
      "body/starboard-transom",
      "body/starboard-wing-root",
      "body/starboard-wing-tip",
      "body/starboard-shoulder",
      "body/spine",
    ]);
    expect(ids(listElements(model, "surface"))[0]).toBe(
      "body/face:nose:port-shoulder",
    );
    expect(ids(listElements(model, "surface"))[9]).toBe(
      "body/face:starboard-shoulder:nose",
    );
  });
  it("keeps the same ids when width or height change", () => {
    const base = shaped({}, 14);
    for (const [height, width] of [
      [HEIGHT_MAX, MIRROR_X_MIN],
      [HEIGHT_MIN, X_MAX],
    ]) {
      const heights = { "body/spine": height };
      const other = shaped(heights, width);
      for (const kind of ["node", "surface", "mesh"] as const)
        expect(listElements(other, kind)).toEqual(listElements(base, kind));
      expect(other.nodes.map((n) => n.id)).toEqual(base.nodes.map((n) => n.id));
      expect(other.faces.map((f) => f.id)).toEqual(base.faces.map((f) => f.id));
    }
  });
  it("keeps a selected face selected and reshaded while geometry changes", () => {
    const id = "body/face:port-shoulder:port-wing-tip";
    const s = replaceSelection(createSelectionState("surface"), faces(id));
    const next = shaped({ "body/spine": HEIGHT_MAX }, X_MAX);
    expect(dropUnresolved(s, modelResolver(next))).toBe(s);
    expect(next.faces.find((f) => f.id === id)).toBeDefined();
  });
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
  it("hits each face at its centroid", () => {
    for (const face of resolveFaces(model))
      expect(hitTestElement(model, faceCentroid(face), "surface", 1)).toEqual(
        ref("surface", face.id),
      );
  });
  it("hits the primary body inside it", () => {
    expect(hitTestElement(model, { x: 0, y: 5 }, "mesh", 1)).toEqual(
      ref("mesh", PRIMARY_BODY_ID),
    );
  });
  it("misses outside the body", () => {
    const far = { x: 100, y: 100 };
    expect(hitTestElement(model, far, "surface", 1)).toBeNull();
    expect(hitTestElement(model, far, "mesh", 1)).toBeNull();
    expect(hitTestElement(model, far, "node", 1)).toBeNull();
  });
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

  it("parses against the model schema", () => {
    expect(modelSchema.safeParse(model).success).toBe(true);
    expect(modelSchema.safeParse(other).success).toBe(true);
  });
  it("keeps ids unique across kinds within a model", () => {
    const all = (["node", "surface", "mesh"] as const).flatMap((kind) =>
      ids(listElements(model, kind)),
    );
    expect(new Set(all).size).toBe(all.length);
  });
  it("gives two models built with different mesh ids no id in common", () => {
    const all = (h: typeof model) =>
      (["node", "surface", "mesh"] as const).flatMap((kind) =>
        ids(listElements(h, kind)),
      );
    const first = new Set(all(model));
    for (const id of all(other)) expect(first.has(id)).toBe(false);
    expect(ids(listElements(other, "mesh"))).toEqual(["second"]);
  });
  it("names the owning mesh on every node and face", () => {
    for (const element of [...model.nodes, ...model.faces])
      expect(element.mesh).toBe(PRIMARY_BODY_ID);
    for (const element of [...other.nodes, ...other.faces])
      expect(element.mesh).toBe("second");
  });
  it("points mirrors and face nodes at elements of the same mesh", () => {
    const nodeIds = new Set(other.nodes.map((n) => n.id));
    for (const node of other.nodes)
      if (node.mirror) expect(nodeIds.has(node.mirror)).toBe(true);
    for (const face of other.faces)
      for (const id of face.nodes) expect(nodeIds.has(id)).toBe(true);
    const twin = mirrorOf(other, ref("surface", other.faces[0].id));
    expect(twin).toEqual(ref("surface", other.faces[9].id));
  });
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

describe("mirror geometry", () => {
  it("pairs every node reciprocally and reflects it across x = 0", () => {
    for (const width of [MIRROR_X_MIN, 14, X_MAX]) {
      const h = shaped({ "body/spine": 3 }, width);
      const byId = new Map(h.nodes.map((n) => [n.id, n]));
      for (const node of h.nodes) {
        const twinRef = mirrorOf(h, ref("node", node.id));
        if (node.mirror === null) {
          expect(twinRef).toBeNull();
          expect(node.x).toBe(0);
          continue;
        }
        expect(twinRef).toEqual(ref("node", node.mirror));
        const twin = byId.get(node.mirror);
        expect(twin).toBeDefined();
        expect(mirrorOf(h, ref("node", node.mirror))).toEqual(
          ref("node", node.id),
        );
        expect(twin?.x).toBe(-node.x);
        expect(twin?.y).toBe(node.y);
        expect(twin?.z).toBe(node.z);
      }
    }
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
  it("finds nothing without faces", () => {
    const bare = { ...model, faces: [] };
    expect(hitTestElement(bare, { x: 0, y: 5 }, "surface", 1)).toBeNull();
    expect(hitTestElement(bare, { x: 0, y: 5 }, "mesh", 1)).toBeNull();
  });
  it("finds no mesh when the model has none", () => {
    const bare = { ...model, parts: [] };
    expect(hitTestElement(bare, { x: 0, y: 5 }, "mesh", 1)).toBeNull();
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
