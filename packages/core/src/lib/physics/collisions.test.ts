import { describe, expect, it } from "vitest";
import { type CollisionBody, CollisionWorld } from "./collisions";

function body(
  id: string,
  x: number,
  vx: number,
  kind: CollisionBody["kind"] = "dynamic",
): CollisionBody {
  return {
    id,
    kind,
    shape: { radius: 1 },
    start: { x, y: 0, rotation: 0 },
    end: { x: x + vx, y: 0, rotation: 0 },
    vx,
    vy: 0,
    spin: 0,
    mass: 1,
    inertia: 1,
  };
}

describe("CollisionWorld", () => {
  it("resolves a swept head-on impact and exposes contact poses", () => {
    const a = body("a", -3, 2);
    const b = body("b", 3, -2);
    const impacts: number[] = [];
    new CollisionWorld().resolve([b, a], 1, (left, right, t) => {
      impacts.push(t);
      expect(right.end.x - left.end.x).toBeCloseTo(2);
    });
    expect(impacts).toHaveLength(1);
    expect(impacts[0]).toBeCloseTo(1);
    expect(a.vx).toBeCloseTo(-0.5);
    expect(b.vx).toBeCloseTo(0.5);
  });

  it("does not apply force between transients", () => {
    const a = body("a", -3, 4, "transient");
    const b = body("b", 3, -4, "transient");
    let impacts = 0;
    new CollisionWorld().resolve([a, b], 1, () => impacts++);
    expect(impacts).toBe(1);
    expect(a.vx).toBe(4);
    expect(b.vx).toBe(-4);
  });

  it("skips impulse when the callback removes a body", () => {
    const a = body("a", -3, 4);
    const b = body("b", 3, -4);
    new CollisionWorld().resolve([a, b], 1, (_a, victim) => {
      victim.removed = true;
    });
    expect(a.vx).toBe(4);
    expect(b.vx).toBe(-4);
  });

  it("keeps contact episodes across steps and starts another after separation", () => {
    const world = new CollisionWorld();
    const a = body("a", 0, 0, "transient");
    const b = body("b", 1, 0, "transient");
    b.vx = -1;
    let impacts = 0;
    const resolve = () => world.resolve([a, b], 1, () => impacts++);
    resolve();
    b.vx = 0;
    resolve();
    expect(impacts).toBe(1);
    b.start.x = b.end.x = 4;
    resolve();
    b.start.x = 4;
    b.end.x = 1;
    resolve();
    expect(impacts).toBe(2);
  });

  it("rearms damage per pair only after five units of clearance", () => {
    const world = new CollisionWorld();
    const a = body("a", 0, 0);
    const b = body("b", 2, -1);
    const c = body("c", 20, 0);
    const allowed: string[] = [];
    const resolve = (bodies: CollisionBody[]) =>
      world.resolve(bodies, 0, (left, right, _t, _contact, damageAllowed) => {
        allowed.push(`${left.id}:${right.id}:${damageAllowed}`);
      });
    const place = (target: CollisionBody, x: number, vx: number) => {
      target.start.x = target.end.x = x;
      target.vx = vx;
    };
    resolve([a, b, c]);
    place(b, 6.9, 0);
    resolve([a, b, c]);
    place(b, 2, -1);
    a.vx = 0;
    resolve([a, b, c]);
    expect(b.vx).toBeCloseTo(-0.375);
    place(c, 2, -1);
    place(b, 6.9, 0);
    a.vx = 0;
    resolve([a, b, c]);
    place(c, 20, 0);
    place(b, 7, 0);
    resolve([a, b, c]);
    place(b, 2, -1);
    a.vx = 0;
    resolve([a, b, c]);
    place(b, 7, 0);
    resolve([a, b, c]);
    place(b, 2, -1);
    a.vx = 0;
    resolve([a, b, c]);
    expect(allowed).toEqual([
      "a:b:true",
      "a:b:false",
      "a:c:true",
      "a:b:true",
      "a:b:true",
    ]);
  });

  it("rearms when rotating surfaces clear between step endpoints", () => {
    const world = new CollisionWorld();
    const a = body("a", 0, 0);
    const b = body("b", 2, -1);
    const allowed: boolean[] = [];
    const resolve = () =>
      world.resolve([a, b], 0, (_a, _b, _t, _contact, damage) =>
        allowed.push(damage),
      );
    resolve();
    a.shape = {
      radius: Math.hypot(2, 0.1),
      pieces: [
        [
          [-2, -0.1],
          [2, -0.1],
          [2, 0.1],
          [-2, 0.1],
        ],
      ],
    };
    a.start = { x: 0, y: 0, rotation: -1 };
    a.end = { ...a.start, rotation: 2 };
    b.start = b.end = { x: 0, y: 6.10000001, rotation: 0 };
    a.vx = b.vx = 0;
    resolve();
    a.shape = { radius: 1 };
    a.start = a.end = { x: 0, y: 0, rotation: 0 };
    b.start = b.end = { x: 2, y: 0, rotation: 0 };
    b.vx = -1;
    resolve();
    expect(allowed).toEqual([true, true]);
  });

  it("does not create another impact from overlap correction", () => {
    const a = body("a", 1000, 0);
    const b = body("b", 1001, -1);
    const square = {
      radius: Math.SQRT2,
      pieces: [
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const,
      ],
    };
    a.shape = square;
    b.shape = square;
    b.end.x = b.start.x;
    let impacts = 0;
    const world = new CollisionWorld();
    world.resolve([a, b], 0, () => impacts++);
    a.start = { ...a.end };
    b.start = { ...b.end };
    a.vx = 0;
    b.vx = -1;
    a.end = { ...a.start };
    b.end = { ...b.start, x: b.start.x - 0.1 };
    world.resolve([a, b], 0.1, () => impacts++);
    expect(impacts).toBe(1);
  });

  it("orders simultaneous contacts independently of input order", () => {
    function run(reverse: boolean) {
      const a = body("a", -3, 2);
      const b = body("b", 0, 0, "kinematic");
      const c = body("c", 3, -2);
      const events: string[] = [];
      new CollisionWorld().resolve(reverse ? [c, b, a] : [a, b, c], 1, (x, y) =>
        events.push(`${x.id}:${y.id}`),
      );
      return { events, velocities: [a.vx, b.vx, c.vx] };
    }
    expect(run(true)).toEqual(run(false));
  });
  it("delivers all contacts in a dense transient swarm", () => {
    const bodies = Array.from({ length: 24 }, (_, i) =>
      body(`${i}`, 0, 0, "transient"),
    );
    let impacts = 0;
    new CollisionWorld().resolve(bodies, 1, () => impacts++);
    expect(impacts).toBe(276);
  });

  it("expires a body before an equal-time impact and freezes its position", () => {
    const a = body("a", -4, 4, "transient");
    const b = body("b", 0, 0, "kinematic");
    a.expiresAt = 0.5;
    let impacts = 0;
    new CollisionWorld().resolve([a, b], 1, () => impacts++);
    expect(impacts).toBe(0);
    expect(a.removed).toBe(true);
    expect(a.end.x).toBeCloseTo(-2);
  });

  it("reports an initially overlapping stationary transient only once", () => {
    const a = body("a", 0, 0, "transient");
    const b = body("b", 1, 0, "kinematic");
    const world = new CollisionWorld();
    let impacts = 0;
    world.resolve([a, b], 1, () => impacts++);
    a.start = { ...a.end };
    world.resolve([a, b], 1, () => impacts++);
    expect(impacts).toBe(1);
  });
});
