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
  it.each([false, true])(
    "resolves a fatal gentle contact before a competing hard impact (reverse=%s)",
    (reverse) => {
      const dt = 1 / 240;
      const a = body("a", -2 - 6 * dt, 8);
      const b = body("b", 0, 0);
      const c = body("c", 2 + 0.5 * dt, -2);
      for (const item of [a, b, c]) item.end.x = item.start.x + item.vx * dt;
      const events: Array<[string, string, number]> = [];
      new CollisionWorld().resolve(
        reverse ? [c, b, a] : [a, b, c],
        dt,
        (left, right, t) => {
          events.push([left.id, right.id, t]);
          if (left.id === "b" || right.id === "b") b.removed = true;
        },
      );
      expect(events).toHaveLength(1);
      expect(events[0].slice(0, 2)).toEqual(["b", "c"]);
      expect(events[0][2]).toBeCloseTo(0.25);
      expect(b.removed).toBe(true);
      expect(a.vx).toBe(8);
      expect(a.end.x).toBeCloseTo(-2 + 2 * dt);
    },
  );

  it.each([
    [0.24, 0],
    [0.25, 0],
    [0.26, 1],
  ])("orders expiry at %s against a gentle first touch", (expiry, count) => {
    const dt = 1 / 240;
    const a = body("a", 0, 0);
    const b = body("b", 2 + 0.5 * dt, -2);
    b.end.x = b.start.x + b.vx * dt;
    b.expiresAt = expiry;
    const events: number[] = [];
    new CollisionWorld().resolve([a, b], dt, (_a, _b, t) => events.push(t));
    expect(events).toHaveLength(count);
    if (count) expect(events[0]).toBeCloseTo(0.25);
    expect(b.removed).toBe(true);
    if (!count) expect(a.vx).toBe(0);
  });

  it("limits penetration across a sustained pressure pile without repeated callbacks", () => {
    const world = new CollisionWorld();
    const bodies = Array.from({ length: 8 }, (_, i) =>
      body(`${i}`, i * 2, 0, i === 0 ? "kinematic" : "dynamic"),
    );
    let impacts = 0;
    world.resolve(bodies, 0, () => impacts++);
    const initialImpacts = impacts;
    for (let step = 0; step < 20; step++) {
      for (const [i, item] of bodies.entries()) {
        item.start = { ...item.end };
        if (i > 0) item.vx -= 0.5;
        item.end = { ...item.start, x: item.start.x + item.vx / 240 };
      }
      world.resolve(bodies, 1 / 240, () => impacts++);
      for (let i = 1; i < bodies.length; i++) {
        expect(bodies[i].end.x - bodies[i - 1].end.x).toBeGreaterThanOrEqual(
          1 - 1e-6,
        );
      }
    }
    expect(impacts).toBe(initialImpacts);
  });

  it("propagates a mid-step impact through a sustained wall contact", () => {
    const world = new CollisionWorld();
    const wall = body("wall", 0, 0, "kinematic");
    const supported = body("supported", 2, 0);
    world.resolve([wall, supported], 0, () => {});
    const incoming = body("incoming", 8, -8);
    const impacts: string[] = [];
    world.resolve([incoming, supported, wall], 1, (a, b) =>
      impacts.push(`${a.id}:${b.id}`),
    );
    expect(impacts).toEqual(["incoming:supported"]);
    expect(supported.end.x).toBeGreaterThanOrEqual(2 - 1e-6);
    expect(supported.vx).toBeGreaterThanOrEqual(-0.02);
  });

  it("keeps a tolerance-sized gap sustained during a redirected contact", () => {
    const world = new CollisionWorld();
    const wall = body("wall", 0, 0, "kinematic");
    const supported = body("supported", 2, 0);
    wall.shape = {
      radius: Math.SQRT2,
      pieces: [
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ],
      ],
    };
    world.resolve([wall, supported], 0, () => {});
    supported.start.x = supported.end.x = 2 + 5e-7;
    const incoming = body("incoming", 4.1, -4);
    incoming.end.x = 3.7;
    const impacts: string[] = [];
    world.resolve([wall, supported, incoming], 0.1, (a, b) =>
      impacts.push(`${a.id}:${b.id}`),
    );
    expect(impacts).toEqual(["incoming:supported"]);
    expect(supported.end.x).toBeGreaterThanOrEqual(2 - 1e-6);
  });

  it("does not apply wall pressure after the support clears", () => {
    const world = new CollisionWorld();
    const wall = body("wall", 0, 0, "kinematic");
    const supported = body("supported", 2, 0);
    world.resolve([wall, supported], 0, () => {});
    supported.start.x = supported.end.x = 3;
    const incoming = body("incoming", 8, -8);
    const impacts: string[] = [];
    world.resolve([wall, supported, incoming], 1, (a, b) =>
      impacts.push(`${a.id}:${b.id}`),
    );
    expect(impacts).toContain("incoming:supported");
    expect(impacts).toContain("wall:supported");
  });

  it("resolves a swept head-on impact and exposes contact poses", () => {
    const a = body("a", -3, 3);
    const b = body("b", 3, -3);
    const impacts: number[] = [];
    new CollisionWorld().resolve([b, a], 1, (left, right, t) => {
      impacts.push(t);
      expect(right.end.x - left.end.x).toBeCloseTo(2);
    });
    expect(impacts).toHaveLength(1);
    expect(impacts[0]).toBeCloseTo(2 / 3);
    expect(a.vx).toBeCloseTo(-0.75);
    expect(b.vx).toBeCloseTo(0.75);
  });

  it.each([
    [4.99, 0],
    [5, 1.25],
  ])("uses the rebound threshold at closing speed %s", (closing, outgoing) => {
    const a = body("a", 0, 0);
    const b = body("b", 2, -closing);
    b.end.x = b.start.x;
    const damage: boolean[] = [];
    new CollisionWorld().resolve([a, b], 0, (_a, _b, _t, _contact, allowed) =>
      damage.push(allowed),
    );
    expect(b.vx - a.vx).toBeCloseTo(outgoing);
    expect(damage).toEqual([true]);
  });

  it.each([
    ["dynamic", 0.099, false],
    ["dynamic", 0.1, true],
    ["dynamic", 0.11, true],
    ["transient", 0.099, false],
    ["transient", 0.1, true],
  ] as const)(
    "responds to %s retouch after %s clearance (fresh=%s)",
    (kind, gap, fresh) => {
      const world = new CollisionWorld();
      const a = body("a", 0, 0);
      const b = body("b", 2, -8, kind);
      const damage: boolean[] = [];
      const resolve = () =>
        world.resolve([a, b], 0, (_a, _b, _t, _contact, allowed) =>
          damage.push(allowed),
        );
      const place = (x: number, vx: number) => {
        b.start.x = b.end.x = x;
        b.vx = vx;
        a.start.x = a.end.x = 0;
        a.vx = 0;
      };
      place(2, -8);
      resolve();
      place(2 + gap, -8);
      resolve();
      place(2, -8);
      resolve();
      expect(damage).toHaveLength(kind === "dynamic" && !fresh ? 1 : 2);
      if (fresh) expect(b.vx - a.vx).toBeGreaterThan(0);
      else expect(b.vx - a.vx).toBeCloseTo(0);
      if (kind === "dynamic")
        expect(damage).toEqual(fresh ? [true, false] : [true]);
    },
  );

  it("rebounds after an external fast reversal across a small gap", () => {
    const world = new CollisionWorld();
    const a = body("a", 0, 0);
    const b = body("b", 2, -8);
    let impacts = 0;
    const resolve = () => world.resolve([a, b], 0, () => impacts++);
    resolve();
    a.start.x = a.end.x = 0;
    b.start.x = b.end.x = 2.05;
    a.vx = 0;
    b.vx = 1;
    resolve();
    b.vx = -600;
    b.start.x = 2.05;
    b.end.x = 1.95;
    world.resolve([a, b], 1 / 6000, () => impacts++);
    expect(b.vx - a.vx).toBeGreaterThan(0);
    expect(impacts).toBe(2);
  });

  it("expires an already touching body before a time-zero impulse", () => {
    const world = new CollisionWorld();
    const a = body("a", 0, 0);
    const b = body("b", 2, -1);
    b.end.x = 2;
    world.resolve([a, b], 0, () => {});
    a.start.x = a.end.x = 0;
    a.vx = 1;
    b.start.x = b.end.x = 2;
    b.vx = -1;
    b.expiresAt = 0;
    world.resolve([a, b], 0, () => {});
    expect(b.removed).toBe(true);
    expect(a.vx).toBeCloseTo(1);
  });

  it("holds equal accelerating bodies in contact and lets them slide and release", () => {
    const world = new CollisionWorld();
    const a = body("a", 0, 1);
    const b = body("b", 2, -1);
    let impacts = 0;
    const step = (dt: number) => {
      for (const body of [a, b]) {
        body.start = { ...body.end };
        body.end = {
          x: body.start.x + body.vx * dt,
          y: body.start.y + body.vy * dt,
          rotation: 0,
        };
      }
      world.resolve([a, b], dt, () => impacts++);
    };
    a.end.x = 0;
    b.end.x = 2;
    for (let i = 0; i < 10; i++) {
      a.vx += 0.2;
      b.vx -= 0.2;
      step(0.1);
      expect(b.end.x - a.end.x).toBeGreaterThan(1.98);
      expect(Math.abs(b.vx - a.vx)).toBeLessThan(0.01);
    }
    expect(impacts).toBe(1);
    b.vy = 1;
    step(0.1);
    expect(b.end.y).toBeGreaterThan(0.09);
    a.vx = -2;
    b.vx = 2;
    step(0.5);
    expect(b.end.x - a.end.x).toBeGreaterThan(3.9);
    expect(a.vx).toBeCloseTo(-2);
    expect(b.vx).toBeCloseTo(2);
  });

  it("recomputes a chain impact after the first collision redirects a body", () => {
    const a = body("a", 0, 8);
    const b = body("b", 4, 0);
    const c = body("c", 8, 0);
    const events: string[] = [];
    new CollisionWorld().resolve([a, b, c], 1, (x, y) =>
      events.push(`${x.id}:${y.id}`),
    );
    expect(events).toContain("a:b");
    expect(events).toContain("b:c");
    expect(c.vx).toBeGreaterThan(1);
    expect(b.end.x - a.end.x).toBeGreaterThan(1.95);
    expect(c.end.x - b.end.x).toBeGreaterThan(1.95);
  });

  it("handles repeated bounces between walls within one step", () => {
    const left = body("a", -3, 0, "kinematic");
    const moving = body("b", 0, 8);
    const right = body("c", 3, 0, "kinematic");
    const events: string[] = [];
    new CollisionWorld().resolve([left, moving, right], 1, (a, b) =>
      events.push([a.id, b.id].sort().join(":")),
    );
    expect(events.slice(0, 3)).toEqual(["b:c", "a:b", "b:c"]);
    expect(moving.end.x).toBeGreaterThanOrEqual(-1.01);
    expect(moving.end.x).toBeLessThanOrEqual(1.01);
    expect(moving.vx).toBeLessThan(0);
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
    const b = body("b", 2, -8);
    b.end.x = b.start.x;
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
    place(b, 2, -8);
    a.vx = 0;
    resolve([a, b, c]);
    expect(b.vx).toBeCloseTo(-3);
    place(c, 2, -8);
    place(b, 6.9, 0);
    a.vx = 0;
    resolve([a, b, c]);
    place(c, 20, 0);
    place(b, 7, 0);
    resolve([a, b, c]);
    place(b, 2, -8);
    a.vx = 0;
    resolve([a, b, c]);
    place(b, 7, 0);
    resolve([a, b, c]);
    place(b, 2, -8);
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

  it("reports a fresh compound contact tied with a velocity-changing impact", () => {
    const incoming = body("a", 2, 0, "kinematic");
    incoming.start.y = 8;
    incoming.end.y = 0;
    incoming.vy = -8;
    const target = body("b", 2, 0);
    const compound = body("c", 0, 8, "kinematic");
    compound.shape = {
      radius: Math.hypot(7, 1),
      pieces: [
        [
          [3, -1],
          [5, -1],
          [5, 1],
          [3, 1],
        ],
        [
          [-7, -1],
          [-5, -1],
          [-5, 1],
          [-7, 1],
        ],
      ],
    };
    const events: string[] = [];
    new CollisionWorld().resolve([compound, target, incoming], 1, (a, b) => {
      if (a.id === "b" || b.id === "b")
        events.push([a.id, b.id].sort().join(":"));
    });
    expect(events.slice(0, 3)).toEqual(["b:c", "a:b", "b:c"]);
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
