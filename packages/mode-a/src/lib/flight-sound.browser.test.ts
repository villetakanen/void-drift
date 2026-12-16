import { createHullVoice, createIonVoices } from "@void-drift/core";
import { expect, it } from "vitest";
import { defaultLoadout } from "./schemas/loadout";
import { Simulation, STEP, stockSettings } from "./simulation";

const rate = 44100;
const thrust = { leftThruster: true, rightThruster: true, fire: false };

function flight() {
  const loadout = defaultLoadout("fighter");
  loadout.aft = ["heavy-ion", "heavy-ion"];
  const sim = new Simulation({
    ...stockSettings("fighter"),
    loadout,
    mode: "practice",
  });
  sim.star.pos.set(100000, 100000);
  sim.planets.length = 0;
  sim.start();
  // Use the isolated practice environment but normal power consumption.
  Object.assign(sim.settings, { mode: "survival" });
  return sim;
}

function stats(data: Float32Array, start: number, end: number) {
  let peak = 0;
  let sum = 0;
  for (let i = start * rate; i < end * rate; i++) {
    const sample = data[i];
    peak = Math.max(peak, Math.abs(sample));
    sum += sample * sample;
  }
  expect(Number.isFinite(peak) && Number.isFinite(sum)).toBe(true);
  return { peak, rms: Math.sqrt(sum / ((end - start) * rate)) };
}

it("cuts machinery on power loss while the hull settles, without changing flight", async () => {
  const sim = flight();
  const silent = flight();
  const contexts = Array.from(
    { length: 3 },
    () => new OfflineAudioContext(1, rate * 24, rate),
  );
  // Core accepts AudioContext; OfflineAudioContext has the same graph APIs used here.
  const audio = contexts.map((context) => context as unknown as AudioContext);
  const ion = createIonVoices(audio[0], contexts[0].destination);
  const hull = createHullVoice(audio[1], contexts[1].destination);
  const mixIon = createIonVoices(audio[2], contexts[2].destination);
  const mixHull = createHullVoice(audio[2], contexts[2].destination);
  let active = false;
  let powerless = false;
  let retriggered = false;
  for (let tick = 0; tick < Math.round(24 / STEP); tick++) {
    const time = tick * STEP;
    if ((time >= 2 && time < 12) || time >= 14) {
      sim.state.resources.power = 0;
      silent.state.resources.power = 0;
    }
    // Survival ends at empty power. Keep stepping the same coasting ship to
    // observe its residual audio; both simulations undergo the same reset.
    if (sim.state.status !== "PLAYING") {
      sim.start();
      silent.start();
    }
    if (tick === Math.round(12 / STEP)) {
      // Restart the burn below the powered cruise ceiling.
      sim.ship.vel.set(0, 0);
      silent.ship.vel.set(0, 0);
    }
    if (time < 2 || (time >= 12 && time < 14)) {
      sim.state.resources.power = 100;
      silent.state.resources.power = 100;
    }
    sim.step(thrust, true);
    silent.step(thrust);
    expect(sim.ship).toEqual(silent.ship);
    expect(sim.state).toEqual(silent.state);
    expect(sim.engineOutput).toEqual(silent.engineOutput);
    expect(silent.propulsion).toHaveLength(0);
    for (const interval of sim.propulsion) {
      const delivered = interval.outlets.some(
        (outlet) => outlet.family === "ion" && outlet.load > 0,
      );
      if (time < 2) active ||= delivered;
      if (time >= 2 && time < 12) {
        expect(delivered).toBe(false);
        powerless = true;
      }
      if (time >= 12 && time < 14) retriggered ||= delivered;
      for (const voice of [ion, hull, mixIon, mixHull])
        voice.update(
          interval,
          interval.start,
          tick === 0 && interval.start === 0,
        );
    }
  }
  expect(active).toBe(true);
  expect(powerless).toBe(true);
  expect(retriggered).toBe(true);
  const [ionData, hullData, mixData] = await Promise.all(
    contexts.map(async (context) =>
      (await context.startRendering()).getChannelData(0),
    ),
  );
  for (const data of [ionData, hullData, mixData]) {
    expect(stats(data, 1, 1.9).peak).toBeGreaterThan(0.001);
    expect(stats(data, 12.5, 13.5).peak).toBeGreaterThan(0.001);
    expect(stats(data, 22, 23).peak).toBeLessThan(0.0001);
  }
  expect(stats(mixData, 0, 24).peak).toBeLessThanOrEqual(0.751);
  expect(stats(ionData, 2.1, 2.3).peak).toBeLessThan(0.001);
  expect(stats(hullData, 2.1, 2.3).rms).toBeGreaterThan(0.0001);
  expect(stats(hullData, 10, 11).rms).toBeLessThan(
    stats(hullData, 3, 4).rms * 0.02,
  );
});
