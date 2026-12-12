import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import {
  faceTwin,
  isPanelFlat,
  meshOutlines,
  panelPlane,
  panelsOfNode,
  resolveFaces,
  twinPanel,
} from "./model";
import { type Model, modelSchema } from "./model-schema";
import { validateModel } from "./model-validity";

const id = (name: string) => `body/${name}`;
const seed = seedModel();
// The port and starboard faces from the nose to the shoulders and from the
// shoulders to the wing tips.
const PORT = [
  id("face:nose:port-shoulder"),
  id("face:port-shoulder:port-wing-tip"),
];
const STARBOARD = [
  id("face:starboard-wing-tip:starboard-shoulder"),
  id("face:starboard-shoulder:nose"),
];
const withPanels = (...panels: string[][]): Model => ({
  ...seed,
  panels: panels.map((faces) => ({ faces })),
});
const withNodes = (
  model: Model,
  changes: Record<string, Partial<Model["nodes"][number]>>,
): Model => ({
  ...model,
  nodes: model.nodes.map((node) =>
    changes[node.id] ? { ...node, ...changes[node.id] } : node,
  ),
});
const issues = (model: Model) => validateModel(model).issues;

describe("edge lock validity", () => {
  it("accepts interpolated off-step positions and rejects broken locks", () => {
    const start = seed.nodes.find((node) => node.id === id("nose"));
    const end = seed.nodes.find((node) => node.id === id("spine"));
    if (!start || !end) throw new Error("Missing seed anchors");
    const locked = {
      id: id("locked"),
      mesh: start.mesh,
      mirror: null,
      x: 0,
      y: start.y + 0.3 * (end.y - start.y),
      z: start.z + 0.3 * (end.z - start.z),
      edgeLock: { start: start.id, end: end.id, t: 0.3 },
    };
    const model = { ...seed, nodes: [...seed.nodes, locked] };
    expect(issues(model)).toEqual([]);
    expect(modelSchema.safeParse(model).success).toBe(true);
    expect(
      issues(withNodes(model, { [locked.id]: { y: locked.y + 1 } })),
    ).toContain(`Edge lock position differs: ${locked.id}`);
    expect(
      issues(
        withNodes(model, {
          [locked.id]: { edgeLock: { ...locked.edgeLock, start: locked.id } },
        }),
      ),
    ).toContain(`Invalid edge lock: ${locked.id}`);
    expect(
      modelSchema.safeParse(
        withNodes(model, {
          [locked.id]: { edgeLock: { ...locked.edgeLock, t: 1 } },
        }),
      ).success,
    ).toBe(false);
  });
});

describe("derived facts", () => {
  it("resolves each face's vertices, normal, side and shade from its nodes", () => {
    const faces = resolveFaces(seed);
    expect(faces.map((face) => face.side)).toEqual([
      ...Array(5).fill("port"),
      ...Array(5).fill("starboard"),
    ]);
    for (const face of faces) {
      expect(face.normal).toEqual({ x: 0, y: 0, z: 1 });
      expect(face.shade).toBe(5);
    }
    const raised = resolveFaces(withNodes(seed, { [id("spine")]: { z: 6 } }));
    expect(raised[0].vertices[0]).toEqual({ x: 0, y: 0, z: 6 });
    expect(raised[0].normal.z).toBeGreaterThan(0);
  });

  it("pairs each face with its mirror twin", () => {
    seed.faces.forEach((face, i) => {
      expect(faceTwin(seed, face.id)).toBe(seed.faces[9 - i].id);
    });
    expect(faceTwin(seed, "missing")).toBeNull();
    // A face whose nodes are their own twins is its own twin.
    const centre: Model = {
      ...seed,
      faces: [
        {
          id: id("centre"),
          mesh: "body",
          nodes: [id("nose"), id("port-shoulder"), id("starboard-shoulder")],
        },
      ],
    };
    expect(faceTwin(centre, id("centre"))).toBe(id("centre"));
  });

  it("finds a panel's twin panel, plane and a node's panels", () => {
    const model = withPanels(PORT, STARBOARD);
    const [port, starboard] = model.panels;
    expect(twinPanel(model, port)).toBe(starboard);
    expect(twinPanel(model, starboard)).toBe(port);
    expect(twinPanel(withPanels(PORT), model.panels[0])).toBeNull();
    expect(panelPlane(model, port)).toEqual({ a: 0, b: 0, c: 0 });
    expect(panelsOfNode(model, id("nose"))).toEqual([port, starboard]);
    expect(panelsOfNode(model, id("port-wing-tip"))).toEqual([port]);
    expect(panelsOfNode(model, id("transom-centre"))).toEqual([]);
    // Panels' "first-selected plane" scenario: the nose at 6, the tips below.
    const tilted = withNodes(model, {
      [id("nose")]: { z: 6 },
      [id("port-wing-tip")]: { z: -3.25 },
      [id("starboard-wing-tip")]: { z: -3.25 },
    });
    expect(isPanelFlat(tilted, port)).toBe(true);
    const plane = panelPlane(tilted, port);
    expect(plane?.a).toBeCloseTo(0);
    expect(plane?.b).toBeCloseTo(-0.25);
  });

  it("outlines a mesh along its boundary edges", () => {
    expect(meshOutlines(seed, "body")[0][0]).toEqual({ x: 0, y: -24 });
    expect(meshOutlines(seed, "missing")).toEqual([]);
  });
});

describe("validateModel", () => {
  it("accepts the seed, cockpits, panels and any height in range", () => {
    expect(validateModel(seed)).toEqual({ valid: true, issues: [] });
    const model = withNodes(withPanels(PORT, STARBOARD), {
      [id("spine")]: { z: 3.12 },
      [id("nose")]: { z: 3.12 },
      [id("port-shoulder")]: { z: 3.12 },
      [id("starboard-shoulder")]: { z: 3.12 },
      [id("port-wing-tip")]: { z: 3.12 },
      [id("starboard-wing-tip")]: { z: 3.12 },
    });
    expect(modelSchema.parse(model)).toEqual(model);
    expect(issues(model)).toEqual([]);
    const cockpits: Model = {
      ...seed,
      parts: [
        ...seed.parts,
        {
          kind: "cockpit",
          id: "a",
          name: "Cockpit",
          cockpit: "aegis",
          x: 0,
          y: 4,
        },
        {
          kind: "cockpit",
          id: "b",
          name: "Cockpit",
          cockpit: "daehan",
          x: 0,
          y: 10,
        },
      ],
    };
    expect(issues(cockpits)).toEqual([]);
    expect(issues({ ...seed, parts: [], nodes: [], faces: [] })).toEqual([]);
  });

  it("rejects distinct overlapping faces in one mesh but permits layered meshes", () => {
    const first = seed.faces[0];
    const duplicate = { ...first, id: id("duplicate-face") };
    expect(issues({ ...seed, faces: [...seed.faces, duplicate] })).toContain(
      `Faces overlap: ${first.id}, ${duplicate.id}`,
    );
    const other = seedModel(14, "other");
    expect(
      issues({
        ...seed,
        parts: [...seed.parts, ...other.parts],
        nodes: [...seed.nodes, ...other.nodes],
        faces: [...seed.faces, ...other.faces],
        panels: [],
      }),
    ).toEqual([]);
  });

  it("rejects an identity used twice, whatever the kinds", () => {
    const twice: Model = {
      ...seed,
      parts: [
        ...seed.parts,
        {
          kind: "cockpit",
          id: id("nose"),
          name: "Cockpit",
          cockpit: "lhi",
          x: 0,
          y: 0,
        },
      ],
    };
    expect(issues(twice)).toEqual([`Duplicate identity: ${id("nose")}`]);
  });

  it("rejects nodes and faces that name no mesh, or name a cockpit", () => {
    const cockpitOwner: Model = {
      ...seed,
      parts: [
        {
          kind: "cockpit",
          id: "body",
          name: "Cockpit",
          cockpit: "aegis",
          x: 0,
          y: 0,
        },
      ],
    };
    expect(issues(cockpitOwner)).toContain(
      `Node names no mesh in the model: ${id("nose")}`,
    );
    expect(issues(cockpitOwner)).toContain(
      `Face names no mesh in the model: ${seed.faces[0].id}`,
    );
  });

  it("rejects a face without three different nodes of its own mesh", () => {
    const [first] = seed.faces;
    const repeat = {
      ...seed,
      faces: [
        { ...first, nodes: [first.nodes[0], first.nodes[0], first.nodes[2]] },
      ],
    } as Model;
    expect(issues(repeat)).toEqual([
      `Face needs three different nodes of its mesh: ${first.id}`,
    ]);
    const other = seedModel(14, "other");
    const foreign: Model = {
      ...seed,
      parts: [...seed.parts, ...other.parts],
      nodes: [...seed.nodes, ...other.nodes],
      faces: [
        {
          ...first,
          nodes: [first.nodes[0], "other/port-shoulder", first.nodes[2]],
        },
      ],
      panels: [],
    };
    expect(issues(foreign)).toEqual([
      `Face needs three different nodes of its mesh: ${first.id}`,
    ]);
  });

  it("rejects a mirror twin that does not name the node back", () => {
    const oneWay = withNodes(seed, {
      [id("port-shoulder")]: { mirror: id("port-wing-tip") },
    });
    expect(issues(oneWay)).toContain(
      `Mirror twin does not name it back: ${id("port-shoulder")}`,
    );
    const self = withNodes(seed, { [id("nose")]: { mirror: id("nose") } });
    expect(issues(self)).toEqual([
      `Mirror twin does not name it back: ${id("nose")}`,
    ]);
  });

  it("rejects panels that are too small, mixed, shared, unpaired or bent", () => {
    expect(issues(withPanels([PORT[0]], [STARBOARD[1]]))).toContain(
      "Panel 1 needs two or more faces of one mesh",
    );
    expect(issues(withPanels([PORT[0], "missing"]))).toContain(
      "Panel 1 needs two or more faces of one mesh",
    );
    expect(issues(withPanels(PORT, [PORT[1], STARBOARD[0]]))).toContain(
      `Panel 2 shares a face with another panel: ${PORT[1]}`,
    );
    expect(issues(withPanels(PORT))).toEqual(["Panel 1 has no twin panel"]);
    const bent = withNodes(withPanels(PORT, STARBOARD), {
      [id("port-shoulder")]: { z: 2 },
      [id("starboard-shoulder")]: { z: 2 },
    });
    expect(issues(bent)).toEqual([
      "Panel 1 is not flat",
      "Panel 2 is not flat",
    ]);
    // A panel holding each face's twin is its own twin.
    expect(issues(withPanels([PORT[0], STARBOARD[1]]))).toEqual([]);
  });

  it("rejects positions that break Symmetry, Ranges or Valid shape", () => {
    expect(issues(withNodes(seed, { [id("nose")]: { x: 1 } }))).toEqual([
      `Centreline node off the centreline: ${id("nose")}`,
    ]);
    expect(issues(withNodes(seed, { [id("nose")]: { y: -64.25 } }))).toEqual([
      `Node out of range: ${id("nose")}`,
    ]);
    expect(issues(withNodes(seed, { [id("nose")]: { y: -24.1 } }))).toEqual([]);
    expect(
      issues(withNodes(seed, { [id("port-shoulder")]: { z: 1 } })),
    ).toEqual([
      `Mirror twins differ: ${id("port-shoulder")}`,
      `Mirror twins differ: ${id("starboard-shoulder")}`,
    ]);
    const near = withNodes(seed, {
      [id("port-transom")]: { x: 0 },
      [id("starboard-transom")]: { x: 0 },
    });
    expect(issues(near)).toContain(
      `Mirrored node too near the centreline: ${id("port-transom")}`,
    );
    const folded = withNodes(seed, {
      [id("port-wing-root")]: { x: -9 },
      [id("starboard-wing-root")]: { x: 9 },
    });
    expect(issues(folded)).toContain(
      `Face folds or collapses: ${id("face:port-wing-tip:port-wing-root")}`,
    );
  });
});
