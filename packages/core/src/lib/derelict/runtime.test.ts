import { expect, it } from "vitest";
import { getDerelictWorldPolygons } from "./derelict-collision";
import { DERELICT_SHARDS } from "./derelict-geometry";
import {
  type DerelictBody,
  DerelictRuntime,
  resolveDerelictContacts,
} from "./runtime";
import { SALVAGE } from "./salvage-schema";

function fixture() {
  const bodies: DerelictBody[] = [];
  const tallies: string[] = [];
  const events: string[] = [];
  let id = 0;
  const runtime = new DerelictRuntime({
    allocateId: () => ++id,
    random: () => 0,
    time: () => 1,
    bodies: () => bodies,
    tally: (name) => tallies.push(name),
    emit: (kind) => events.push(kind),
  });
  const wreck = runtime.body("wreck", 1, 0, 0, 0, 0);
  bodies.push(wreck);
  return { runtime, bodies, tallies, events, wreck };
}

it("resolves simultaneous lethal player hits with one breakup and one cell", () => {
  const { runtime, bodies, tallies, events, wreck } = fixture();
  runtime.damage(wreck, wreck.hull * 0.2, 0.4);
  const detached = bodies.find((body) => body.kind === "fragment");
  expect(detached).toBeDefined();
  const detachedBefore = { ...detached };
  const damage = wreck.hull;
  runtime.damage(wreck, damage, 0.5);
  runtime.damage(wreck, damage, 0.5);

  const fragments = bodies.filter((body) => body.kind === "fragment");
  expect(fragments.filter((body) => body === detached)).toHaveLength(1);
  expect(detached).toEqual(detachedBefore);
  expect(wreck.hull).toBe(0);
  expect(fragments).toHaveLength(DERELICT_SHARDS.length);
  expect(new Set(fragments.map((body) => body.shardIndex))).toEqual(
    new Set(DERELICT_SHARDS.map((_, index) => index)),
  );
  expect(bodies.filter((body) => body.kind === "cell")).toHaveLength(1);
  expect(tallies.filter((name) => name === "playerKills")).toHaveLength(1);
  expect(tallies.filter((name) => name === "destroyed")).toHaveLength(1);
  expect(events.filter((kind) => kind === "energy-release")).toHaveLength(1);
});

it("keeps ram fragments immune until the ship clears the entire group", () => {
  const { runtime, bodies } = fixture();
  const resources = { hull: 100, power: 0 };
  const ship = { pos: { x: 0, y: 0 }, radius: 100 };
  const terminal = () => ({ time: Infinity, cause: "environment" as const });
  const adapter = { collect: () => {}, emit: () => {} };
  const step = (startX = ship.pos.x, startY = ship.pos.y) =>
    resolveDerelictContacts(
      runtime,
      bodies,
      new Set(bodies),
      ship,
      resources,
      0,
      startX,
      startY,
      0.001,
      1,
      terminal,
      adapter,
    );

  step();
  const fragments = bodies.filter((body) => body.kind === "fragment");
  expect(fragments).toHaveLength(DERELICT_SHARDS.length);
  expect(resources.hull).toBe(100 - SALVAGE.wreck.contact);
  expect(
    fragments.every((body) => body.hull > 0 && body.suppressShipContact),
  ).toBe(true);

  // Arrange stationary solids to isolate the group's contact and separation.
  ship.radius = 0;
  const place = (body: DerelictBody, x: number, y: number) => {
    const polygon = getDerelictWorldPolygons({
      kind: "fragment",
      x: body.x,
      y: body.y,
      rotation: body.rotation,
      shardIndex: body.shardIndex,
    })[0];
    const center = {
      x: polygon.reduce((sum, p) => sum + p.x, 0) / polygon.length,
      y: polygon.reduce((sum, p) => sum + p.y, 0) / polygon.length,
    };
    body.x += x - center.x;
    body.y += y - center.y;
    body.previousX = body.x;
    body.previousY = body.y;
    body.previousRotation = body.rotation;
  };
  fragments.forEach((body, index) => {
    place(body, index < 2 ? 0 : 1000 + index * 100, index < 2 ? 0 : 500);
  });
  const [first, sibling] = fragments;
  const contactAtShip = (body: DerelictBody) =>
    runtime.cast(body, ship.pos.x, ship.pos.y, 0, 0, ship.radius, 0);
  expect(contactAtShip(first)).toBe(0);
  expect(contactAtShip(sibling)).toBe(0);
  place(first, 500, 0);
  expect(contactAtShip(first)).toBe(Infinity);
  step();
  place(first, 0, 0);
  step();
  expect(resources.hull).toBe(100 - SALVAGE.wreck.contact);
  expect(fragments.every((body) => body.hull > 0)).toBe(true);

  ship.pos.x = -500;
  step(0, 0);
  expect(resources.hull).toBe(100 - SALVAGE.wreck.contact);
  expect(fragments.every((body) => body.hull > 0)).toBe(true);
  expect(fragments.every((body) => !body.suppressShipContact)).toBe(true);

  place(sibling, 500, 500);
  ship.pos.x = 0;
  step(-500, 0);
  expect(resources.hull).toBe(
    100 - SALVAGE.wreck.contact - SALVAGE.fragment.contact,
  );
  expect(fragments[0].hull).toBe(0);
  expect(fragments.slice(1).every((body) => body.hull > 0)).toBe(true);
  step();
  expect(resources.hull).toBe(
    100 - SALVAGE.wreck.contact - SALVAGE.fragment.contact,
  );
});
