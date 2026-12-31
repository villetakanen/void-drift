import {
  type CollisionPose,
  type CollisionShape,
  interpolate,
  staticContact,
  surfaceClearance,
  sweepContact,
  sweepRecontact,
} from "./collision-geometry";
import { DamageClearanceTracker } from "./damage-clearance";
import { sweepFreshContact } from "./fresh-contact";
import { GRAZE_HORIZON, grazeScale } from "./graze";

export const SHIP_IMPACT_DAMAGE = 5;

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
type Constraint = {
  a: CollisionBody;
  b: CollisionBody;
  c: Contact;
  aim: number;
  bim: number;
  aii: number;
  bii: number;
  ac: number;
  bc: number;
  denom: number;
};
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
  const ap = interpolate(a.from, a.to, t);
  const bp = interpolate(b.from, b.to, t);
  return staticContact(a.body.shape, ap, b.body.shape, bp) !== undefined;
};

/** Resolves contact episodes across successive uninterrupted flight paths. */
export class CollisionWorld {
  private active = new Set<string>();
  private separated = new Set<string>();
  private attenuated = new Map<string, { scale: number; remaining: number }>();
  private motion = new Map<string, { vx: number; vy: number; spin: number }>();
  private damageBlocked = new Set<string>();
  private clearance = new DamageClearanceTracker();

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
      if (!ids.has(a) || !ids.has(b)) {
        this.active.delete(pair);
        this.separated.delete(pair);
        this.attenuated.delete(pair);
      }
    }
    for (const pair of this.damageBlocked) {
      const [a, b] = JSON.parse(pair) as [string, string];
      if (!ids.has(a) || !ids.has(b)) {
        this.damageBlocked.delete(pair);
        this.clearance.delete(pair);
      }
    }
    type Pair = {
      a: Path;
      b: Path;
      name: string;
      event?: { time: number; contact: Contact; recontact: boolean };
    };
    const pairs: Pair[] = [];
    for (let i = 0; i < paths.length; i++) {
      for (let j = i + 1; j < paths.length; j++) {
        const a = paths[i],
          b = paths[j];
        pairs.push({ a, b, name: key(a.body, b.body) });
      }
    }
    const touchingAtStart = new Set<string>();
    const updateContacts = (t: number, rememberTouching = false) => {
      for (const { a, b, name } of pairs) {
        if (!this.active.has(name)) continue;
        const ap = t === 0 ? a.from : interpolate(a.from, a.to, t);
        const bp = t === 0 ? b.from : interpolate(b.from, b.to, t);
        const gap = surfaceClearance(
          a.body.shape,
          ap,
          b.body.shape,
          bp,
          0.1,
          true,
        );
        if (gap === 0) {
          if (rememberTouching) touchingAtStart.add(name);
          continue;
        }
        if (gap >= 0.1 - 1e-10) {
          this.active.delete(name);
          this.separated.delete(name);
          this.attenuated.delete(name);
        } else if (gap > 0) this.separated.add(name);
      }
    };
    // A clear reversal of an opening path is an external redirect, not scrape pressure.
    for (const { a, b, name } of pairs) {
      if (!this.separated.has(name)) continue;
      const pa = this.motion.get(a.body.id),
        pb = this.motion.get(b.body.id);
      if (!pa || !pb) continue;
      const dx = b.from.x - a.from.x,
        dy = b.from.y - a.from.y;
      const distance = Math.hypot(dx, dy);
      if (!distance) continue;
      const old = ((pb.vx - pa.vx) * dx + (pb.vy - pa.vy) * dy) / distance;
      const now =
        ((b.body.vx - a.body.vx) * dx + (b.body.vy - a.body.vy) * dy) /
        distance;
      if (old > 0 && now <= -5) {
        this.active.delete(name);
        this.separated.delete(name);
        this.attenuated.delete(name);
      }
    }
    updateContacts(0, true);
    const addPairs = (path: Path) => {
      for (const other of paths) {
        if (other === path) continue;
        const [a, b] =
          compare(path.body, other.body) < 0 ? [path, other] : [other, path];
        pairs.push({ a, b, name: key(a.body, b.body) });
      }
      pairs.sort(
        (x, y) => compare(x.a.body, y.a.body) || compare(x.b.body, y.b.body),
      );
    };
    const correctPositions = (contacts: Pair[], swept = false) => {
      // After a sweep, only active contacts and bodies moved by correction
      // can need another overlap check. Bound the work for trapped bodies.
      let corrected = new Set<Path>();
      for (let pass = 0; pass < 32; pass++) {
        const nextCorrected = new Set<Path>();
        for (let i = 0; i < contacts.length; i++) {
          const { a, b, name } =
            contacts[pass % 2 ? contacts.length - 1 - i : i];
          if (
            a.body.removed ||
            b.body.removed ||
            (!receives(a.body, b.body) && !receives(b.body, a.body)) ||
            (swept &&
              !this.active.has(name) &&
              !corrected.has(a) &&
              !corrected.has(b))
          )
            continue;
          const c = staticContact(
            a.body.shape,
            a.body.end,
            b.body.shape,
            b.body.end,
          );
          // Leave shallow overlaps alone so resting pairs stay in contact.
          if (!c || c.depth < 0.1) continue;
          const q = this.constraint(a.body, b.body, c);
          if (!q.aim && !q.bim) continue;
          this.correct(q);
          if (q.aim) nextCorrected.add(a);
          if (q.bim) nextCorrected.add(b);
        }
        corrected = nextCorrected;
        if (!corrected.size) break;
      }
    };
    const pressure = (contacts: Pair[]) => {
      const constraints = contacts.flatMap(({ a, b, name }) => {
        if (a.body.removed || b.body.removed) return [];
        const c = staticContact(
          a.body.shape,
          a.body.end,
          b.body.shape,
          b.body.end,
        );
        if (!c) return [];
        const q = this.constraint(a.body, b.body, c);
        return q.denom > 0
          ? [{ ...q, impulse: 0, scale: this.attenuated.get(name)?.scale ?? 1 }]
          : [];
      });
      for (let pass = 0; pass < 6; pass++) {
        let largest = 0;
        for (const q of constraints) {
          if (pass > 0 && q.scale < 1) continue;
          const next = Math.max(
            0,
            q.impulse - this.closing(q.a, q.b, q.c) / q.denom,
          );
          const impulse = (next - q.impulse) * q.scale;
          q.impulse += impulse;
          largest = Math.max(largest, Math.abs(impulse));
          this.applyImpulse(q, impulse);
        }
        if (largest < 1e-8) break;
      }
      // A clamped spin cannot absorb its predicted share of an impulse.
      // Cancel any remaining inward motion through translation instead.
      for (const q of constraints) {
        if (q.scale < 1 || q.aim + q.bim <= 0) continue;
        const deficit = -this.closing(q.a, q.b, q.c);
        if (deficit <= 0) continue;
        const impulse = deficit / (q.aim + q.bim);
        q.a.vx -= impulse * q.c.nx * q.aim;
        q.a.vy -= impulse * q.c.ny * q.aim;
        q.b.vx += impulse * q.c.nx * q.bim;
        q.b.vy += impulse * q.c.ny * q.bim;
      }
      correctPositions(contacts);
    };
    let elapsed = 0;
    // Expiry at the start precedes sustained-contact pressure.
    for (const path of paths) {
      const exit = path.body.exitAt?.(path.from, path.to, 0) ?? Infinity;
      if (Math.min(path.body.expiresAt ?? Infinity, exit) <= 0) {
        path.body.removed = true;
        path.body.exited = exit <= (path.body.expiresAt ?? Infinity);
        path.to = { ...path.from };
      }
    }
    const support = pairs.filter(
      ({ a, b, name }) =>
        !a.body.removed &&
        !b.body.removed &&
        this.active.has(name) &&
        touchingAtStart.has(name),
    );
    if (dt > 0) {
      const previous = paths.map(({ body }) => ({
        vx: body.vx,
        vy: body.vy,
        spin: body.spin,
      }));
      for (const path of paths) path.body.end = { ...path.from };
      pressure(support);
      for (let i = 0; i < paths.length; i++) {
        const path = paths[i];
        path.to.x +=
          (path.body.vx - previous[i].vx) * dt + path.body.end.x - path.from.x;
        path.to.y +=
          (path.body.vy - previous[i].vy) * dt + path.body.end.y - path.from.y;
        path.to.rotation += (path.body.spin - previous[i].spin) * dt;
        path.from = { ...path.body.end };
      }
    }
    const predict = (pair: Pair, justContacted = false) => {
      const { a, b, name } = pair;
      pair.event = undefined;
      if (a.body.removed || b.body.removed) return;
      if (!mayMeet(a, b)) return;
      const active = this.active.has(name);
      const atContact =
        active &&
        (justContacted || (!this.separated.has(name) && touching(a, b, 0)));
      const transient =
        a.body.kind === "transient" || b.body.kind === "transient";
      const freshSweep = active && atContact && !transient;
      const contact = (
        freshSweep
          ? sweepFreshContact
          : active && atContact
            ? sweepRecontact
            : sweepContact
      )(a.body.shape, a.from, a.to, b.body.shape, b.from, b.to);
      if (contact) {
        const freshTransient =
          transient && active && atContact
            ? sweepFreshContact(
                a.body.shape,
                a.from,
                a.to,
                b.body.shape,
                b.from,
                b.to,
              )
            : undefined;
        pair.event = {
          time: elapsed + (1 - elapsed) * contact.t,
          contact,
          recontact:
            active &&
            !freshSweep &&
            !(freshTransient && freshTransient.t <= contact.t + 1e-6),
        };
      }
    };
    for (const pair of pairs) predict(pair);
    for (;;) {
      let best: Pair | undefined;
      let expiry: Path | undefined;
      let expiryTime = Infinity;
      let isExit = false;
      for (const path of paths) {
        if (path.body.removed) continue;
        const exit =
          path.body.exitAt?.(path.from, path.to, elapsed) ?? Infinity;
        const at = Math.min(path.body.expiresAt ?? Infinity, exit);
        if (at <= 1 && at < expiryTime) {
          expiry = path;
          expiryTime = Math.max(elapsed, at);
          isExit = exit <= (path.body.expiresAt ?? Infinity);
        }
      }
      for (const pair of pairs) {
        if (
          pair.event &&
          !pair.a.body.removed &&
          !pair.b.body.removed &&
          (!best?.event || pair.event.time < best.event.time - 1e-9)
        )
          best = pair;
      }
      if (!best && !expiry) {
        this.rearm(paths, 1);
        updateContacts(1);
        break;
      }
      const expires =
        !!expiry && (!best?.event || expiryTime <= best.event.time + 1e-9);
      const time = Math.max(
        elapsed,
        expires ? expiryTime : (best?.event?.time ?? expiryTime),
      );
      const t =
        elapsed < 1
          ? Math.max(0, Math.min(1, (time - elapsed) / (1 - elapsed)))
          : 0;
      this.rearm(paths, t);
      updateContacts(t);
      elapsed = time;
      for (const path of paths) {
        path.from = interpolate(path.from, path.to, t);
        path.body.end = { ...path.from };
      }
      if (expires && expiry) {
        expiry.body.removed = true;
        expiry.body.exited = isExit;
        expiry.to = { ...expiry.from };
        for (const pair of pairs)
          if (pair.a === expiry || pair.b === expiry) predict(pair);
        continue;
      }
      if (!best?.event) break;
      const { a, b, name } = best;
      const contact =
        best.event.contact.t === 0
          ? (staticContact(
              a.body.shape,
              a.body.end,
              b.body.shape,
              b.body.end,
            ) ?? best.event.contact)
          : best.event.contact;
      const sustained = this.active.has(name) && best.event.recontact;
      this.active.add(name);
      this.separated.delete(name);
      const scale =
        !sustained && a.body.kind === "dynamic" && b.body.kind === "dynamic"
          ? grazeScale(a.body, b.body, contact)
          : 1;
      if (scale < 1)
        this.attenuated.set(name, {
          scale,
          remaining: GRAZE_HORIZON + elapsed * dt,
        });
      else if (!sustained) this.attenuated.delete(name);
      const previous = paths.map(({ body }) => ({
        vx: body.vx,
        vy: body.vy,
        spin: body.spin,
        shape: body.shape,
        x: body.end.x,
        y: body.end.y,
        removed: body.removed,
      }));
      const motionChanged = (
        body: CollisionBody,
        before: (typeof previous)[number],
      ) =>
        body.vx !== before.vx ||
        body.vy !== before.vy ||
        body.spin !== before.spin ||
        body.end.x !== before.x ||
        body.end.y !== before.y;
      if (
        (!sustained ||
          a.body.kind === "transient" ||
          b.body.kind === "transient") &&
        (contact.depth <= 0 ||
          this.closing(a.body, b.body, contact) < 0 ||
          a.body.kind === "transient" ||
          b.body.kind === "transient")
      ) {
        const dynamic = a.body.kind === "dynamic" && b.body.kind === "dynamic";
        const damageAllowed = !dynamic || !this.damageBlocked.has(name);
        if (dynamic && damageAllowed) this.damageBlocked.add(name);
        onImpact(
          a.body,
          b.body,
          elapsed,
          { x: contact.x, y: contact.y },
          damageAllowed,
        );
      }
      if (
        !a.body.removed &&
        !b.body.removed &&
        (receives(a.body, b.body) || receives(b.body, a.body))
      )
        this.respond(a.body, b.body, contact, sustained, scale);
      // A pending recontact has already separated by its predicted event time.
      for (const pair of pairs) {
        if (pair !== best && pair.event && pair.event.time <= elapsed + 1e-9)
          this.active.delete(pair.name);
      }
      // Propagate the impact through contacts that still touch this island.
      const island = new Set<Path>();
      for (let i = 0; i < paths.length; i++) {
        const path = paths[i],
          before = previous[i],
          body = path.body;
        if (
          (path === a
            ? receives(a.body, b.body)
            : path === b && receives(b.body, a.body)) &&
          !body.removed &&
          motionChanged(body, before)
        )
          island.add(path);
      }
      const contacts: Pair[] = [];
      const addNeighbor = (member: Path, neighbor: Path) => {
        if (
          island.has(member) &&
          member.body.kind === "dynamic" &&
          neighbor.body.kind !== "kinematic" &&
          !island.has(neighbor)
        ) {
          island.add(neighbor);
          return true;
        }
        return false;
      };
      let expanded = true;
      while (expanded) {
        expanded = false;
        for (const pair of pairs) {
          if (
            pair === best ||
            contacts.includes(pair) ||
            !this.active.has(pair.name) ||
            pair.a.body.removed ||
            pair.b.body.removed ||
            !(
              receives(pair.a.body, pair.b.body) ||
              receives(pair.b.body, pair.a.body)
            ) ||
            !(island.has(pair.a) || island.has(pair.b))
          )
            continue;
          if (
            !staticContact(
              pair.a.body.shape,
              pair.a.body.end,
              pair.b.body.shape,
              pair.b.body.end,
            )
          )
            continue;
          contacts.push(pair);
          // A separate impact changes the path used to predict this graze.
          this.attenuated.delete(pair.name);
          if (addNeighbor(pair.a, pair.b)) expanded = true;
          if (addNeighbor(pair.b, pair.a)) expanded = true;
        }
      }
      if (contacts.length && !a.body.removed && !b.body.removed)
        contacts.unshift(best);
      pressure(contacts);
      const changed = new Set<Path>();
      const remaining = dt * (1 - elapsed);
      for (let i = 0; i < paths.length; i++) {
        const path = paths[i],
          body = path.body,
          before = previous[i];
        if (
          motionChanged(body, before) ||
          body.shape !== before.shape ||
          body.removed !== before.removed
        ) {
          path.to.x +=
            (body.vx - before.vx) * remaining + body.end.x - path.from.x;
          path.to.y +=
            (body.vy - before.vy) * remaining + body.end.y - path.from.y;
          path.to.rotation += (body.spin - before.spin) * remaining;
          if (body.removed) path.to = { ...body.end };
          path.from = { ...body.end };
          changed.add(path);
        }
      }
      for (const body of bodies) {
        if (!ids.has(body.id) && !body.removed) {
          ids.add(body.id);
          const path = { body, from: { ...body.start }, to: { ...body.end } };
          paths.push(path);
          addPairs(path);
          changed.add(path);
        }
      }
      for (const pair of pairs) {
        if (
          pair !== best &&
          (changed.has(pair.a) || changed.has(pair.b)) &&
          this.active.has(pair.name) &&
          !touching(pair.a, pair.b, 0)
        ) {
          this.active.delete(pair.name);
          this.separated.delete(pair.name);
          this.attenuated.delete(pair.name);
        }
        if (pair === best || changed.has(pair.a) || changed.has(pair.b))
          predict(pair, pair === best);
      }
    }
    for (const [name, attenuation] of this.attenuated) {
      attenuation.remaining -= dt;
      if (attenuation.remaining <= 0) this.attenuated.delete(name);
    }
    for (const path of paths) path.body.end = { ...path.to };
    if (dt > 0) correctPositions(pairs, true);
    for (const { body } of paths)
      this.motion.set(body.id, { vx: body.vx, vy: body.vy, spin: body.spin });
    for (const id of this.motion.keys())
      if (!ids.has(id)) this.motion.delete(id);
    for (const pair of this.damageBlocked) {
      const [a, b] = JSON.parse(pair) as [string, string];
      if (
        paths.some(
          ({ body }) => body.removed && (body.id === a || body.id === b),
        )
      ) {
        this.damageBlocked.delete(pair);
        this.clearance.delete(pair);
      }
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
        this.clearance.delete(pair);
        continue;
      }
      if (this.clearance.check(pair, a, b, t)) this.damageBlocked.delete(pair);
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

  private constraint(
    a: CollisionBody,
    b: CollisionBody,
    c: Contact,
  ): Constraint {
    const aim = receives(a, b) ? inverse(a.mass) : 0;
    const bim = receives(b, a) ? inverse(b.mass) : 0;
    const aii = receives(a, b) ? inverse(a.inertia) : 0;
    const bii = receives(b, a) ? inverse(b.inertia) : 0;
    const ac = (c.x - a.end.x) * c.ny - (c.y - a.end.y) * c.nx;
    const bc = (c.x - b.end.x) * c.ny - (c.y - b.end.y) * c.nx;
    return {
      a,
      b,
      c,
      aim,
      bim,
      aii,
      bii,
      ac,
      bc,
      denom: aim + bim + ac * ac * aii + bc * bc * bii,
    };
  }

  private applyImpulse(q: Constraint, impulse: number): void {
    const { a, b, c, aim, bim, aii, bii, ac, bc } = q;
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
  }

  private correct(q: Constraint): void {
    const { a, b, c, aim, bim } = q;
    if (c.depth <= 0 || aim + bim <= 0) return;
    const correction = c.depth / (aim + bim);
    a.end.x -= c.nx * correction * aim;
    a.end.y -= c.ny * correction * aim;
    b.end.x += c.nx * correction * bim;
    b.end.y += c.ny * correction * bim;
  }

  private respond(
    a: CollisionBody,
    b: CollisionBody,
    c: Contact,
    sustained: boolean,
    scale: number,
  ): void {
    const q = this.constraint(a, b, c);
    const closing = this.closing(a, b, c);
    if (closing < 0 && q.denom > 0) {
      // For a one-way contact the exerting body determines restitution.
      const restitution =
        sustained || -closing < 5
          ? 0
          : receives(a, b) && receives(b, a)
            ? 0.25
            : (receives(a, b) ? b.kind : a.kind) === "kinematic"
              ? 0.8
              : 0.25;
      this.applyImpulse(q, (-(1 + restitution) * closing * scale) / q.denom);
      const deficit = -restitution * closing - this.closing(a, b, c);
      if (scale === 1 && deficit > 0 && q.aim + q.bim > 0) {
        const extra = deficit / (q.aim + q.bim);
        a.vx -= extra * c.nx * q.aim;
        a.vy -= extra * c.ny * q.aim;
        b.vx += extra * c.nx * q.bim;
        b.vy += extra * c.ny * q.bim;
      }
    }
    this.correct(q);
  }
}
