import type { CollisionShape } from "../physics/collision-geometry";
import {
  antipodalWrap,
  type Planet,
  planetPull,
  type Star,
  starPull,
} from "../physics/Physics";
import { castDerelict, getDerelictRadius } from "./derelict-collision";
import {
  DERELICT_ENERGY_EJECTION,
  DERELICT_ENERGY_SOURCE,
  DERELICT_ORIGIN,
  DERELICT_SCALE,
  DERELICT_SHARDS,
} from "./derelict-geometry";
import {
  type DestructionCause,
  SALVAGE,
  type SalvagePhysicalState,
} from "./salvage-schema";

export interface DerelictBody extends SalvagePhysicalState {
  id: number;
  group: number;
  kind: "wreck" | "fragment" | "cell" | "ship";
  x: number;
  y: number;
  previousX: number;
  previousY: number;
  /** End pose for swept live-ship contact; acquisition retains its existing coordinates. */
  sweepEndX?: number;
  sweepEndY?: number;
  vx: number;
  vy: number;
  radius: number;
  collisionShape?: CollisionShape;
  hull: number;
  /** Seconds left; a shard has none and stays until destroyed. */
  life?: number;
  rotation: number;
  /** Delegate damage for a temporary contact owned by another system. */
  onDamage?: (amount: number) => void;
}
/** First contact between relative linear motion and a circle, including overlap. */
export function contactTime(
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  horizon: number,
) {
  const c = x * x + y * y - radius * radius;
  if (c <= 0) return 0;
  const a = vx * vx + vy * vy;
  const b = 2 * (x * vx + y * vy);
  const d = b * b - 4 * a * c;
  if (a < 1e-12 || b >= 0 || d < 0) return Infinity;
  const t = (-b - Math.sqrt(d)) / (2 * a);
  return t >= 0 && t <= horizon + 1e-9 ? t : Infinity;
}
/** Spin of a wreck that carries none of its own, radians per second. */
const WRECK_SPIN = 0.3;
/** Signed radians per second: a wreck's own spin, a shard's fixed one. */
export function spinOf(body: Pick<DerelictBody, "kind" | "spin">) {
  return body.spin ?? (body.kind === "wreck" ? WRECK_SPIN : 0.8);
}
export interface DerelictAdapter {
  allocateId(): number;
  random(): number;
  time(): number;
  bodies(): DerelictBody[];
  tally(name: "playerShardKills" | "destroyed" | "playerKills" | "hits"): void;
  emit(
    kind: "impact" | "break" | "energy-release",
    x: number,
    y: number,
    endX?: number,
    endY?: number,
    time?: number,
  ): void;
}
export class DerelictRuntime {
  constructor(private readonly adapter: DerelictAdapter) {}
  body(
    kind: DerelictBody["kind"],
    group: number,
    x: number,
    y: number,
    vx: number,
    vy: number,
  ): DerelictBody {
    const config =
      kind === "wreck"
        ? SALVAGE.wreck
        : kind === "fragment"
          ? SALVAGE.fragment
          : SALVAGE.cell;
    return {
      id: this.adapter.allocateId(),
      group,
      kind,
      x,
      y,
      previousX: x,
      previousY: y,
      vx,
      vy,
      radius: config.radius,
      hull: "hull" in config ? config.hull : 1,
      ...("life" in config ? { life: config.life } : {}),
      rotation: this.adapter.random() * Math.PI * 2,
      ...(kind === "wreck"
        ? { initialHull: SALVAGE.wreck.hull, releasedMask: 0 }
        : {}),
    };
  }
  cast(
    body: DerelictBody,
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    horizon: number,
    previous = false,
    angularScale = 1,
  ) {
    if (body.kind === "cell" || body.kind === "ship")
      return contactTime(
        x - (previous ? body.previousX : body.x),
        y - (previous ? body.previousY : body.y),
        vx,
        vy,
        radius + body.radius,
        horizon,
      );
    const shape = {
      kind: body.kind,
      x: previous ? body.previousX : body.x,
      y: previous ? body.previousY : body.y,
      rotation: previous
        ? (body.previousRotation ?? body.rotation)
        : body.rotation,
      shardIndex: body.shardIndex ?? 0,
      releasedMask: body.releasedMask ?? 0,
    };
    const bound = getDerelictRadius(shape) + radius;
    if (
      !Number.isFinite(
        contactTime(x - shape.x, y - shape.y, vx, vy, bound, horizon),
      )
    )
      return Infinity;
    if (!Number.isFinite(horizon)) {
      const speed = Math.hypot(vx, vy);
      horizon =
        speed > 0
          ? (Math.hypot(x - shape.x, y - shape.y) + bound * 2) / speed
          : 0;
    }
    return (
      castDerelict(
        {
          kind: body.kind,
          x: previous ? body.previousX : body.x,
          y: previous ? body.previousY : body.y,
          rotation: previous
            ? (body.previousRotation ?? body.rotation)
            : body.rotation,
          shardIndex: body.shardIndex ?? 0,
          releasedMask: body.releasedMask ?? 0,
        },
        { x, y },
        { x: vx, y: vy },
        radius,
        horizon,
        previous ? spinOf(body) * angularScale : 0,
      )?.time ?? Infinity
    );
  }
  release(body: DerelictBody, index: number, suppressShipContact = false) {
    const bit = 1 << index;
    if ((body.releasedMask ?? 0) & bit) return;
    body.releasedMask = (body.releasedMask ?? 0) | bit;
    const site = DERELICT_SHARDS[index];
    const c = Math.cos(body.rotation),
      s = Math.sin(body.rotation);
    const px = (site.x - DERELICT_ORIGIN.x) * DERELICT_SCALE,
      py = (site.y - DERELICT_ORIGIN.y) * DERELICT_SCALE;
    const fragment = this.body(
      "fragment",
      body.group,
      body.x + c * px - s * py,
      body.y + s * px + c * py,
      body.vx + c * site.vx - s * site.vy,
      body.vy + s * site.vx + c * site.vy,
    );
    fragment.rotation = body.rotation;
    fragment.previousRotation = body.rotation;
    fragment.shardIndex = index;
    fragment.suppressShipContact = suppressShipContact;
    this.adapter.bodies().push(fragment);
  }
  destroy(
    body: DerelictBody,
    cause: DestructionCause,
    time = this.adapter.time(),
  ) {
    if (body.hull <= 0) return;
    body.hull = 0;
    if (cause === "expiry" || cause === "exit") return;
    const playerRelease = cause === "player-weapon" || cause === "player-ram";
    if (body.kind !== "wreck") {
      if (playerRelease && body.kind === "fragment")
        this.adapter.tally("playerShardKills");
      if (playerRelease) this.adapter.emit("impact", body.x, body.y);
      return;
    }
    if (playerRelease) {
      this.adapter.tally("destroyed");
      this.adapter.tally("playerKills");
    }
    if (!playerRelease)
      this.adapter.emit("break", body.x, body.y, body.x, body.y, time);
    for (let i = 0; i < DERELICT_SHARDS.length; i++)
      this.release(body, i, cause === "player-ram");
    if (playerRelease) {
      const c = Math.cos(body.rotation),
        s = Math.sin(body.rotation);
      const px =
        (DERELICT_ENERGY_SOURCE.x - DERELICT_ORIGIN.x) * DERELICT_SCALE;
      const py =
        (DERELICT_ENERGY_SOURCE.y - DERELICT_ORIGIN.y) * DERELICT_SCALE;
      const x = body.x + c * px - s * py,
        y = body.y + s * px + c * py;
      const cell = this.body(
        "cell",
        body.group,
        x,
        y,
        body.vx +
          c * DERELICT_ENERGY_EJECTION.x -
          s * DERELICT_ENERGY_EJECTION.y,
        body.vy +
          s * DERELICT_ENERGY_EJECTION.x +
          c * DERELICT_ENERGY_EJECTION.y,
      );
      cell.rotation = body.rotation;
      this.adapter.bodies().push(cell);
      this.adapter.emit("energy-release", x, y, x, y, time);
    }
  }
  damage(
    body: DerelictBody,
    amount: number,
    time = this.adapter.time(),
    playerWeapon = true,
  ) {
    if (body.hull <= 0 || body.kind === "cell") return;
    if (body.kind !== "ship" && body.onDamage) {
      body.onDamage(amount);
      return;
    }
    if (body.kind === "ship") {
      body.onDamage?.(amount);
      body.hull = Math.max(0, body.hull - amount);
      if (body.hull > 0) this.adapter.emit("impact", body.x, body.y);
      return;
    }
    if (playerWeapon) this.adapter.tally("hits");
    if (body.kind === "wreck" && body.initialHull === undefined)
      body.initialHull = body.hull;
    if (body.hull <= amount)
      this.destroy(body, playerWeapon ? "player-weapon" : "environment", time);
    else {
      body.hull -= amount;
      if (body.kind === "wreck") {
        const damage = 1 - body.hull / (body.initialHull ?? SALVAGE.wreck.hull);
        for (const [threshold, index] of [
          [0.2, 0],
          [0.4, 6],
          [0.6, 3],
        ] as const)
          if (damage + 1e-9 >= threshold) this.release(body, index);
      }
      this.adapter.emit("impact", body.x, body.y);
    }
  }
}

export function advanceDerelicts(
  existingBodies: ReadonlySet<DerelictBody>,
  dt: number,
  star: Star,
  planets: readonly Planet[],
  centerX: number,
  centerY: number,
  arenaRadius?: number,
) {
  for (const body of existingBodies) {
    if (body.hull <= 0) continue;
    body.previousRotation = body.rotation;
    body.previousX = body.x;
    body.previousY = body.y;
    // The ship's gravity field, evaluated the same way: the sun's pull, then
    // each planet's, as an acceleration that ignores the body's mass.
    // Velocity first, then position, as the ship integrates. The sweep below
    // is linear along the new velocity within the sub-step.
    const pull = starPull(body, star, "inverse-square");
    for (const planet of planets) {
      const planetAcc = planetPull(body, 0, planet);
      pull.x += planetAcc.x;
      pull.y += planetAcc.y;
    }
    body.vx += pull.x * dt;
    body.vy += pull.y * dt;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    if (body.life !== undefined) body.life -= dt;
    if (body.kind !== "cell") body.rotation += dt * spinOf(body);
    if (body.kind === "fragment") {
      // A shard stays in the system: it reappears opposite, velocity and
      // heading kept, as the ship does. The previous pose continues the
      // motion so no sweep crosses the system.
      const wrap = antipodalWrap(body.x, body.y, centerX, centerY, arenaRadius);
      if (wrap) {
        body.x = wrap.x;
        body.y = wrap.y;
        body.previousX = wrap.x - body.vx * dt;
        body.previousY = wrap.y - body.vy * dt;
      }
    }
  }
}

function outside(
  x: number,
  y: number,
  centerX: number,
  centerY: number,
  radius: number,
) {
  return Math.hypot(x - centerX, y - centerY) > radius + 1e-7;
}
export type DerelictTerminal = {
  time: number;
  cause: "environment" | "expiry" | "exit";
};
export function derelictTimes(
  runtime: DerelictRuntime,
  dt: number,
  hazards: readonly (Star | Planet)[],
  ship: { pos: { x: number; y: number }; radius: number },
  startX: number,
  startY: number,
  centerX: number,
  centerY: number,
  radius: number,
) {
  type Terminal = { time: number; cause: "environment" | "expiry" | "exit" };
  const terminalTimes = new Map<
    DerelictBody,
    { mask: number; terminal: Terminal }
  >();
  const shipTimes = new Map<DerelictBody, { mask: number; time: number }>();
  const terminal = (body: DerelictBody): Terminal => {
    const mask = body.releasedMask ?? 0;
    const cached = terminalTimes.get(body);
    if (cached?.mask === mask) return cached.terminal;
    let result: Terminal = { time: Infinity, cause: "environment" };
    for (const hazard of hazards) {
      const time = runtime.cast(
        body,
        hazard.pos.x,
        hazard.pos.y,
        -body.vx,
        -body.vy,
        hazard.radius,
        dt,
        true,
      );
      if (time < result.time) result = { time, cause: "environment" };
    }
    const expiry =
      body.life !== undefined && body.life <= 0
        ? Math.max(0, dt + body.life)
        : Infinity;
    if (expiry < result.time) result = { time: expiry, cause: "expiry" };
    if (
      body.kind !== "fragment" &&
      outside(body.x, body.y, centerX, centerY, radius)
    ) {
      const x = body.previousX - centerX,
        y = body.previousY - centerY;
      const a = body.vx ** 2 + body.vy ** 2;
      const b = 2 * (x * body.vx + y * body.vy);
      const c = x * x + y * y - radius ** 2;
      const time =
        a > 0
          ? Math.max(
              0,
              (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a),
            )
          : Infinity;
      if (time < result.time) result = { time, cause: "exit" };
    }
    terminalTimes.set(body, { mask, terminal: result });
    return result;
  };
  const shipTime = (body: DerelictBody) => {
    const mask = body.releasedMask ?? 0;
    const cached = shipTimes.get(body);
    if (cached?.mask === mask) return cached.time;
    const time = body.suppressShipContact
      ? Infinity
      : dt *
        runtime.cast(
          body,
          startX,
          startY,
          ship.pos.x - startX - (body.x - body.previousX),
          ship.pos.y - startY - (body.y - body.previousY),
          ship.radius,
          1,
          true,
          dt,
        );
    shipTimes.set(body, { mask, time });
    return time;
  };

  return { terminal, shipTime };
}
export function resolveDerelictContacts(
  runtime: DerelictRuntime,
  bodies: DerelictBody[],
  existingBodies: ReadonlySet<DerelictBody>,
  ship: { pos: { x: number; y: number }; radius: number },
  resources: { power: number; hull: number },
  capacity: number,
  startX: number,
  startY: number,
  dt: number,
  time: number,
  terminal: (body: DerelictBody) => DerelictTerminal,
  adapter: {
    collect(time: number, amount: number): void;
    emit(kind: "collect" | "collision", x: number, y: number): void;
  },
) {
  // Keep every newborn from one ram suppressed until the ship has left all of them.
  const suppressedBodies = new Set(bodies.filter((b) => b.suppressShipContact));
  const suppressedGroups = new Set([...suppressedBodies].map((b) => b.group));
  for (const group of suppressedGroups) {
    const pieces = bodies.filter(
      (b) => b.group === group && b.suppressShipContact,
    );
    if (
      pieces.every(
        (b) =>
          runtime.cast(b, ship.pos.x, ship.pos.y, 0, 0, ship.radius, 0) ===
          Infinity,
      )
    )
      for (const piece of pieces) piece.suppressShipContact = false;
  }
  for (const body of [...bodies]) {
    if (body.hull <= 0) continue;
    const born = !existingBodies.has(body);
    const contact = born
      ? runtime.cast(body, ship.pos.x, ship.pos.y, 0, 0, ship.radius, 0)
      : runtime.cast(
          body,
          startX,
          startY,
          ship.pos.x - startX - (body.x - body.previousX),
          ship.pos.y - startY - (body.y - body.previousY),
          ship.radius,
          1,
          true,
          dt,
        );
    if (suppressedBodies.has(body)) continue;
    if (contact === Infinity || (!born && terminal(body).time <= contact * dt))
      continue;
    if (body.kind === "cell") {
      const amount = Math.max(
        0,
        Math.min(SALVAGE.cell.energy, capacity - resources.power),
      );
      resources.power += amount;
      adapter.collect(time, amount);
      body.hull = 0;
      adapter.emit("collect", body.x, body.y);
    } else {
      resources.hull = Math.max(
        0,
        resources.hull -
          (body.kind === "wreck"
            ? SALVAGE.wreck.contact
            : SALVAGE.fragment.contact),
      );
      if (body.kind === "wreck") {
        const hit = castDerelict(
          {
            kind: "wreck",
            x: body.previousX,
            y: body.previousY,
            rotation: body.previousRotation ?? body.rotation,
            releasedMask: body.releasedMask ?? 0,
          },
          { x: startX, y: startY },
          {
            x: ship.pos.x - startX - (body.x - body.previousX),
            y: ship.pos.y - startY - (body.y - body.previousY),
          },
          ship.radius,
          1,
          spinOf(body) * dt,
        );
        if (hit)
          adapter.emit(
            "collision",
            hit.surfaceX + (body.x - body.previousX) * hit.time,
            hit.surfaceY + (body.y - body.previousY) * hit.time,
          );
      }
      if (!born) {
        body.x = body.previousX + (body.x - body.previousX) * contact;
        body.y = body.previousY + (body.y - body.previousY) * contact;
        body.rotation =
          (body.previousRotation ?? body.rotation) +
          dt * contact * spinOf(body);
      }
      runtime.destroy(
        body,
        "player-ram",
        born ? time : time - dt + contact * dt,
      );
    }
  }
  for (const body of existingBodies) {
    if (body.hull <= 0) continue;
    const { time, cause } = terminal(body);
    if (time === Infinity) continue;
    body.x = body.previousX + body.vx * time;
    body.y = body.previousY + body.vy * time;
    body.rotation =
      (body.previousRotation ?? body.rotation) + time * spinOf(body);
    runtime.destroy(body, cause);
  }
}

export function prepareDerelicts(
  runtime: DerelictRuntime,
  existingBodies: ReadonlySet<DerelictBody>,
  hazards: readonly (Star | Planet)[],
  endTime: number,
  centerX: number,
  centerY: number,
  radius: number,
) {
  // A body already touching a world hazard is gone before an instantaneous pulse.
  for (const body of existingBodies) {
    if (body.hull <= 0) continue;
    if (body.life !== undefined && body.life <= 0) {
      runtime.destroy(body, "expiry");
      continue;
    }
    if (
      body.kind !== "fragment" &&
      outside(body.x, body.y, centerX, centerY, radius)
    ) {
      runtime.destroy(body, "exit");
      continue;
    }
    if (
      body.hull > 0 &&
      hazards.some(
        (hazard) =>
          runtime.cast(
            body,
            hazard.pos.x,
            hazard.pos.y,
            0,
            0,
            hazard.radius,
            0,
          ) !== Infinity,
      )
    )
      runtime.destroy(body, "environment", endTime);
  }
}
