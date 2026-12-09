import type { StabilizerGroup } from "@void-drift/core";

export function stabilizerGroupLever(group: StabilizerGroup) {
  return group.pairs.reduce(
    (sum, p) => sum + p.side * (p.x * p.fy - p.forceYSide * p.y * p.fx),
    0,
  );
}

export function stabilizerEnergyMultiplier(group: StabilizerGroup) {
  return group.energy === "per-pair" ? group.pairs.length : 1;
}
