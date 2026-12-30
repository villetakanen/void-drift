import { describe, expect, it } from "vitest";
import { seedModel } from "./body";
import { validateModel } from "./model-validity";
import { link } from "./panels";
import { listSplitEdges, splitEdge } from "./split-edge";

describe("split edge", () => {
  it("keeps the original adjustment on both halves of each side", () => {
    const model = seedModel();
    for (const face of model.faces) {
      if (face.id === "body/face:nose:port-shoulder") face.shadeAdjustment = -1;
      if (face.id === "body/face:starboard-shoulder:nose")
        face.shadeAdjustment = 2;
    }
    const result = splitEdge(
      model,
      ["body/nose", "body/port-shoulder"],
      0.5,
      "cut",
    );
    if (!result.ok) throw new Error(result.reason);
    const halves = result.model.faces.filter((face) =>
      face.id.includes("/cut/"),
    );
    expect(halves.map((face) => face.shadeAdjustment)).toEqual([-1, -1, 2, 2]);
  });

  it("enumerates once in winding order and splits a mirrored edge into panels", () => {
    const model = seedModel();
    const edges = listSplitEdges(model);
    expect(edges[0]).toEqual(model.faces[0].nodes.slice(0, 2));
    const edge = edges.find(
      ([a, b]) =>
        model.nodes.find((n) => n.id === a)?.mirror &&
        model.nodes.find((n) => n.id === b)?.mirror,
    );
    if (!edge) throw new Error("Missing edge");
    const result = splitEdge(model, edge, 0.48, "split-test");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.t).toBe(0.5);
    expect(result.mirrorPoint).not.toBeNull();
    expect(result.cuts.length).toBeGreaterThanOrEqual(2);
    expect(result.model.panels.length).toBeGreaterThanOrEqual(2);
    expect(validateModel(result.model).valid).toBe(true);
  });

  it("reuses root anchors for a sub-edge and refuses a cut to the opposite vertex", () => {
    const model = seedModel();
    const edge = listSplitEdges(model).find(
      ([a, b]) =>
        model.nodes.find((n) => n.id === a)?.mirror &&
        model.nodes.find((n) => n.id === b)?.mirror,
    );
    if (!edge) throw new Error("Missing edge");
    const first = splitEdge(model, edge, 0.3, "first");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const locked = first.model.nodes.find((n) => n.id === "body/first/1");
    if (!locked?.edgeLock) throw new Error("Missing lock");
    const sub = splitEdge(
      first.model,
      [locked.edgeLock.start, locked.id],
      0.5,
      "second",
    );
    expect(sub.ok).toBe(true);
    if (!sub.ok) return;
    expect(sub.t).toBe(0.15);
    expect(
      sub.model.nodes.find((n) => n.id === "body/second/1")?.edgeLock,
    ).toEqual({ ...locked.edgeLock, t: 0.15 });
    const cut = listSplitEdges(first.model).find(
      (e) =>
        e.includes(locked.id) &&
        !e.includes(locked.edgeLock?.start ?? "") &&
        !e.includes(locked.edgeLock?.end ?? ""),
    );
    if (!cut) throw new Error("Missing cut");
    expect(splitEdge(first.model, cut, 0.5, "cut").ok).toBe(false);
  });
  it("splits the shared centreline once, making a panel on each side", () => {
    const model = seedModel();
    const result = splitEdge(model, ["body/nose", "body/spine"], 0.5, "centre");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const added = result.model.nodes.filter((n) => !model.nodes.includes(n));
    expect(added).toHaveLength(1);
    expect(added[0].mirror).toBeNull();
    expect(result.cuts).toHaveLength(2);
    expect(result.model.panels).toHaveLength(2);
    expect(validateModel(result.model).valid).toBe(true);
  });

  it("replaces both faces of a panel without disturbing unrelated panels", () => {
    const seed = seedModel();
    const front = link(seed, [
      "body/face:nose:port-shoulder",
      "body/face:port-shoulder:port-wing-tip",
    ]).model;
    const model = link(front, [
      "body/face:port-wing-root:port-transom",
      "body/face:port-transom:transom-centre",
    ]).model;
    expect(model.panels).toHaveLength(4);
    const result = splitEdge(
      model,
      ["body/spine", "body/port-shoulder"],
      0.5,
      "panel",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.model.panels.slice(2)).toEqual(model.panels.slice(2));
    expect(result.model.panels.slice(0, 2).map((p) => p.faces.length)).toEqual([
      4, 4,
    ]);
    expect(validateModel(result.model).valid).toBe(true);
  });

  it("refuses a sub-edge without an interior step", () => {
    const first = splitEdge(
      seedModel(),
      ["body/nose", "body/port-shoulder"],
      0.6,
      "first",
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const lock = first.model.nodes.find(
      (n) => n.id === "body/first/1",
    )?.edgeLock;
    if (!lock) throw new Error("Missing lock");
    expect(first.t).toBe(0.4);
    const second = splitEdge(
      first.model,
      ["body/first/1", lock.end],
      0.08,
      "second",
    );
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.t).toBe(0.45);
    const refused = splitEdge(
      second.model,
      ["body/first/1", "body/second/1"],
      0.5,
      "third",
    );
    expect(refused).toMatchObject({
      ok: false,
      reason: "No on-step position fits between these endpoints.",
    });
  });

  it("refuses the base of a self-twin face", () => {
    const seed = seedModel();
    const model = {
      ...seed,
      faces: [
        {
          id: "self",
          mesh: "body",
          nodes: [
            "body/nose",
            "body/starboard-shoulder",
            "body/port-shoulder",
          ] as [string, string, string],
        },
      ],
      panels: [],
    };
    expect(
      splitEdge(
        model,
        ["body/starboard-shoulder", "body/port-shoulder"],
        0.5,
        "self",
      ).ok,
    ).toBe(false);
  });
});
