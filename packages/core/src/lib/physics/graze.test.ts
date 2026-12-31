import { describe, expect, it } from "vitest";
import { staticContact } from "./collision-geometry";
import type { CollisionBody } from "./collisions";
import { grazeScale } from "./graze";

function body(x: number, y: number, vx: number, vy: number): CollisionBody {
  const pose = { x, y, rotation: 0 };
  return {
    id: `${x},${y}`,
    kind: "dynamic",
    shape: { radius: 1 },
    start: pose,
    end: pose,
    vx,
    vy,
    spin: 0,
    mass: 1,
    inertia: 1,
  };
}
function scale(a: CollisionBody, b: CollisionBody) {
  const contact = staticContact(a.shape, a.end, b.shape, b.end);
  if (!contact) throw new Error("Expected first contact");
  return grazeScale(a, b, contact);
}

describe("grazeScale", () => {
  it.each([2, 8, 2000])("keeps a head-on strike at %s u/s", (speed) => {
    expect(scale(body(0, 0, 0, 0), body(2, 0, -speed, 0))).toBe(1);
  });
  it("keeps slow sustained contact at full strength", () => {
    expect(scale(body(0, 0, 0, 0), body(2, 0, -0.1, 0))).toBe(1);
  });
  it("scales a shallow pass progressively and preserves symmetry", () => {
    const a = body(0, 0, 0, 0);
    const shallow = body(2, 0, -4, 100);
    const deeper = body(2, 0, -20, 100);
    expect(scale(a, shallow)).toBeLessThan(scale(a, deeper));
    expect(scale(a, shallow)).toBeCloseTo(scale(shallow, a));
    expect(scale(a, shallow)).toBeLessThan(0.1);
  });
  it("does not miss a brief deep crossing between coarse samples", () => {
    expect(scale(body(0, 0, 0, 0), body(2, 0, -10000, 0))).toBe(1);
  });
});
