import { expect, it } from "vitest";
import { evaluate } from "./bezier";
import { seedModel } from "./body";
import { curveControl, curveTarget, pullCurve } from "./curve-geometry";
import { outlineSides } from "./curve-outline";
import type { Model } from "./model-schema";
import { modelProblem } from "./model-validity";
import { setNodeAxis } from "./node-position";

const shoulder = "body/starboard-shoulder";
const tip = "body/starboard-wing-tip";
const root = "body/starboard-wing-root";
const nose = "body/nose";

function bothSmooth(model: Model) {
  const target = curveTarget(model, shoulder, tip);
  if (!target) throw new Error("Missing wing edge");
  const quadratic = pullCurve(model, target, 0.1);
  expect(quadratic.reason).toBeNull();
  const cubic = pullCurve(
    quadratic.model,
    {
      ...target,
      second: { guide: root, reach: 0.25 },
    },
    0.125,
  );
  expect(cubic.reason).toBeNull();
  return cubic.model;
}

it.each(["convex", "inward"])(
  "forms a %s sweep with compatible guides",
  (shape) => {
    // A narrow shoulder and a flared root put both guides outside the chord.
    const inward = shape === "inward";
    const model = bothSmooth(
      inward
        ? setNodeAxis(
            setNodeAxis(seedModel(2), [root], "y", 19),
            [root],
            "x",
            10,
          )
        : seedModel(),
    );
    const face = model.faces.find((f) => f.curves?.[0].smooth === shoulder);
    if (!face) throw new Error("Missing wing curve");
    const side = outlineSides(model, face)[face.nodes.indexOf(shoulder)];
    const { a, b, c, d } = side;
    const x = evaluate([a.x, b.x, c.x, d.x], 0.5);
    const y = evaluate([a.y, b.y, c.y, d.y], 0.5);
    const chordX = a.x + ((7 - a.x) * y) / 13;
    expect((x - chordX) * (inward ? -1 : 1)).toBeGreaterThan(0);
  },
);

it.each([
  [nose, -22],
  [root, 14],
] as const)(
  "follows a moved %s with independent mirrored reaches",
  (guide, y) => {
    const before = bothSmooth(seedModel());
    const moved = setNodeAxis(before, [guide], "y", y);
    expect(modelProblem(moved)).toBeNull();
    expect(moved.nodes.find((n) => n.id === guide)?.y).toBe(y);
    const curves = moved.faces.flatMap((f) => f.curves ?? []);
    expect(curves.map((c) => c.smooth).sort()).toEqual([
      "body/port-shoulder",
      shoulder,
    ]);
    for (const curve of curves) {
      const sign = curve.smooth === shoulder ? 1 : -1;
      expect(curve.reach).toBe(0.125);
      expect(curve.second?.reach).toBe(0.25);
      expect(curveControl(curve, moved.nodes)).toMatchObject({
        x: sign * (14 + 14 * 0.125),
        y: -(guide === nose ? y : -24) * 0.125,
      });
      expect(curveControl(curve, moved.nodes, true)).toMatchObject({
        x: sign * (7 + 3 * 0.25),
        y: 13 + (13 - (guide === root ? y : 13)) * 0.25,
      });
    }
  },
);
