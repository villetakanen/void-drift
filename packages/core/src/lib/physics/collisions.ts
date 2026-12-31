import {
  type CollisionPose,
  type CollisionShape,
  surfaceClearance,
  sweepContact,
} from "./collision-geometry";

export const SHIP_IMPACT_DAMAGE = 5;
const DAMAGE_REARM_CLEARANCE = 5;

export type CollisionBody = {
  id: string;
  kind: "dynamic" | "kinematic" | "transient";
  shape: CollisionShape;
  start: CollisionPose;
  end: CollisionPose;
  vx: number;
  vy: number;
  spin: number;
  mass: number;
  inertia: number;
  maxSpin?: number;
  removed?: boolean;
  expiresAt?: number;
  exitAt?: (from: CollisionPose, to: CollisionPose, elapsed: number) => number;
  exited?: boolean;
};

type Contact = NonNullable<ReturnType<typeof sweepContact>>;
type Path = { body: CollisionBody; from: CollisionPose; to: CollisionPose };
const mix = (a: CollisionPose, b: CollisionPose, t: number): CollisionPose => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  rotation: a.rotation + (b.rotation - a.rotation) * t,
});
const key = (a: CollisionBody, b: CollisionBody) =>
  JSON.stringify([a.id, b.id]);
const receives = (a: CollisionBody, b: CollisionBody) =>
  a.kind !== "kinematic" && b.kind !== "transient";
const inverse = (value: number) =>
  value > 0 && Number.isFinite(value) ? 1 / value : 0;
const compare = (a: CollisionBody, b: CollisionBody) =>
  Number(b.kind === "kinematic") - Number(a.kind === "kinematic") ||
  (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const mayMeet = (a: Path, b: Path) => {
  const radius = a.body.shape.radius + b.body.shape.radius;
  const x = a.from.x - b.from.x;
  const y = a.from.y - b.from.y;
  const dx = a.to.x - a.from.x - (b.to.x - b.from.x);
  const dy = a.to.y - a.from.y - (b.to.y - b.from.y);
  const speed2 = dx * dx + dy * dy;
  const t = speed2 ? Math.max(0, Math.min(1, -(x * dx + y * dy) / speed2)) : 0;
  return Math.hypot(x + dx * t, y + dy * t) <= radius + 1e-6;
};
const touching = (a: Path, b: Path, t: number) => {
  const ap = mix(a.from, a.to, t);
  const bp = mix(b.from, b.to, t);
  return sweepContact(a.body.shape, ap, ap, b.body.shape, bp, bp) !== undefined;
};

/** Resolves contact episodes across successive uninterrupted flight paths. */
export class CollisionWorld {
  private active = new Set<string>();
  private damageBlocked = new Set<string>();

  resolve(
    bodies: CollisionBody[],
    dt: number,
    onImpact: (
      a: CollisionBody,
      b: CollisionBody,
      time: number,
      contact: { x: number; y: number },
      damageAllowed: boolean,
    ) => void,
  ): void {
    // Kinematic surfaces have precedence over other bodies at equal times.
    const ordered = bodies
      .filter((body) => !body.removed)
      .slice()
      .sort(compare);
    const paths: Path[] = ordered.map((body) => ({
      body,
      from: { ...body.start },
      to: { ...body.end },
    }));
    const ids = new Set(ordered.map((body) => body.id));
    for (const pair of this.active) {
      const [a, b] = JSON.parse(pair) as [string, string];
      if (!ids.has(a) || !ids.has(b)) this.active.delete(pair);
    }
    for (const pair of this.damageBlocked) {
      const [a, b] = JSON.parse(pair) as [string, string];
      if (!ids.has(a) || !ids.has(b)) this.damageBlocked.delete(pair);
    }
    const maintained = new Set<string>();
    let elapsed = 0;
    const cache = new Map<
      string,
      {
        time: number;
        contact?: Contact;
        separation: boolean;
        persistent?: boolean;
      } | null
    >();
    for (;;) {
      let best:
        | {
            a: Path;
            b: Path;
            contact?: Contact;
            t: number;
            separation: boolean;
            persistent?: boolean;
          }
        | undefined;
      let expiry: Path | undefined;
      let expiryTime = Infinity;
      let isExit = false;
      for (const path of paths) {
        const exit =
          path.body.exitAt?.(path.from, path.to, elapsed) ?? Infinity;
        const at = Math.min(path.body.expiresAt ?? Infinity, exit);
        if (!path.body.removed && at <= 1 && at < expiryTime) {
          expiry = path;
          expiryTime = Math.max(elapsed, at);
          isExit = exit <= (path.body.expiresAt ?? Infinity);
        }
      }
      for (let i = 0; i < paths.length; i++) {
        const a = paths[i];
        if (a.body.removed) continue;
        for (let j = i + 1; j < paths.length; j++) {
          const b = paths[j];
          if (b.body.removed) continue;
          const pair = key(a.body, b.body);
          if (cache.has(pair)) {
            const event = cache.get(pair);
            if (event) {
              const t =
                elapsed < 1
                  ? Math.max(0, (event.time - elapsed) / (1 - elapsed))
                  : 0;
              if (!best || t < best.t - 1e-9)
                best = {
                  a,
                  b,
                  t,
                  contact: event.contact,
                  separation: event.separation,
                  persistent: event.persistent,
                };
            }
            continue;
          }
          if (!mayMeet(a, b)) {
            this.active.delete(pair);
            cache.set(pair, null);
            continue;
          }
          let candidate:
            | {
                t: number;
                contact?: Contact;
                separation: boolean;
                persistent?: boolean;
              }
            | undefined;
          if (this.active.has(pair)) {
            if (!touching(a, b, 0)) {
              this.active.delete(pair);
            } else {
              if (!maintained.has(pair)) {
                const contact = sweepContact(
                  a.body.shape,
                  a.from,
                  a.from,
                  b.body.shape,
                  b.from,
                  b.from,
                );
                if (contact)
                  candidate = {
                    contact,
                    t: 0,
                    separation: false,
                    persistent: true,
                  };
                cache.set(
                  pair,
                  candidate ? { ...candidate, time: elapsed } : null,
                );
                if (candidate && (!best || best.t > 0))
                  best = { a, b, ...candidate };
                continue;
              }
              // Find the first sampled separation so a later strike can start a new episode.
              for (let sample = 1; sample <= 16; sample++) {
                const t = sample / 16;
                if (!touching(a, b, t)) {
                  candidate = { t, separation: true };
                  break;
                }
              }
              cache.set(
                pair,
                candidate
                  ? {
                      ...candidate,
                      time: elapsed + (1 - elapsed) * candidate.t,
                    }
                  : null,
              );
              if (candidate && (!best || candidate.t < best.t - 1e-9))
                best = { a, b, ...candidate };
              continue;
            }
          }
          const contact = sweepContact(
            a.body.shape,
            a.from,
            a.to,
            b.body.shape,
            b.from,
            b.to,
          );
          candidate = contact
            ? { contact, t: contact.t, separation: false }
            : undefined;
          cache.set(
            pair,
            candidate
              ? { ...candidate, time: elapsed + (1 - elapsed) * candidate.t }
              : null,
          );
          if (candidate && (!best || candidate.t < best.t - 1e-9))
            best = { a, b, ...candidate };
        }
      }
      if (
        expiry &&
        (!best || expiryTime <= elapsed + (1 - elapsed) * best.t + 1e-9)
      ) {
        const t =
          elapsed < 1 ? Math.max(0, (expiryTime - elapsed) / (1 - elapsed)) : 0;
        this.rearm(paths, t);
        elapsed = expiryTime;
        for (const path of paths) {
          path.from = mix(path.from, path.to, t);
          path.body.end = { ...path.from };
        }
        expiry.body.removed = true;
        expiry.body.exited = isExit;
        expiry.to = { ...expiry.from };
        continue;
      }
      if (!best) {
        this.rearm(paths, 1);
        break;
      }
      const t = Math.max(0, Math.min(1, best.t));
      this.rearm(paths, t);
      elapsed += (1 - elapsed) * t;
      for (const path of paths) {
        path.from = mix(path.from, path.to, t);
        path.body.end = { ...path.from };
      }
      const { a, b } = best;
      if (best.separation) {
        cache.delete(key(a.body, b.body));
        this.active.delete(key(a.body, b.body));
        continue;
      }
      const contact = best.contact as Contact;
      this.active.add(key(a.body, b.body));
      const previous = paths.map(({ body }) => ({
        vx: body.vx,
        vy: body.vy,
        spin: body.spin,
        shape: body.shape,
        x: body.end.x,
        y: body.end.y,
      }));
      if (best.persistent) maintained.add(key(a.body, b.body));
      else if (
        contact.depth <= 0 ||
        this.closing(a.body, b.body, contact) < 0 ||
        a.body.kind === "transient" ||
        b.body.kind === "transient"
      ) {
        const pair = key(a.body, b.body);
        const dynamic = a.body.kind === "dynamic" && b.body.kind === "dynamic";
        const damageAllowed = !dynamic || !this.damageBlocked.has(pair);
        if (dynamic && damageAllowed) this.damageBlocked.add(pair);
        onImpact(
          a.body,
          b.body,
          elapsed,
          { x: contact.x, y: contact.y },
          damageAllowed,
        );
      }
      if (!a.body.removed && !b.body.removed)
        this.respond(a.body, b.body, contact);
      const remaining = dt * (1 - elapsed);
      for (let i = 0; i < paths.length; i++) {
        const { body } = paths[i];
        paths[i].to = {
          x: paths[i].to.x + (body.vx - previous[i].vx) * remaining,
          y: paths[i].to.y + (body.vy - previous[i].vy) * remaining,
          rotation:
            paths[i].to.rotation + (body.spin - previous[i].spin) * remaining,
        };
        if (body.removed) {
          paths[i].to = { ...body.end };
        }
        // Position correction is included in the remaining path.
        if (!body.removed) {
          paths[i].to.x += body.end.x - paths[i].from.x;
          paths[i].to.y += body.end.y - paths[i].from.y;
        }
        paths[i].from = { ...body.end };
      }
      cache.delete(key(a.body, b.body));
      const changed = new Set<string>();
      for (let i = 0; i < previous.length; i++) {
        const body = paths[i].body;
        if (
          body.vx !== previous[i].vx ||
          body.vy !== previous[i].vy ||
          body.spin !== previous[i].spin ||
          body.shape !== previous[i].shape ||
          body.end.x !== previous[i].x ||
          body.end.y !== previous[i].y ||
          body.removed
        )
          changed.add(body.id);
      }
      for (const pair of cache.keys()) {
        const [left, right] = JSON.parse(pair) as [string, string];
        if (changed.has(left) || changed.has(right)) cache.delete(pair);
      }
      for (const body of bodies) {
        if (!ids.has(body.id) && !body.removed) {
          ids.add(body.id);
          paths.push({ body, from: { ...body.start }, to: { ...body.end } });
        }
      }
      paths.sort((left, right) => compare(left.body, right.body));
    }
    for (const path of paths) path.body.end = { ...path.to };
    for (const pair of this.damageBlocked) {
      const [a, b] = JSON.parse(pair) as [string, string];
      if (
        paths.some(
          ({ body }) => body.removed && (body.id === a || body.id === b),
        )
      )
        this.damageBlocked.delete(pair);
    }
  }

  private rearm(paths: Path[], t: number): void {
    if (!this.damageBlocked.size) return;
    const byId = new Map(paths.map((path) => [path.body.id, path]));
    for (const pair of this.damageBlocked) {
      const [left, right] = JSON.parse(pair) as [string, string];
      const a = byId.get(left);
      const b = byId.get(right);
      if (!a || !b || a.body.removed || b.body.removed) {
        this.damageBlocked.delete(pair);
        continue;
      }
      const distance = (at: number) =>
        surfaceClearance(
          a.body.shape,
          mix(a.from, a.to, at),
          b.body.shape,
          mix(b.from, b.to, at),
        );
      const travel =
        Math.hypot(
          a.to.x - a.from.x - b.to.x + b.from.x,
          a.to.y - a.from.y - b.to.y + b.from.y,
        ) +
        Math.abs(a.to.rotation - a.from.rotation) * a.body.shape.radius +
        Math.abs(b.to.rotation - b.from.rotation) * b.body.shape.radius;
      const intervals: {
        lo: number;
        hi: number;
        dl: number;
        dh: number;
        upper: number;
      }[] = [];
      const add = (lo: number, hi: number, dl: number, dh: number) => {
        const upper = (dl + dh + travel * (hi - lo)) / 2;
        if (upper >= DAMAGE_REARM_CLEARANCE)
          intervals.push({ lo, hi, dl, dh, upper });
      };
      const first = distance(0);
      const last = distance(t);
      let reached =
        first >= DAMAGE_REARM_CLEARANCE || last >= DAMAGE_REARM_CLEARANCE;
      if (!reached) add(0, t, first, last);
      // Refine the most promising interval first, with a fixed per-pair budget.
      for (
        let evaluations = 0;
        !reached && intervals.length && evaluations < 256;
        evaluations++
      ) {
        let best = 0;
        for (let i = 1; i < intervals.length; i++)
          if (intervals[i].upper > intervals[best].upper) best = i;
        const { lo, hi, dl, dh } = intervals[best];
        intervals[best] = intervals[intervals.length - 1];
        intervals.pop();
        const mid = (lo + hi) / 2;
        if (mid === lo || mid === hi) continue;
        const dm = distance(mid);
        reached = dm >= DAMAGE_REARM_CLEARANCE;
        if (!reached) {
          add(lo, mid, dl, dm);
          add(mid, hi, dm, dh);
        }
      }
      if (reached) this.damageBlocked.delete(pair);
    }
  }

  private closing(a: CollisionBody, b: CollisionBody, c: Contact): number {
    const ax = c.x - a.end.x,
      ay = c.y - a.end.y;
    const bx = c.x - b.end.x,
      by = c.y - b.end.y;
    return (
      (b.vx - b.spin * by - a.vx + a.spin * ay) * c.nx +
      (b.vy + b.spin * bx - a.vy - a.spin * ax) * c.ny
    );
  }

  private respond(a: CollisionBody, b: CollisionBody, c: Contact): void {
    const ar = receives(a, b);
    const br = receives(b, a);
    const aim = ar ? inverse(a.mass) : 0;
    const bim = br ? inverse(b.mass) : 0;
    const aii = ar ? inverse(a.inertia) : 0;
    const bii = br ? inverse(b.inertia) : 0;
    const ax = c.x - a.end.x,
      ay = c.y - a.end.y;
    const bx = c.x - b.end.x,
      by = c.y - b.end.y;
    const ac = ax * c.ny - ay * c.nx;
    const bc = bx * c.ny - by * c.nx;
    const closing =
      (b.vx - b.spin * by - a.vx + a.spin * ay) * c.nx +
      (b.vy + b.spin * bx - a.vy - a.spin * ax) * c.ny;
    const denom = aim + bim + ac * ac * aii + bc * bc * bii;
    if (closing < 0 && denom > 0) {
      // For a one-way contact the exerting body determines restitution.
      const restitution =
        ar && br ? 0.25 : (ar ? b.kind : a.kind) === "kinematic" ? 0.8 : 0.25;
      const impulse = (-(1 + restitution) * closing) / denom;
      a.vx -= impulse * c.nx * aim;
      a.vy -= impulse * c.ny * aim;
      a.spin -= impulse * ac * aii;
      b.vx += impulse * c.nx * bim;
      b.vy += impulse * c.ny * bim;
      b.spin += impulse * bc * bii;
      if (a.maxSpin !== undefined)
        a.spin = Math.max(-a.maxSpin, Math.min(a.maxSpin, a.spin));
      if (b.maxSpin !== undefined)
        b.spin = Math.max(-b.maxSpin, Math.min(b.maxSpin, b.spin));
      const deficit = -restitution * closing - this.closing(a, b, c);
      if (deficit > 0 && aim + bim > 0) {
        const extra = deficit / (aim + bim);
        a.vx -= extra * c.nx * aim;
        a.vy -= extra * c.ny * aim;
        b.vx += extra * c.nx * bim;
        b.vy += extra * c.ny * bim;
      }
    }
    if (c.depth > 0 && aim + bim > 0) {
      const correction = c.depth / (aim + bim);
      a.end.x -= c.nx * correction * aim;
      a.end.y -= c.ny * correction * aim;
      b.end.x += c.nx * correction * bim;
      b.end.y += c.ny * correction * bim;
    }
  }
}
