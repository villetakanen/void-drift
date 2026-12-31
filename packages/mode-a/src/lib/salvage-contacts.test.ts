import {
  type CollisionBody,
  CollisionWorld,
  SALVAGE,
  Vec2,
} from "@void-drift/core";
import { describe, expect, it } from "vitest";
import { createStar } from "./game-loop";
import { type SalvageBody, SalvageSystem } from "./salvage";
import { salvageContacts } from "./salvage-contacts";
import { defaultLoadout } from "./schemas/loadout";
import { PLAYER_BODY_ID } from "./targeting";

function scene(kind: "cell" | "wreck") {
  const system = new SalvageSystem(defaultLoadout("fighter"), 42);
  system.nextPass = Infinity;
  const salvage: SalvageBody = {
    id: 1,
    group: 1,
    kind,
    x: 1000,
    y: 540,
    previousX: 1000,
    previousY: 540,
    vx: 0,
    vy: 0,
    radius: 6,
    hull: kind === "cell" ? 1 : 85,
    life: 20,
    rotation: 0,
  };
  system.bodies = [salvage];
  const star = createStar("G", 960, 540);
  star.radius = 0;
  const pose = { x: 1000, y: 540, rotation: 0 };
  const body: CollisionBody = {
    id: "ship",
    kind: "dynamic",
    shape: { radius: 5 },
    start: pose,
    end: pose,
    vx: 0,
    vy: 0,
    spin: 0,
    mass: 100,
    inertia: 100,
  };
  const resources = { hull: 100, power: 50 };
  const ship = {
    body,
    id: PLAYER_BODY_ID,
    resources,
    capacity: 100,
    damage: (amount: number) => {
      resources.hull -= amount;
    },
    ship: {
      pos: new Vec2(1000, 540),
      vel: new Vec2(0, 0),
      acc: new Vec2(0, 0),
      rotation: 0,
      radius: 5,
    },
  };
  const bodies = [body];
  const contacts = salvageContacts(
    system,
    new Set([salvage]),
    0.1,
    star,
    [],
    [ship],
    bodies,
  );
  return { system, salvage, resources, body, bodies, contacts, ship, star };
}
describe("shared salvage contacts", () => {
  it("collects a cell once and removes it from the solver", () => {
    const s = scene("cell");
    s.contacts.impact(s.body, s.bodies[1], 0, { x: 1000, y: 540 });
    s.contacts.impact(s.body, s.bodies[1], 0, { x: 1000, y: 540 });
    s.contacts.finish();
    expect(s.resources.power).toBe(80);
    expect(s.system.cellsCollected).toBe(1);
    expect(s.system.bodies).toHaveLength(0);
    expect(s.bodies[1].removed).toBe(true);
  });
  it("breaks a player-rammed wreck and inserts its newborns", () => {
    const s = scene("wreck");
    s.contacts.impact(s.body, s.bodies[1], 0.5, { x: 1000, y: 540 });
    expect(s.resources.hull).toBe(70);
    expect(s.bodies[1].removed).toBe(true);
    expect(s.system.playerKills).toBe(1);
    expect(s.bodies.length).toBeGreaterThan(2);
    expect(
      s.system.bodies
        .filter((body) => body.kind === "fragment")
        .every((body) => body.suppressShipContact),
    ).toBe(true);
  });
  it("rearms fragment contact after collective clearance below the physical gap", () => {
    const s = scene("wreck");
    s.star.influenceRadius = 0;
    s.contacts.impact(s.body, s.bodies[1], 0, { x: 1000, y: 540 });
    const fragment = s.system.bodies.find((body) => body.kind === "fragment");
    if (!fragment) throw new Error("Expected a fragment from the ram");
    const other = { ...fragment, id: 999 };
    s.system.bodies = [fragment, other];
    for (const piece of [fragment, other]) {
      piece.vx = 0;
      piece.vy = 0;
      piece.spin = 0;
    }
    const world = new CollisionWorld();
    const step = (x: number, otherX: number) => {
      fragment.x = fragment.previousX = x;
      fragment.y = fragment.previousY = 540;
      other.x = other.previousX = otherX;
      other.y = other.previousY = 540;
      const bodies = [s.body];
      const contacts = salvageContacts(
        s.system,
        new Set([fragment, other]),
        0.1,
        s.star,
        [],
        [s.ship],
        bodies,
      );
      for (const body of bodies.slice(1)) {
        body.shape = { radius: 1 };
        body.vx = 0;
        body.vy = 0;
      }
      world.resolve(bodies, 0.1, contacts.impact);
      contacts.finish();
    };
    step(1005.9, 994.1);
    expect(s.resources.hull).toBe(70);
    step(1006.05, 994.1);
    expect(fragment.suppressShipContact).toBe(true);
    step(1005.9, 994.1);
    expect(s.resources.hull).toBe(70);
    expect(fragment.hull).toBeGreaterThan(0);
    step(1006.05, 993.95);
    expect(fragment.suppressShipContact).toBe(false);
    expect(fragment.hull).toBeGreaterThan(0);
    step(1005.9, 993.95);
    expect(s.resources.hull).toBe(70 - SALVAGE.fragment.contact);
    expect(s.system.bodies).not.toContain(fragment);
  });
  it("rearms after all fragments clear and one retouches within a step", () => {
    const s = scene("wreck");
    s.contacts.impact(s.body, s.bodies[1], 0, { x: 1000, y: 540 });
    const fragment = s.system.bodies.find((body) => body.kind === "fragment");
    if (!fragment) throw new Error("Expected a fragment from the ram");
    const piece = s.bodies
      .slice(2)
      .find((body) => body.id === `salvage:${fragment.id}`);
    if (!piece) throw new Error("Expected its collision body");
    // Newborn contact at its birth cannot clear the immunity.
    s.contacts.impact(s.body, piece, 0, { x: 1000, y: 540 });
    expect(fragment.suppressShipContact).toBe(true);
    expect(s.resources.hull).toBe(70);
    for (const body of s.bodies.slice(2)) {
      if (body !== piece) body.end = { x: 2000, y: 540, rotation: 0 };
    }
    piece.end = { x: 1005, y: 540, rotation: 0 };
    s.contacts.impact(s.body, piece, 0.5, { x: 1005, y: 540 });
    expect(s.resources.hull).toBe(70 - SALVAGE.fragment.contact);
    expect(fragment.hull).toBeLessThanOrEqual(0);
  });
  it("does not rearm the ramming ship when another ship touches a fragment", () => {
    const s = scene("wreck");
    const otherBody = { ...s.body, id: "other" };
    const other = { ...s.ship, id: PLAYER_BODY_ID + 1, body: otherBody };
    const bodies = [s.body, otherBody];
    const contacts = salvageContacts(
      s.system,
      new Set([s.salvage]),
      0.1,
      s.star,
      [],
      [s.ship, other],
      bodies,
    );
    contacts.impact(s.body, bodies[2], 0, { x: 1000, y: 540 });
    const fragments = s.system.bodies.filter(
      (body) => body.kind === "fragment",
    );
    const piece = bodies.find(
      (body) => body.id === `salvage:${fragments[0].id}`,
    );
    if (!piece) throw new Error("Expected a fragment collision body");
    for (const body of bodies.slice(3)) {
      if (body !== piece) body.end = { x: 2000, y: 540, rotation: 0 };
    }
    contacts.impact(otherBody, piece, 0.5, { x: 1000, y: 540 });
    expect(fragments.slice(1).every((body) => body.suppressShipContact)).toBe(
      true,
    );
  });
  it.each([
    {
      start: -10,
      velocity: 20,
      otherStart: -3,
      otherVelocity: -30,
      removed: false,
    },
    {
      start: -10,
      velocity: 0,
      otherStart: -15,
      otherVelocity: 40,
      removed: true,
    },
  ])(
    "recomputes arena exit after a wreck deflects: $removed",
    ({ start, velocity, otherStart, otherVelocity, removed }) => {
      const system = new SalvageSystem(defaultLoadout("fighter"), 42);
      const arena = system.contactEncounter;
      const edge = arena.centerX + arena.radius;
      const wreck: SalvageBody = {
        id: 1,
        group: 1,
        kind: "wreck",
        x: edge + start,
        y: arena.centerY,
        previousX: edge + start,
        previousY: arena.centerY,
        vx: velocity,
        vy: 0,
        radius: 1,
        hull: 85,
        life: 20,
        rotation: 0,
      };
      system.bodies = [wreck];
      const star = createStar("G", arena.centerX, arena.centerY);
      star.radius = 0;
      const other: CollisionBody = {
        id: "other",
        kind: "dynamic",
        shape: { radius: 1 },
        start: { x: edge + otherStart, y: arena.centerY, rotation: 0 },
        end: {
          x: edge + otherStart + otherVelocity,
          y: arena.centerY,
          rotation: 0,
        },
        vx: otherVelocity,
        vy: 0,
        spin: 0,
        mass: 100,
        inertia: 50,
      };
      const bodies = [other];
      const contacts = salvageContacts(
        system,
        new Set([wreck]),
        1,
        star,
        [],
        [],
        bodies,
      );
      bodies[1].shape = { radius: 1 };
      new CollisionWorld().resolve(bodies, 1, contacts.impact);
      contacts.finish();
      expect(bodies[1].removed ?? false).toBe(removed);
      expect(system.bodies.includes(wreck)).toBe(!removed);
    },
  );
});
