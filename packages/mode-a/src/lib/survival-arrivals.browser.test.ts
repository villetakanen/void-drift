import { expect, test } from "vitest";
import {
  type HostileArrivalConfig,
  HostileArrivalConfigSchema,
  PLAYGROUND_HOSTILE_ARRIVALS,
  RANKED_08_HOSTILE_ARRIVALS,
  RANKED_HOSTILE_ARRIVALS,
} from "./hostile-encounter";
import { gameSettings, Simulation, STEP } from "./simulation";

const idle = { leftThruster: false, rightThruster: false, fire: false };
const seed = 2026;
const shortTiming = {
  firstArrivalSeconds: 1,
  replacementMinSeconds: 1,
  replacementMaxSeconds: 2,
};
const controlled = (config: HostileArrivalConfig) =>
  HostileArrivalConfigSchema.parse({ ...config, ...shortTiming });

// Keep the player alive and remove incidental combat in each scripted replay.
function run(
  config?: HostileArrivalConfig,
  experimental: "On" | "Off" = "Off",
) {
  const timing = config ?? RANKED_HOSTILE_ARRIVALS;
  const sim = new Simulation(
    { ...gameSettings("wasp"), seed, experimental },
    config,
  );
  sim.planets.length = 0;
  sim.star.pos.set(10000, 10000);
  if (!sim.salvage) throw new Error("Expected Survival salvage");
  sim.salvage.nextPass = Infinity;
  sim.salvage.weapons.length = 0;
  sim.start();
  const tick = () => {
    sim.ship.pos.set(500, 540);
    sim.ship.vel.set(0, 0);
    sim.state.resources.power = 100;
    if (sim.opponent) {
      sim.opponent.ship.pos.set(800, 800);
      sim.opponent.ship.vel.set(0, 0);
      sim.opponent.resources.power = 100;
    }
    sim.step(idle);
    expect(sim.state.status).toBe("PLAYING");
  };
  const arrivals: { tick: number; kind: string; score: number }[] = [];
  const first = Math.round(timing.firstArrivalSeconds / STEP);
  while (sim.ticks < first - 1) {
    tick();
    expect(sim.opponent).toBeNull();
  }
  tick();
  for (let index = 0; index < 4; index++) {
    const actor = sim.opponent;
    if (!actor) throw new Error("Expected hostile arrival");
    arrivals.push({
      tick: sim.ticks,
      kind: actor.kind,
      score: sim.survivalScore,
    });
    const occupiedUntil =
      sim.ticks + Math.round(timing.replacementMaxSeconds / STEP);
    while (sim.ticks < occupiedUntil) {
      tick();
      expect(sim.opponents).toEqual([actor]);
    }
    actor.resources.hull = 0;
    tick();
    expect(sim.opponent).toBeNull();
    const removed = sim.ticks;
    const min = removed + Math.round(timing.replacementMinSeconds / STEP);
    const max = removed + Math.round(timing.replacementMaxSeconds / STEP);
    while (sim.ticks < max && !sim.opponent) {
      tick();
      if (sim.ticks < min) expect(sim.opponent).toBeNull();
    }
    expect(sim.opponent).not.toBeNull();
  }
  return { arrivals, score: sim.survivalScore };
}

test("Replay recurring hostile arrivals", () => {
  const config = controlled(RANKED_08_HOSTILE_ARRIVALS);
  const first = run(config);
  expect(run(config)).toEqual(first);
  expect(new Set(first.arrivals.map(({ kind }) => kind)).size).toBe(2);
  expect(first.score).toBeGreaterThan(0);
});

test("Change ranked hostile arrival odds", () => {
  expect(RANKED_08_HOSTILE_ARRIVALS.roster).toEqual([
    { type: "scout", weight: 1 },
    { type: "ahk-mk1", weight: 1 },
  ]);
  const current = run();
  const future = run(controlled(RANKED_08_HOSTILE_ARRIVALS));
  const playground = run(controlled(PLAYGROUND_HOSTILE_ARRIVALS), "On");
  expect(current.arrivals.every(({ kind }) => kind === "scout")).toBe(true);
  expect(future.arrivals.map(({ kind }) => kind)).not.toEqual(
    current.arrivals.map(({ kind }) => kind),
  );
  expect(playground.arrivals.map(({ kind }) => kind)).toEqual([
    "scout",
    "scout",
    "ahk-mk1",
    "scout",
  ]);
});
