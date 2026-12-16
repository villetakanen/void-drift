import { STEP } from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import { createDischarge } from "./discharge";
import { ionFamilyStrength } from "./ion-family";

function events(
  part: string,
  seed = 42,
  density = 65,
  cluster = 50,
  irregularity = 65,
  output = 1,
) {
  const stream = createDischarge(seed);
  const times: number[] = [];
  for (let i = 0; i < 3600; i++) {
    for (const offset of stream.step(
      output,
      ionFamilyStrength(part),
      density,
      cluster,
      irregularity,
    )) {
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset).toBeLessThan(STEP);
      times.push(i * STEP + offset);
    }
  }
  return times;
}

describe("discrete discharges", () => {
  it("is repeatable, clustered and not quantized to simulation ticks", () => {
    const times = events("heavy-ion");
    expect(times).toEqual(events("heavy-ion"));
    expect(times).not.toEqual(events("heavy-ion", 43));
    const gaps = times.slice(1).map((t, i) => t - times[i]);
    expect(Math.max(...gaps)).toBeGreaterThan(0.06);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.003 - 1e-10);
    expect(
      times.some((t) => Math.abs(t / STEP - Math.round(t / STEP)) > 0.01),
    ).toBe(true);
  });
  it("covers sparse to dense rates and keeps stabilizers much sparser", () => {
    const count = (part: string, density = 65) =>
      events(part, 42, density).length / 60;
    expect(count("heavy-ion")).toBeGreaterThanOrEqual(25);
    expect(count("heavy-ion")).toBeLessThanOrEqual(45);
    expect(count("heavy-ion", 100)).toBeGreaterThan(count("heavy-ion") * 1.4);
    expect(count("heavy-ion", 10)).toBeLessThan(8);
    expect(count("stabilizers")).toBeLessThan(count("heavy-ion") * 0.5);
    expect(count("stabilizers")).toBeLessThan(count("service-ion"));
    expect(count("service-ion")).toBeLessThan(count("ion"));
    expect(count("ion")).toBeLessThan(count("heavy-ion"));
    expect(events("ion", 42, 0)).toEqual([]);
    expect(events("ion", 42, 65, 50, 65, 0)).toEqual([]);
  });
  it("restarts immediately after cutoff without carrying a backlog", () => {
    const stream = createDischarge(1);
    expect(stream.step(1, 1, 65, 50, 65)[0]).toBe(0);
    expect(stream.step(0, 1, 65, 50, 65)).toEqual([]);
    expect(stream.step(1, 1, 65, 50, 65)[0]).toBe(0);
    expect(events("ion", 42, 65, 50, 0)).not.toEqual(
      events("ion", 42, 65, 50, 100),
    );
  });
});
