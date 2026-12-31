import {
  type CollisionPose,
  interpolate,
  surfaceClearance,
} from "./collision-geometry";
import type { CollisionBody } from "./collisions";

const DAMAGE_CLEARANCE = 5;

type Path = { body: CollisionBody; from: CollisionPose; to: CollisionPose };
type Snapshot = {
  a: CollisionPose;
  b: CollisionPose;
  aShape: CollisionBody["shape"];
  bShape: CollisionBody["shape"];
  upper: number;
};
const same = (a: CollisionPose, b: CollisionPose) =>
  a.x === b.x && a.y === b.y && a.rotation === b.rotation;

/** Tracks conservative clearance bounds across resolved portions of flight paths. */
export class DamageClearanceTracker {
  private snapshots = new Map<string, Snapshot>();

  delete(key: string): void {
    this.snapshots.delete(key);
  }

  check(key: string, a: Path, b: Path, t: number): boolean {
    const previous = this.snapshots.get(key);
    const distance = (at: number) =>
      surfaceClearance(
        a.body.shape,
        interpolate(a.from, a.to, at),
        b.body.shape,
        interpolate(b.from, b.to, at),
      );
    const travel =
      (Math.hypot(
        a.to.x - a.from.x - b.to.x + b.from.x,
        a.to.y - a.from.y - b.to.y + b.from.y,
      ) +
        Math.abs(a.to.rotation - a.from.rotation) * a.body.shape.radius +
        Math.abs(b.to.rotation - b.from.rotation) * b.body.shape.radius) *
      t;
    const continuous =
      previous &&
      previous.aShape === a.body.shape &&
      previous.bShape === b.body.shape &&
      same(previous.a, a.from) &&
      same(previous.b, b.from);
    const upper = continuous ? previous.upper : distance(0);
    if (upper + travel < DAMAGE_CLEARANCE) {
      this.snapshots.set(key, {
        a: interpolate(a.from, a.to, t),
        b: interpolate(b.from, b.to, t),
        aShape: a.body.shape,
        bShape: b.body.shape,
        upper: upper + travel,
      });
      return false;
    }
    const first = continuous && upper === 0 ? 0 : distance(0);
    if (first >= DAMAGE_CLEARANCE) {
      this.delete(key);
      return true;
    }
    const last = t === 0 ? first : distance(t);
    if (last >= DAMAGE_CLEARANCE) {
      this.delete(key);
      return true;
    }
    const intervals: {
      lo: number;
      hi: number;
      dl: number;
      dh: number;
      upper: number;
    }[] = [];
    const add = (lo: number, hi: number, dl: number, dh: number) => {
      const bound = (dl + dh + travel * (hi - lo)) / 2;
      if (bound >= DAMAGE_CLEARANCE)
        intervals.push({ lo, hi, dl, dh, upper: bound });
    };
    // Interval coordinates are normalized to the resolved portion only.
    add(0, 1, first, last);
    for (
      let evaluations = 0;
      intervals.length && evaluations < 256;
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
      const dm = distance(mid * t);
      if (dm >= DAMAGE_CLEARANCE) {
        this.delete(key);
        return true;
      }
      add(lo, mid, dl, dm);
      add(mid, hi, dm, dh);
    }
    this.snapshots.set(key, {
      a: interpolate(a.from, a.to, t),
      b: interpolate(b.from, b.to, t),
      aShape: a.body.shape,
      bShape: b.body.shape,
      upper: last,
    });
    return false;
  }
}
