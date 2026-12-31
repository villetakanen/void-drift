import {
  type CollisionPose,
  type CollisionShape,
  sweepContact,
} from "./collision-geometry";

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
  return (
    Math.min(a.from.x, a.to.x) - radius <= Math.max(b.from.x, b.to.x) &&
    Math.max(a.from.x, a.to.x) + radius >= Math.min(b.from.x, b.to.x) &&
    Math.min(a.from.y, a.to.y) - radius <= Math.max(b.from.y, b.to.y) &&
    Math.max(a.from.y, a.to.y) + radius >= Math.min(b.from.y, b.to.y)
  );
};
const touching = (a: Path, b: Path, t: number) => {
  const ap = mix(a.from, a.to, t);
  const bp = mix(b.from, b.to, t);
  return sweepContact(a.body.shape, ap, ap, b.body.shape, bp, bp) !== undefined;
};

/** Resolves contact episodes across successive uninterrupted flight paths. */
export class CollisionWorld {
  private active = new Set<string>();

  resolve(
    bodies: CollisionBody[],
    dt: number,
    onImpact: (
      a: CollisionBody,
      b: CollisionBody,
      time: number,
      contact: { x: number; y: number },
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
    const maintained = new Set<string>();
    let elapsed = 0;
    // Bound repeated zero-time contacts in dense scenes.
    const limit = Math.min(256, Math.max(32, paths.length * paths.length * 4));
    for (let iteration = 0; iteration < limit; iteration++) {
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
      for (let i = 0; i < paths.length; i++) {
        const a = paths[i];
        if (a.body.removed) continue;
        for (let j = i + 1; j < paths.length; j++) {
          const b = paths[j];
          if (b.body.removed) continue;
          if (!mayMeet(a, b)) continue;
          const pair = key(a.body, b.body);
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
                if (contact && (!best || best.t > 0))
                  best = {
                    a,
                    b,
                    contact,
                    t: 0,
                    separation: false,
                    persistent: true,
                  };
                continue;
              }
              // Find the first sampled separation so a later strike can start a new episode.
              for (let sample = 1; sample <= 16; sample++) {
                const t = sample / 16;
                if (!touching(a, b, t)) {
                  if (!best || t < best.t) best = { a, b, t, separation: true };
                  break;
                }
              }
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
          if (contact && (!best || contact.t < best.t - 1e-9))
            best = { a, b, contact, t: contact.t, separation: false };
        }
      }
      if (!best) break;
      const t = Math.max(0, Math.min(1, best.t));
      elapsed += (1 - elapsed) * t;
      for (const path of paths) {
        path.from = mix(path.from, path.to, t);
        path.body.end = { ...path.from };
      }
      const { a, b } = best;
      if (best.separation) {
        this.active.delete(key(a.body, b.body));
        continue;
      }
      const contact = best.contact as Contact;
      this.active.add(key(a.body, b.body));
      const previous = paths.map(({ body }) => ({
        vx: body.vx,
        vy: body.vy,
        spin: body.spin,
      }));
      if (best.persistent) maintained.add(key(a.body, b.body));
      else if (contact.depth <= 0 || this.closing(a.body, b.body, contact) < 0)
        onImpact(a.body, b.body, elapsed, { x: contact.x, y: contact.y });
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
        // Position correction is included in the remaining path.
        paths[i].to.x += body.end.x - paths[i].from.x;
        paths[i].to.y += body.end.y - paths[i].from.y;
        paths[i].from = { ...body.end };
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
    }
    if (c.depth > 0 && aim + bim > 0) {
      const correction = (c.depth + 1e-6) / (aim + bim);
      a.end.x -= c.nx * correction * aim;
      a.end.y -= c.ny * correction * aim;
      b.end.x += c.nx * correction * bim;
      b.end.y += c.ny * correction * bim;
    }
  }
}
