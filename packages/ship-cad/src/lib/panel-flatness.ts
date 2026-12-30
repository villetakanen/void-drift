import { panelPlane } from "./model";
import type { Model, ModelNode, Panel } from "./model-schema";

// Panel flatness: which heights change, after an edit of node positions or a
// Link, so that every panel's nodes lie in its plane. Heights only; plan
// positions are the caller's. Ranges, symmetry limits and Valid shape are the
// caller's to check: the choice of nodes here ignores them, so the same nodes
// move throughout a drag.
//
// Each panel's flatness is linear in its nodes' heights. Three nodes of a
// non-degenerate face span the panel's plane in plan, so every other node `i`
// of the panel lies in it when `z_i = λ1 z_1 + λ2 z_2 + λ3 z_3`, with `λ` its
// barycentric coordinates in plan. A node and its mirror twin always share one
// height, so the unknowns are one height per mirror pair or centreline node.

// A height an adjustment gives is the plane's height rounded to this many
// decimals, so solver noise (3.1200000000000001) reads as the plane's value.
// The rounding stays far inside the model's PLANE_TOLERANCE.
const EXACT_DECIMALS = 1e9;
// Below this, a height difference, pivot or residual counts as zero.
const EPSILON = 1e-9;
// A residual above this makes a system inconsistent.
const RESIDUAL = 1e-7;

// A plane's height, free of the edit step, without solver noise or -0.
export function exactHeight(z: number): number {
  return Math.round(z * EXACT_DECIMALS) / EXACT_DECIMALS + 0;
}

// What an edit asks of the heights. Each node's mirror twin is set with it.
export type FlatnessEdit = {
  // Heights the edit sets. They never change and are not counted.
  pinned?: ReadonlyMap<string, number>;
  // Nodes whose plan position the edit set: their heights follow the panels
  // and are not counted. Each maps to the height preferred where the panels
  // leave it open, such as its panel's plane before the edit.
  free?: ReadonlyMap<string, number>;
};

// The nodes an adjustment lets move, one per mirror pair or centreline node.
// A choice made at one value can be applied at another, so a drag keeps it.
export type FlatnessChoice = readonly string[];

type Classes = {
  // Node identity to its class index.
  of: Map<string, number>;
  // Each class's nodes, the earlier in model order first; classes are in the
  // model's node order of their first node.
  members: string[][];
  // Each class's current height.
  heights: number[];
};

function classesOf(model: Model): Classes {
  const of = new Map<string, number>();
  const members: string[][] = [];
  const heights: number[] = [];
  for (const node of model.nodes) {
    if (of.has(node.id)) continue;
    const index = members.length;
    const ids = node.mirror ? [node.id, node.mirror] : [node.id];
    for (const id of ids) of.set(id, index);
    members.push(ids);
    heights.push(node.z);
  }
  return { of, members, heights };
}

// One flatness equation: Σ coefficient × class height = 0.
type Equation = Map<number, number>;

// Every panel's flatness equations, from the plan positions in the model.
function equationsOf(model: Model, classes: Classes): Equation[] {
  const nodes = new Map(model.nodes.map((node) => [node.id, node]));
  const faces = new Map(model.faces.map((face) => [face.id, face]));
  const equations: Equation[] = [];
  for (const panel of model.panels) {
    // The panel's nodes in model node order, whatever its faces' order.
    const ids = new Set(
      panel.faces.flatMap((id) => faces.get(id)?.nodes ?? []),
    );
    const points = model.nodes.filter((node) => ids.has(node.id));
    const base = basisOf(model, panel, nodes);
    if (!base) continue;
    const [p, q, r] = base;
    const det = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    for (const node of points) {
      if (base.includes(node)) continue;
      const lq =
        ((node.x - p.x) * (r.y - p.y) - (node.y - p.y) * (r.x - p.x)) / det;
      const lr =
        ((q.x - p.x) * (node.y - p.y) - (q.y - p.y) * (node.x - p.x)) / det;
      const equation: Equation = new Map();
      const add = (id: string, coefficient: number) => {
        const index = classes.of.get(id) as number;
        equation.set(index, (equation.get(index) ?? 0) + coefficient);
      };
      add(node.id, 1);
      add(p.id, -(1 - lq - lr));
      add(q.id, -lq);
      add(r.id, -lr);
      equations.push(equation);
    }
  }
  for (const node of model.nodes) {
    const lock = node.edgeLock;
    if (!lock) continue;
    const equation: Equation = new Map();
    for (const [id, coefficient] of [
      [node.id, 1],
      [lock.start, -(1 - lock.t)],
      [lock.end, -lock.t],
    ] as const) {
      const index = classes.of.get(id) as number;
      equation.set(index, (equation.get(index) ?? 0) + coefficient);
    }
    equations.push(equation);
  }
  return equations;
}

// The first face of the panel, in model face order, that spans an area in
// plan. The order the panel lists its faces in never changes it.
function basisOf(
  model: Model,
  panel: Panel,
  nodes: ReadonlyMap<string, ModelNode>,
): [ModelNode, ModelNode, ModelNode] | null {
  const members = new Set(panel.faces);
  for (const face of model.faces) {
    if (!members.has(face.id)) continue;
    const points = face.nodes.map((node) => nodes.get(node));
    if (points.some((point) => !point)) continue;
    const [p, q, r] = points as ModelNode[];
    const det = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    if (Math.abs(det) > EPSILON) return [p, q, r];
  }
  return null;
}

// Solves the square system `A x = b` by Gaussian elimination; null when it is
// singular.
function solveSquare(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  const rows = matrix.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < n; col++) {
    let best = col;
    for (let i = col + 1; i < n; i++)
      if (Math.abs(rows[i][col]) > Math.abs(rows[best][col])) best = i;
    if (Math.abs(rows[best][col]) < EPSILON) return null;
    [rows[col], rows[best]] = [rows[best], rows[col]];
    for (let i = 0; i < n; i++) {
      if (i === col) continue;
      const factor = rows[i][col] / rows[col][col];
      for (let j = col; j <= n; j++) rows[i][j] -= factor * rows[col][j];
    }
  }
  return rows.map((row, i) => row[n] / row[i]);
}

// The smallest change `d` (in the sum of squares) with `A d = b`, or null when
// no change satisfies it. `A` has `n` columns.
function smallestChange(
  matrix: number[][],
  rhs: number[],
  n: number,
): number[] | null {
  const rows = matrix.map((row, i) => [...row, rhs[i]]);
  const pivots: number[] = [];
  let rank = 0;
  for (let col = 0; col < n && rank < rows.length; col++) {
    let best = rank;
    for (let i = rank + 1; i < rows.length; i++)
      if (Math.abs(rows[i][col]) > Math.abs(rows[best][col])) best = i;
    if (Math.abs(rows[best][col]) < EPSILON) continue;
    [rows[rank], rows[best]] = [rows[best], rows[rank]];
    const pivot = rows[rank][col];
    for (let j = col; j <= n; j++) rows[rank][j] /= pivot;
    for (let i = 0; i < rows.length; i++) {
      if (i === rank) continue;
      const factor = rows[i][col];
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) rows[i][j] -= factor * rows[rank][j];
    }
    pivots.push(col);
    rank++;
  }
  for (let i = rank; i < rows.length; i++)
    if (Math.abs(rows[i][n]) > RESIDUAL) return null;
  // Pivot unknowns are `r - R t` in the free unknowns `t`; the smallest change
  // solves `(I + RᵀR) t = Rᵀ r`.
  const free = [...Array(n).keys()].filter((col) => !pivots.includes(col));
  const r = pivots.map((_, k) => rows[k][n]);
  const R = pivots.map((_, k) => free.map((col) => rows[k][col]));
  let t: number[] = [];
  if (free.length) {
    const normal = free.map((_, i) =>
      free.map(
        (_, j) =>
          (i === j ? 1 : 0) + R.reduce((sum, row) => sum + row[i] * row[j], 0),
      ),
    );
    const solved = solveSquare(
      normal,
      free.map((_, i) => R.reduce((sum, row, k) => sum + row[i] * r[k], 0)),
    );
    if (!solved) return null;
    t = solved;
  }
  const change = new Array<number>(n).fill(0);
  free.forEach((col, i) => {
    change[col] = t[i];
  });
  pivots.forEach((col, k) => {
    change[col] = r[k] - R[k].reduce((sum, value, i) => sum + value * t[i], 0);
  });
  return change;
}

// The heights of every class with the edit's pinned and preferred heights.
type Setup = {
  model: Model;
  classes: Classes;
  equations: Equation[];
  // Each class's height before the adjustment: pinned, preferred or current.
  start: number[];
  // Classes the edit pins or frees; neither is counted.
  pinned: Set<number>;
  free: Set<number>;
};

function setupOf(model: Model, edit: FlatnessEdit): Setup {
  const classes = classesOf(model);
  const start = [...classes.heights];
  const pinned = new Set<number>();
  const free = new Set<number>();
  const classOf = (id: string) => {
    const index = classes.of.get(id);
    if (index === undefined) throw new RangeError(`Unknown node: ${id}`);
    return index;
  };
  for (const [id, z] of edit.pinned ?? []) {
    const index = classOf(id);
    pinned.add(index);
    start[index] = z;
  }
  for (const [id, z] of edit.free ?? []) {
    const index = classOf(id);
    if (pinned.has(index)) continue;
    free.add(index);
    start[index] = z;
  }
  return {
    model,
    classes,
    equations: equationsOf(model, classes),
    start,
    pinned,
    free,
  };
}

// The heights of every class when the given classes, and the free ones, may
// move; null when no such heights keep every panel flat.
function solveFor(setup: Setup, moving: readonly number[]): number[] | null {
  const derived = setup.model.nodes
    .filter((node) => node.edgeLock)
    .map((node) => setup.classes.of.get(node.id) as number)
    .filter((index) => !setup.pinned.has(index));
  const unknowns = [...new Set([...setup.free, ...moving, ...derived])];
  const column = new Map(unknowns.map((index, col) => [index, col]));
  const matrix: number[][] = [];
  const rhs: number[] = [];
  for (const equation of setup.equations) {
    const row = new Array<number>(unknowns.length).fill(0);
    let residual = 0;
    for (const [index, coefficient] of equation) {
      residual += coefficient * setup.start[index];
      const col = column.get(index);
      if (col !== undefined) row[col] += coefficient;
    }
    matrix.push(row);
    rhs.push(-residual);
  }
  const change = smallestChange(matrix, rhs, unknowns.length);
  if (!change) return null;
  const heights = [...setup.start];
  unknowns.forEach((index, col) => {
    heights[index] = exactHeight(setup.start[index] + change[col]);
  });
  // The rounded heights must still satisfy every equation.
  for (const equation of setup.equations) {
    let residual = 0;
    for (const [index, coefficient] of equation)
      residual += coefficient * heights[index];
    if (Math.abs(residual) > RESIDUAL * 10) return null;
  }
  return heights;
}

// Classes that may have to move: those of panels reached from the edited
// nodes through shared nodes, other than the edited ones, in node order.
function candidatesOf(setup: Setup): number[] {
  const { model, classes } = setup;
  const faces = new Map(model.faces.map((face) => [face.id, face]));
  const panelClasses = model.panels.map(
    (panel) =>
      new Set(
        panel.faces.flatMap((id) =>
          (faces.get(id)?.nodes ?? []).map(
            (node) => classes.of.get(node) as number,
          ),
        ),
      ),
  );
  const reached = new Set([...setup.pinned, ...setup.free]);
  const open = [...panelClasses.keys()];
  for (let grew = true; grew; ) {
    grew = false;
    for (const node of model.nodes) {
      if (!node.edgeLock) continue;
      const indices = [node.id, node.edgeLock.start, node.edgeLock.end].map(
        (id) => classes.of.get(id) as number,
      );
      if (indices.some((index) => reached.has(index))) {
        for (const index of indices)
          if (!reached.has(index)) {
            reached.add(index);
            grew = true;
          }
      }
    }
    for (let i = open.length - 1; i >= 0; i--) {
      const members = panelClasses[open[i]];
      if (![...members].some((index) => reached.has(index))) continue;
      for (const index of members) reached.add(index);
      open.splice(i, 1);
      grew = true;
    }
  }
  return [...reached]
    .filter(
      (index) =>
        !setup.pinned.has(index) &&
        !setup.free.has(index) &&
        !model.nodes.find((node) => node.id === classes.members[index][0])
          ?.edgeLock,
    )
    .sort((a, b) => a - b);
}

// Every set of candidates whose nodes, counting mirror twins, number `cost`,
// in lexicographic order of node order.
function* subsetsOfCost(
  candidates: readonly number[],
  weights: readonly number[],
  cost: number,
  from = 0,
): Generator<number[]> {
  if (cost === 0) {
    yield [];
    return;
  }
  for (let i = from; i < candidates.length; i++) {
    const weight = weights[i];
    if (weight > cost) continue;
    for (const rest of subsetsOfCost(candidates, weights, cost - weight, i + 1))
      yield [candidates[i], ...rest];
  }
}

type Result = { moving: number[]; heights: number[]; largest: number };

// Constraint 3: walking the model's node order, the first node on which the
// results differ and one of them leaves where it was decides for that one.
function earlierStays(setup: Setup, a: Result, b: Result): boolean {
  for (const [index, before] of setup.classes.heights.entries()) {
    const za = a.heights[index];
    const zb = b.heights[index];
    if (Math.abs(za - zb) <= EPSILON) continue;
    const aStays = Math.abs(za - before) <= EPSILON;
    const bStays = Math.abs(zb - before) <= EPSILON;
    if (aStays !== bStays) return aStays;
  }
  return false;
}

// The heights the Constraints order prefers, ignoring ranges, with the
// classes they move. Null when no heights keep every panel flat.
//
// The search tries every set of candidate nodes in order of how many nodes it
// moves (each mirror twin counted), stopping at the first count that keeps
// every panel flat, and solves each set's linear system. For `k` candidate
// mirror pairs and centreline nodes this is at most `2^k` solves of a system
// with one row per panel node beyond its first face and one column per moving
// class, so roughly O(2^k · e · k²) for `e` equations. The candidates are the
// nodes of panels reached from the edited nodes, so for the seeded mesh `k` is
// at most 7. The enumeration and each tie-break are deterministic.
function choose(setup: Setup): Result | null {
  const candidates = candidatesOf(setup);
  const weights = candidates.map(
    (index) => setup.classes.members[index].length,
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let best: Result | null = null;
  let bestCost = Infinity;
  for (let cost = 0; cost <= total; cost++) {
    for (const moving of subsetsOfCost(candidates, weights, cost)) {
      const heights = solveFor(setup, moving);
      if (!heights) continue;
      const changed = heights.map((height, index) =>
        Math.abs(height - setup.classes.heights[index]),
      );
      if (moving.some((index) => changed[index] <= EPSILON)) continue;
      const count = changed.reduce(
        (sum, change, index) =>
          sum +
          (change > EPSILON &&
          !setup.pinned.has(index) &&
          !setup.free.has(index)
            ? setup.classes.members[index].length
            : 0),
        0,
      );
      const changes = changed.filter(
        (_, index) => !setup.pinned.has(index) && !setup.free.has(index),
      );
      const result = { moving, heights, largest: Math.max(0, ...changes) };
      if (
        !best ||
        count < bestCost ||
        (count === bestCost &&
          (result.largest < best.largest - EPSILON ||
            (Math.abs(result.largest - best.largest) <= EPSILON &&
              earlierStays(setup, result, best))))
      ) {
        best = result;
        bestCost = count;
      }
    }
    if (cost > bestCost) break;
  }
  return best;
}

// Update the plan coordinates before building panel equations.
export function followEdgeLocks(model: Model): Model {
  const byId = new Map(model.nodes.map((node) => [node.id, node]));
  return {
    ...model,
    nodes: model.nodes.map((node) => {
      if (!node.edgeLock) return node;
      const { start, end, t } = node.edgeLock;
      const a = byId.get(start);
      const b = byId.get(end);
      if (!a || !b) return node;
      const x = a.x + t * (b.x - a.x);
      const y = a.y + t * (b.y - a.y);
      return x === node.x && y === node.y ? node : { ...node, x, y };
    }),
  };
}

// The model with the given class heights; nodes whose height is unchanged
// keep their object.
function withHeights(setup: Setup, heights: readonly number[]): Model {
  const { model, classes } = setup;
  const nodes = model.nodes.map((node) => {
    const z = heights[classes.of.get(node.id) as number];
    return z === node.z ? node : { ...node, z };
  });
  const byId = new Map(nodes.map((node) => [node.id, node]));
  return {
    ...model,
    nodes: nodes.map((node) => {
      if (!node.edgeLock) return node;
      const { start, end, t } = node.edgeLock;
      const a = byId.get(start);
      const b = byId.get(end);
      if (!a || !b) return node;
      const x = a.x + t * (b.x - a.x);
      const y = a.y + t * (b.y - a.y);
      const z = a.z + t * (b.z - a.z);
      return x === node.x && y === node.y && z === node.z
        ? node
        : { ...node, x, y, z };
    }),
  };
}

// The nodes the Constraints order lets move for this edit, ignoring ranges,
// or null when no heights keep every panel flat.
export function chooseAdjustment(
  model: Model,
  edit: FlatnessEdit,
): FlatnessChoice | null {
  const setup = setupOf(model, edit);
  const result = choose(setup);
  return result?.moving.map((index) => setup.classes.members[index][0]) ?? null;
}

// The model with the edit's heights and every panel flat again: pinned nodes
// at the heights set, free nodes on their panels, and only the chosen nodes
// (or, without a choice, the ones the Constraints order prefers) moved. The
// plan positions are the model's. Null when those nodes cannot keep every
// panel flat. Ranges are not checked.
export function adjustHeights(
  model: Model,
  edit: FlatnessEdit,
  choice?: FlatnessChoice,
): Model | null {
  const setup = setupOf(model, edit);
  if (choice) {
    const moving = choice.map((id) => {
      const index = setup.classes.of.get(id);
      if (index === undefined) throw new RangeError(`Unknown node: ${id}`);
      return index;
    });
    const heights = solveFor(
      setup,
      moving.filter((index) => !setup.pinned.has(index)),
    );
    return heights && withHeights(setup, heights);
  }
  const result = choose(setup);
  return result && withHeights(setup, result.heights);
}

// The height a node's panel's plane has at a plan position: the first panel,
// in model order, holding a face of the node. The node's own height when it
// is in no panel.
export function planeHeightAt(
  model: Model,
  nodeId: string,
  at: { x: number; y: number },
): number {
  const node = model.nodes.find((n) => n.id === nodeId);
  if (!node) throw new RangeError(`Unknown node: ${nodeId}`);
  const faces = new Set(
    model.faces.filter((f) => f.nodes.includes(nodeId)).map((f) => f.id),
  );
  for (const panel of model.panels) {
    if (!panel.faces.some((id) => faces.has(id))) continue;
    const plane = panelPlane(model, panel);
    if (plane) return exactHeight(plane.a * at.x + plane.b * at.y + plane.c);
  }
  return node.z;
}
