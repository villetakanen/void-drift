import {
  advanceDerelicts,
  type CollisionBody,
  getDerelictCollisionShape,
  type Planet,
  SALVAGE,
  type Star,
  spinOf,
  sweepContact,
} from "@void-drift/core";
import type { ContactShip } from "./flight-contacts";
import type { SalvageBody, SalvageSystem } from "./salvage";
import { PLAYER_BODY_ID } from "./targeting";

// A suppression belongs to the ship that caused the breakup, not its peers.
const suppression = new WeakMap<SalvageSystem, Map<number, number>>();

export function salvageContacts(
  system: SalvageSystem,
  existing: Set<SalvageBody>,
  dt: number,
  star: Star,
  planets: readonly Planet[],
  ships: ContactShip[],
  bodies: CollisionBody[],
) {
  const arena = system.contactEncounter;
  const ignored = suppression.get(system) ?? new Map<number, number>();
  suppression.set(system, ignored);
  advanceDerelicts(
    existing,
    dt,
    star,
    planets,
    arena.centerX,
    arena.centerY,
    arena.radius,
  );
  const physical = new Map<CollisionBody, SalvageBody>();
  const known = new Set<SalvageBody>();
  const births = new Map<CollisionBody, number>();
  const startTime = system.time;
  function add(body: SalvageBody, birth = 0) {
    if (known.has(body) || body.hull <= 0 || body.kind === "ship") return;
    known.add(body);
    const born = !existing.has(body);
    const start = {
      x: born ? body.x : body.previousX,
      y: born ? body.y : body.previousY,
      rotation: born ? body.rotation : (body.previousRotation ?? body.rotation),
    };
    const remaining = dt * (1 - birth);
    const end = born
      ? {
          x: body.x + body.vx * remaining,
          y: body.y + body.vy * remaining,
          rotation:
            body.rotation +
            (body.kind === "cell" ? 0 : spinOf(body)) * remaining,
        }
      : { x: body.x, y: body.y, rotation: body.rotation };
    const shape =
      body.kind === "cell"
        ? { radius: body.radius }
        : getDerelictCollisionShape({
            kind: body.kind,
            x: 0,
            y: 0,
            rotation: 0,
            shardIndex: body.shardIndex,
            releasedMask: body.releasedMask,
          });
    const mass = body.kind === "wreck" ? 100 : 1;
    const collision: CollisionBody = {
      id: `salvage:${body.id}`,
      kind: body.kind === "wreck" ? "dynamic" : "transient",
      shape,
      start,
      end,
      vx: body.vx,
      vy: body.vy,
      spin: body.kind === "cell" ? 0 : spinOf(body),
      mass,
      inertia: (mass * shape.radius ** 2) / 2,
    };
    const expiresAt =
      body.life === undefined || dt <= 0
        ? Infinity
        : born
          ? birth + body.life / dt
          : (dt + body.life) / dt;
    if (expiresAt <= 1) collision.expiresAt = Math.max(birth, expiresAt);
    if (body.kind !== "fragment") {
      collision.exitAt = (from, to, elapsed) => {
        const x = from.x - arena.centerX;
        const y = from.y - arena.centerY;
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const aa = dx * dx + dy * dy;
        const bb = 2 * (x * dx + y * dy);
        const cc = x * x + y * y - arena.radius ** 2;
        if (cc > 0) return elapsed;
        if (
          aa === 0 ||
          Math.hypot(to.x - arena.centerX, to.y - arena.centerY) <= arena.radius
        )
          return Infinity;
        return (
          elapsed +
          (1 - elapsed) *
            Math.max(
              0,
              (-bb + Math.sqrt(Math.max(0, bb * bb - 4 * aa * cc))) / (2 * aa),
            )
        );
      };
    }
    births.set(collision, birth);
    physical.set(collision, body);
    bodies.push(collision);
  }
  for (const body of system.bodies) add(body);
  function clearGroup(
    group: number,
    ship: ContactShip | undefined,
    touching?: CollisionBody,
    atStart = false,
  ) {
    const pieces = [...physical].filter(
      ([, body]) =>
        body.group === group && body.suppressShipContact && body.hull > 0,
    );
    if (
      !ship ||
      pieces.every(
        ([collision]) =>
          collision === touching ||
          collision.removed ||
          !sweepContact(
            collision.shape,
            atStart ? collision.start : collision.end,
            atStart ? collision.start : collision.end,
            ship.body.shape,
            atStart ? ship.body.start : ship.body.end,
            atStart ? ship.body.start : ship.body.end,
          ),
      )
    ) {
      for (const [, body] of pieces) body.suppressShipContact = false;
      ignored.delete(group);
    }
  }
  // Before the solver advances, the start poses describe the actual clearance.
  for (const [group, id] of ignored) {
    const ship = ships.find((item) => item.id === id);
    if (!ship) continue;
    clearGroup(group, ship, undefined, true);
  }
  function impact(
    a: CollisionBody,
    b: CollisionBody,
    time: number,
    point: { x: number; y: number },
    damageAllowed = true,
  ) {
    const collision = physical.has(a) ? a : physical.has(b) ? b : undefined;
    if (!collision) return;
    const body = physical.get(collision);
    if (!body) return;
    const other = collision === a ? b : a;
    const ship = ships.find((item) => item.body === other);
    if (body.hull <= 0) {
      collision.removed = true;
      return;
    }
    if (
      ship &&
      body.suppressShipContact &&
      (ignored.get(body.group) ?? PLAYER_BODY_ID) === ship.id &&
      time > (births.get(collision) ?? 0) + 1e-9
    )
      clearGroup(body.group, ship, collision);
    if (
      ship &&
      body.suppressShipContact &&
      (ignored.get(body.group) ?? PLAYER_BODY_ID) === ship.id
    )
      return;
    Object.assign(body, {
      x: collision.end.x,
      y: collision.end.y,
      rotation: collision.end.rotation,
      vx: collision.vx,
      vy: collision.vy,
    });
    const now = startTime + time * dt;
    if (ship) {
      if (body.kind === "cell")
        system.collectContact(body, ship.resources, ship.capacity, now);
      else {
        if (damageAllowed)
          ship.damage(
            body.kind === "wreck"
              ? SALVAGE.wreck.contact
              : SALVAGE.fragment.contact,
          );
        if (ship.resources.hull <= 0) ship.body.removed = true;
        if (body.kind === "wreck") system.emitContact(point.x, point.y, now);
        system.destroyContact(
          body,
          ship.id === PLAYER_BODY_ID ? "player-ram" : "environment",
          now,
        );
        if (ship.id === PLAYER_BODY_ID) ignored.set(body.group, ship.id);
      }
    } else if (other.kind === "kinematic") {
      system.destroyContact(body, "environment", now);
    }
    collision.removed = body.hull <= 0;
    for (const newborn of system.bodies) add(newborn, time);
  }
  function finish() {
    for (const [collision, body] of physical) {
      if (body.hull <= 0) continue;
      Object.assign(body, {
        x: collision.end.x,
        y: collision.end.y,
        rotation: collision.end.rotation,
        vx: collision.vx,
        vy: collision.vy,
      });
      if (body.kind !== "cell") body.spin = collision.spin;
      if (
        collision.removed &&
        (collision.exited || collision.expiresAt !== undefined)
      )
        system.destroyContact(
          body,
          collision.exited ? "exit" : "expiry",
          startTime + dt,
        );
    }
    for (const [group, id] of ignored) {
      const ship = ships.find((item) => item.id === id);
      clearGroup(group, ship);
    }
    system.bodies = system.bodies.filter((body) => body.hull > 0);
  }
  return { impact, finish };
}
