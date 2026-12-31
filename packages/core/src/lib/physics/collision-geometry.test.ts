import { describe, expect, it } from "vitest";
import {
  closestSurface,
  staticContact,
  surfaceClearance,
  sweepContact,
  sweepRecontact,
} from "./collision-geometry";

const pose = (x: number, y: number, rotation = 0) => ({ x, y, rotation });
const circle = { radius: 1 };
const bar = {
  radius: Math.sqrt(5),
  pieces: [
    [
      [-2, -1],
      [2, -1],
      [2, 1],
      [-2, 1],
    ],
  ],
} as const;

describe("collision geometry", () => {
  it("keeps intermediate rotational strikes when both endpoints are clear", () => {
    const hit = sweepContact(
      bar,
      pose(0, 0),
      pose(0, 0, Math.PI),
      circle,
      pose(0, 2.9),
      pose(0, 2.9),
    );
    expect(hit?.t).toBeGreaterThan(0);
    expect(hit?.t).toBeLessThan(1);
  });
  it.each([
    ["circle", circle, 3.0002],
    ["polygon", bar, 4.0002],
  ] as const)(
    "finds brief clearance and recontact for a small-angle convex %s sweep",
    (_name, other, x) => {
      const start = pose(0, 0, -0.04);
      const middle = pose(0, 0);
      const end = pose(0, 0, 0.04);
      const fixed = pose(x, 0);
      expect(staticContact(bar, start, other, fixed)).toBeDefined();
      expect(surfaceClearance(bar, middle, other, fixed)).toBeGreaterThan(0);
      expect(staticContact(bar, end, other, fixed)).toBeDefined();
      const hit = sweepRecontact(bar, start, end, other, fixed, fixed);
      expect(hit?.t).toBeGreaterThan(0.5);
      expect(hit?.t).toBeLessThan(1);
    },
  );
  it("finds a gap between sample times for either polygon winding", () => {
    // The faces are parallel at t = 0.502. The entire gap lasts under
    // one thousandth of the step, between the old subdivision samples.
    const fixed = pose(4.0001, 0);
    for (const piece of [bar.pieces[0], [...bar.pieces[0]].reverse()]) {
      const hit = sweepRecontact(
        bar,
        pose(0, 0, -0.1004),
        pose(0, 0, 0.0996),
        { radius: bar.radius, pieces: [piece] },
        fixed,
        fixed,
      );
      expect(hit?.t).toBeGreaterThan(0.502);
      expect(hit?.t).toBeLessThan(0.5025);
    }
  });
  it("finds recontact after a rotating shape clears within one path", () => {
    const hit = sweepRecontact(
      bar,
      pose(0, 0),
      pose(0, 0, Math.PI),
      circle,
      pose(2.9, 0),
      pose(2.9, 0),
    );
    expect(hit?.t).toBeGreaterThan(0.5);
    expect(hit?.t).toBeLessThan(1);
    const fast = sweepRecontact(
      bar,
      pose(0, 0),
      pose(0, 0, 4 * Math.PI),
      circle,
      pose(2.9, 0),
      pose(2.9, 0),
    );
    expect(fast?.t).toBeGreaterThan(0);
    expect(fast?.t).toBeLessThan(0.25);
  });
  it("finds recontact between separate pieces under translation", () => {
    const compound = {
      radius: 5,
      pieces: [
        bar.pieces[0],
        bar.pieces[0].map(([x, y]) => [x + 4.1, y] as const),
      ],
    };
    const hit = sweepRecontact(
      compound,
      pose(0, 0),
      pose(-5, 0),
      circle,
      pose(0, 0),
      pose(0, 0),
    );
    // The circle is wider than the gap, so contact never ends.
    expect(hit).toBeUndefined();
    const small = { radius: 0.01 };
    expect(
      sweepRecontact(
        compound,
        pose(0, 0),
        pose(-5, 0),
        small,
        pose(0, 0),
        pose(0, 0),
      )?.t,
    ).toBeCloseTo(0.418, 3);
  });
  it("keeps a compound handoff continuous in either body order", () => {
    const compound = {
      radius: 7,
      pieces: [
        bar.pieces[0],
        bar.pieces[0].map(([x, y]) => [x + 3.9, y] as const),
      ],
    };
    const start = pose(0, 0),
      end = pose(-5, 0),
      fixed = pose(0, 0);
    expect(
      sweepRecontact(compound, start, end, circle, fixed, fixed),
    ).toBeUndefined();
    expect(
      sweepRecontact(circle, fixed, fixed, compound, start, end),
    ).toBeUndefined();
  });
  it("finds a tiny rotational gap against the second opposing piece in either order", () => {
    const moving = {
      radius: 12,
      pieces: [
        bar.pieces[0],
        bar.pieces[0].map(([x, y]) => [x, y + 10] as const),
      ],
    };
    const opposing = {
      radius: 12,
      pieces: [
        bar.pieces[0].map(([x, y]) => [x, y - 10] as const),
        bar.pieces[0],
      ],
    };
    const start = pose(0, 0, -0.0473),
      end = pose(0, 0, 0.04),
      fixed = pose(4.000002, 0);
    expect(staticContact(moving, start, opposing, fixed)).toBeDefined();
    expect(
      surfaceClearance(moving, pose(0, 0), opposing, fixed),
    ).toBeGreaterThan(0);
    expect(staticContact(moving, end, opposing, fixed)).toBeDefined();
    for (const hit of [
      sweepRecontact(moving, start, end, opposing, fixed, fixed),
      sweepRecontact(opposing, fixed, fixed, moving, start, end),
    ]) {
      expect(hit?.t).toBeGreaterThan(0.5);
      expect(hit?.t).toBeLessThan(1);
    }
  });
  it("skips stationary and single convex translating contacts", () => {
    expect(
      sweepRecontact(
        bar,
        pose(0, 0),
        pose(0, 0),
        circle,
        pose(3, 0),
        pose(3, 0),
      ),
    ).toBeUndefined();
    expect(
      sweepRecontact(
        bar,
        pose(0, 0),
        pose(-5, 0),
        circle,
        pose(3, 0),
        pose(3, 0),
      ),
    ).toBeUndefined();
  });
  it("measures actual clearance between rotated compound material", () => {
    const compound = {
      radius: 5,
      pieces: [
        bar.pieces[0],
        bar.pieces[0].map(([x, y]) => [x + 3, y] as const),
      ],
    };
    expect(
      surfaceClearance(compound, pose(0, 0, Math.PI / 2), circle, pose(0, 9)),
    ).toBeCloseTo(3);
    expect(
      surfaceClearance(circle, pose(0, 9), compound, pose(0, 0, Math.PI / 2)),
    ).toBeCloseTo(3);
    expect(
      surfaceClearance(
        bar,
        pose(0, 0, Math.PI / 2),
        bar,
        pose(0, 9, Math.PI / 2),
      ),
    ).toBeCloseTo(5);
    expect(surfaceClearance(circle, pose(0, 0), circle, pose(7, 0))).toBe(5);
    const rotated = pose(0, 0, Math.PI / 2);
    expect(surfaceClearance(compound, rotated, circle, pose(0, 9), 0.1)).toBe(
      0.1,
    );
    expect(
      surfaceClearance(compound, rotated, circle, pose(0, 6.05), 0.1),
    ).toBeCloseTo(0.05);
  });
  it("returns zero for touching, overlap and containment", () => {
    expect(surfaceClearance(bar, pose(0, 0), circle, pose(3, 0))).toBe(0);
    expect(surfaceClearance(bar, pose(0, 0), circle, pose(0, 0))).toBe(0);
    expect(surfaceClearance(bar, pose(0, 0), bar, pose(1, 0))).toBe(0);
    expect(surfaceClearance(circle, pose(0, 0), circle, pose(1, 0))).toBe(0);
  });
  it("finds contact between moving circles", () => {
    const hit = sweepContact(
      circle,
      pose(-5, 0),
      pose(5, 0),
      circle,
      pose(0, 0),
      pose(0, 0),
    );
    expect(hit?.t).toBeCloseTo(0.3);
    expect(hit?.nx).toBeCloseTo(1);
    expect(hit?.x).toBeCloseTo(-1);
  });
  it("reports initial overlap and rejects a passing near miss", () => {
    expect(
      sweepContact(
        circle,
        pose(0, 0),
        pose(0, 0),
        circle,
        pose(1, 0),
        pose(1, 0),
      )?.depth,
    ).toBeCloseTo(1);
    expect(
      sweepContact(
        circle,
        pose(-5, 3),
        pose(5, 3),
        circle,
        pose(0, 0),
        pose(0, 0),
      ),
    ).toBeUndefined();
  });
  it("detects a rotating wing against a circle", () => {
    expect(
      sweepContact(
        bar,
        pose(0, 0),
        pose(0, 0, Math.PI / 2),
        circle,
        pose(0, 2.8),
        pose(0, 2.8),
      )?.t,
    ).toBeGreaterThan(0);
  });
  it("preserves near-tangent rotational contacts and misses in either order", () => {
    const start = pose(0, 0);
    const end = pose(0, 0, 0.04);
    const touching = pose(1.5, 2.0001);
    const clear = pose(1.5, 2.1);
    const hit = sweepContact(bar, start, end, circle, touching, touching);
    const reversed = sweepContact(circle, touching, touching, bar, start, end);
    expect(hit?.t).toBeGreaterThan(0);
    expect(hit?.t).toBeLessThan(1);
    if (!hit) throw new Error("Missing rotational contact");
    expect(reversed?.t).toBeCloseTo(hit.t);
    expect(sweepContact(bar, start, end, circle, clear, clear)).toBeUndefined();
  });
  it("detects an offset piece sweeping through a circle during rotation", () => {
    const offset = {
      radius: 5,
      pieces: [
        [
          [3, -0.5],
          [4, -0.5],
          [4, 0.5],
          [3, 0.5],
        ],
      ],
    } as const;
    expect(
      sweepContact(
        offset,
        pose(0, 0),
        pose(0, 0, Math.PI),
        circle,
        pose(0, 3.5),
        pose(0, 3.5),
      )?.t,
    ).toBeGreaterThan(0);
  });
  it("retains contact during a close parallel pass", () => {
    expect(
      sweepContact(
        bar,
        pose(-10, 0),
        pose(10, 0),
        circle,
        pose(-10, 1.99),
        pose(10, 1.99),
      ),
    ).toBeDefined();
  });
  it("finds grazing and places the contact on a long face", () => {
    const grazing = sweepContact(
      circle,
      pose(-5, 2),
      pose(5, 2),
      circle,
      pose(0, 0),
      pose(0, 0),
    );
    expect(grazing?.t).toBeCloseTo(0.5);
    const hit = sweepContact(
      circle,
      pose(1.5, 4),
      pose(1.5, 0),
      bar,
      pose(0, 0),
      pose(0, 0),
    );
    expect(hit?.x).toBeCloseTo(1.5);
    expect(hit?.y).toBeCloseTo(1);
  });
  it("keeps the first piece when several pieces overlap at the start", () => {
    const compound = {
      radius: bar.radius,
      pieces: [bar.pieces[0], bar.pieces[0]],
    };
    expect(
      sweepContact(
        compound,
        pose(0, 0),
        pose(0, 0),
        circle,
        pose(0, 1.5),
        pose(0, 1.5),
      ),
    ).toEqual(
      sweepContact(
        bar,
        pose(0, 0),
        pose(0, 0),
        circle,
        pose(0, 1.5),
        pose(0, 1.5),
      ),
    );
  });
  it("finds static overlap and touch while rejecting separated material", () => {
    expect(staticContact(circle, pose(0, 0), circle, pose(1, 0))).toMatchObject(
      { t: 0, nx: 1, ny: 0, depth: 1 },
    );
    expect(staticContact(circle, pose(0, 0), circle, pose(2, 0))?.depth).toBe(
      0,
    );
    expect(
      staticContact(circle, pose(0, 0), circle, pose(2.01, 0)),
    ).toBeUndefined();
    expect(
      staticContact(bar, pose(0, 0, Math.PI / 2), circle, pose(1.5, 0))?.depth,
    ).toBeCloseTo(0.5);
    expect(staticContact(bar, pose(0, 0), circle, pose(3, 0))?.depth).toBe(0);
    expect(
      staticContact(bar, pose(0, 0), circle, pose(3.01, 0)),
    ).toBeUndefined();
  });
  it("chooses the deepest compound contact while the sweep keeps its first tie", () => {
    const compound = {
      radius: 5,
      pieces: [
        bar.pieces[0].map(([x, y]) => [x, y - 1] as const),
        bar.pieces[0],
      ],
    };
    const p = pose(0, 0),
      c = pose(0, 1.5);
    expect(staticContact(compound, p, circle, c)?.depth).toBeCloseTo(0.5);
    const touching = pose(0, 1);
    expect(staticContact(compound, p, circle, touching)?.depth).toBeCloseTo(1);
    expect(
      sweepContact(compound, p, p, circle, touching, touching)?.depth,
    ).toBeCloseTo(0);
    const duplicate = {
      radius: bar.radius,
      pieces: [bar.pieces[0], bar.pieces[0]],
    };
    expect(staticContact(duplicate, p, circle, c)).toEqual(
      staticContact(bar, p, circle, c),
    );
  });
  it("returns the closest point or zero inside the material", () => {
    expect(closestSurface(bar, pose(0, 0), 0, 0).distance).toBe(0);
    expect(closestSurface(bar, pose(0, 0), 3, 0)).toEqual({
      x: 2,
      y: 0,
      distance: 1,
    });
    expect(closestSurface(circle, pose(0, 0), 2, 0)).toEqual({
      x: 1,
      y: 0,
      distance: 1,
    });
  });
});
