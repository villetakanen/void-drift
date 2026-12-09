import { type GameObject, Vec2 } from "@void-drift/core";
import { advanceDroneAngle, applyDroneForwardImpulse } from "./drone-motion";
import { DRONE_BODY } from "./schemas/drone-body";
import { SUBSTEP_COUNT, SUBSTEP_DT } from "./simulation-timing";

type Destination = { x: number; y: number; vx: number; vy: number };
type DroneCommand = { turn: -1 | 0 | 1; burn: boolean; name: string };

export const COMMANDS: readonly DroneCommand[] = [
  { turn: 0, burn: false, name: "Off" },
  { turn: -1, burn: true, name: "Left" },
  { turn: 1, burn: true, name: "Right" },
  { turn: 0, burn: true, name: "Forward" },
];
export const REPLAN_TICKS = 8;
const candidates = [
  [0, 0],
  [0, 3],
  [1, 0],
  [1, 3],
  [1, 1],
  [2, 0],
  [2, 3],
  [2, 2],
  [3, 0],
  [3, 3],
] as const;
// Tabulate one production substep's angular response. Speed fade and position
// remain live and are integrated at the same cadence as encounter flight.
const spinLimit = (DRONE_BODY.maxTurn * Math.PI) / 180;
const binCount = 128;
type Entry = { heading: number; spin: number };
let table: Entry[][] | undefined;
export function responseTable() {
  table ??= COMMANDS.map((command) =>
    Array.from({ length: binCount + 1 }, (_, i) => {
      const spin = -spinLimit + (2 * spinLimit * i) / binCount;
      const steering = advanceDroneAngle(0, spin, command.turn, SUBSTEP_DT);
      return { heading: steering.angle, spin: steering.velocity };
    }),
  );
  return table;
}
export function predictTick(body: GameObject, spin: number, command: number) {
  const entries = responseTable()[command];
  for (let substep = 0; substep < SUBSTEP_COUNT; substep++) {
    const coordinate = Math.max(
      0,
      Math.min(binCount, ((spin + spinLimit) / (2 * spinLimit)) * binCount),
    );
    const low = Math.min(binCount - 1, Math.floor(coordinate));
    const fraction = coordinate - low;
    const a = entries[low],
      b = entries[low + 1];
    body.rotation += a.heading + (b.heading - a.heading) * fraction;
    spin = a.spin + (b.spin - a.spin) * fraction;
    if (COMMANDS[command].burn) applyDroneForwardImpulse(body, SUBSTEP_DT);
    body.pos.x += body.vel.x * SUBSTEP_DT;
    body.pos.y += body.vel.y * SUBSTEP_DT;
  }
  return spin;
}
export function planDrone(
  body: GameObject,
  initialSpin: number,
  target: Destination,
  mode: "Return" | "Pursuit",
) {
  let best = { command: 0, continuation: 0, score: Infinity };
  for (const [first, continuation] of candidates) {
    const predicted: GameObject = {
      ...body,
      pos: body.pos.clone(),
      vel: body.vel.clone(),
      acc: new Vec2(0, 0),
    };
    let spin = initialSpin;
    for (let tick = 0; tick < 72; tick++)
      spin = predictTick(predicted, spin, tick < 18 ? first : continuation);
    const dx = target.x + target.vx * 1.2 - predicted.pos.x;
    const dy = target.y + target.vy * 1.2 - predicted.pos.y;
    const distance = Math.hypot(dx, dy);
    const bearing = Math.atan2(dy, dx) - predicted.rotation;
    const alignment = Math.abs(
      Math.atan2(Math.sin(bearing), Math.cos(bearing)),
    );
    // Pursue the centre; there is no pirate standoff, hazard or energy model.
    // Return also values matching the carrier's velocity, without completing recovery.
    const relativeSpeed = Math.hypot(
      predicted.vel.x - target.vx,
      predicted.vel.y - target.vy,
    );
    const score =
      distance +
      alignment * Math.min(mode === "Return" ? 60 : 20, distance / 4) +
      (mode === "Return" ? relativeSpeed * 0.8 : 0) +
      Number(first !== continuation) * 0.2;
    if (score < best.score) best = { command: first, continuation, score };
  }
  return best;
}
