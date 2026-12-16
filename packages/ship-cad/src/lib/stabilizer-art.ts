import type { StabilizerPair } from "./model-schema";

/** Endpoints of the short slit perpendicular to its exhaust direction. */
export function stabilizerSlit(pair: StabilizerPair, side: 1 | -1) {
  const angle = (pair.aim * Math.PI) / 180;
  const dx = Math.cos(angle) * 2;
  const dy = Math.sin(angle) * side * 2;
  return {
    x1: side * pair.x - dx,
    y1: pair.y - dy,
    x2: side * pair.x + dx,
    y2: pair.y + dy,
  };
}
