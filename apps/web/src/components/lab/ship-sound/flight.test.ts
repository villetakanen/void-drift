import { describe, expect, it } from "vitest";
import { TOTAL_TICKS } from "../../../lib/instrument/burns";
import { BenchRun, type Device } from "./flight";

function outlet(devices: Device[], id: string) {
  const device = devices.find((candidate) => candidate.id === id);
  if (!device) throw new Error(`Missing outlet ${id}`);
  return device;
}

describe("ship sound flight", () => {
  it("completes B1 Course with stable identities, delivered thrust and cutoff", () => {
    const run = new BenchRun("wasp-heavy-ion");
    const first = run.step("course", null);
    const ids = first.map((device) => device.id);
    let stable = new Set(ids).size === ids.length;
    let thrust = first.some(
      (device) => device.part === "heavy-ion" && device.output > 0,
    );
    let cutoff = false;
    for (let tick = 1; tick < TOTAL_TICKS; tick++) {
      const devices = run.step("course", null);
      stable &&=
        devices.length === ids.length &&
        devices.every((device, i) => device.id === ids[i]);
      thrust ||= devices.some(
        (device) => device.part === "heavy-ion" && device.output > 0,
      );
      if (tick >= 120 && tick < 180)
        cutoff ||= devices
          .filter((device) => device.part === "heavy-ion")
          .every((device) => device.output === 0);
    }
    expect(stable).toBe(true);
    expect(thrust).toBe(true);
    expect(cutoff).toBe(true);
    expect(run.tick).toBe(TOTAL_TICKS);
    expect(run.sim.ticks).toBe(TOTAL_TICKS);
    expect(run.sim.state.status).toBe("PLAYING");
  });

  it("routes mixed fitting charge, thrust and stabilizers to named outlets", () => {
    const run = new BenchRun("corvette-mixed");
    let devices = run.step("course", null);
    expect(outlet(devices, "engine:side-1-port")).toMatchObject({
      part: "ion",
      charge: 0,
    });
    expect(outlet(devices, "engine:side-1-port").output).toBeGreaterThan(0);
    expect(outlet(devices, "engine:side-2-port")).toMatchObject({
      part: "plasma",
      output: 0,
    });
    expect(outlet(devices, "engine:side-2-port").charge).toBeGreaterThan(0);
    for (let i = 1; i < 120; i++) devices = run.step("course", null);
    expect(outlet(devices, "engine:side-2-port").output).toBeGreaterThan(0);
    devices = run.step("course", null);
    expect(outlet(devices, "engine:side-2-port").output).toBe(0);
    for (let i = 121; i < 181; i++) devices = run.step("course", null);
    expect(outlet(devices, "engine:side-1-port").output).toBeGreaterThan(0);
    expect(outlet(devices, "engine:side-1-starboard").output).toBe(0);
    expect(outlet(devices, "engine:side-2-port").charge).toBeGreaterThan(0);
    expect(outlet(devices, "engine:side-2-starboard").charge).toBe(0);
    let stabilizerFired = false;
    for (let i = 0; i < 120; i++) {
      devices = run.step("course", null);
      stabilizerFired ||= outlet(devices, "stabilizer:0").output > 0;
    }
    expect(stabilizerFired).toBe(true);
  });

  it("reports Fission ignition on its mount and not on a re-tap during recovery", () => {
    const run = new BenchRun("wasp-fission");
    const first = run.step("course", true);
    expect(run.sim.fissionIgnitions.map((event) => event.mountKey)).toEqual([
      "left",
    ]);
    expect(
      first.filter((device) => device.ignited).map((device) => device.id),
    ).toEqual(["engine:left"]);
    run.step("course", false);
    for (let i = 2; i < 16; i++) {
      const devices = run.step("course", true);
      expect(devices.some((device) => device.ignited)).toBe(false);
    }
  });

  it("coasts without thrust and can be tapped again", () => {
    const run = new BenchRun("wasp-heavy-ion");
    expect(run.step("course", true).some((device) => device.output > 0)).toBe(
      true,
    );
    for (let i = 0; i < 480; i++) {
      const devices = run.step("course", false);
      expect(devices.every((device) => device.output === 0)).toBe(true);
      expect(run.sim.state.status).toBe("PLAYING");
    }
    expect(run.sim.ticks).toBe(481);
    expect(run.step("course", true).some((device) => device.output > 0)).toBe(
      true,
    );
    const restarted = new BenchRun("wasp-heavy-ion");
    expect(
      restarted.step("course", true).some((device) => device.output > 0),
    ).toBe(true);
    expect(restarted.sim.state.status).toBe("PLAYING");
    expect(restarted.sim.ticks).toBe(1);
  });
});
