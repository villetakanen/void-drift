import type { StabilizerPair } from "../lib/model-schema";

export type StabilizerPreviewCommand = "idle" | "left" | "right";

/** CAD is bow-up; Mode A uses x forward and y starboard. */
export function stabilizerPreview(
  pairs: readonly StabilizerPair[],
  command: StabilizerPreviewCommand,
) {
  const geometry = pairs.map((pair) => {
    const angle = (pair.aim * Math.PI) / 180;
    const fx = -Math.cos(angle);
    const fy = Math.sin(angle);
    const lever = pair.side * (-pair.y * fy + pair.x * fx);
    return { fx, fy, lever };
  });
  const groupLever = geometry.reduce((sum, pair) => sum + pair.lever, 0);
  // Trigonometric cardinal angles should cancel as exact geometry does.
  const tolerance =
    1e-12 * geometry.reduce((sum, pair) => sum + Math.abs(pair.lever), 1);
  const burn =
    command === "idle" || Math.abs(groupLever) <= tolerance
      ? 0
      : (command === "left" ? -1 : 1) * Math.sign(groupLever);
  const outlets = geometry.map((pair, index) => {
    const side = burn * pairs[index].side;
    return {
      side,
      lever: -burn * pair.lever,
      groupContribution: pair.lever,
      exhaust: { x: side * pair.fy, y: pair.fx },
      force: { x: -side * pair.fy, y: -pair.fx },
    };
  });
  return {
    groupLever,
    burn,
    outlets,
    turn: -burn * groupLever,
    force: outlets.reduce(
      (sum, outlet) => ({
        x: sum.x + (burn ? outlet.force.x : 0),
        y: sum.y + (burn ? outlet.force.y : 0),
      }),
      { x: 0, y: 0 },
    ),
  };
}
