import { defaultLoadout } from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import { BURN_IDS, DT, TICK_RATE } from "./burns";
import { calculate } from "./calculate";

const fighter = { label: "Fighter", loadout: defaultLoadout("fighter") };

describe("sample heading", () => {
  it("stays 0 and matches the travel direction during the first 6 s on both engines", () => {
    const samples = calculate(fighter, "turn").slice(0, 6 * TICK_RATE + 1);
    for (const s of samples) {
      expect(s.heading).toBe(0);
      if (Math.hypot(s.vx, s.vy) > 1e-6)
        expect((Math.atan2(s.vy, s.vx) * 180) / Math.PI).toBeCloseTo(
          s.heading,
          6,
        );
    }
    expect(samples.at(-1)?.vx).toBeGreaterThan(0);
  });

  it("equals the time-integral of spin on every burn", () => {
    for (const burn of BURN_IDS) {
      const samples = calculate(fighter, burn);
      let integral = 0;
      for (let i = 1; i < samples.length; i++) {
        integral += ((samples[i].spin + samples[i - 1].spin) / 2) * DT;
        expect(Math.abs(samples[i].heading - integral)).toBeLessThan(0.5);
      }
    }
  });
});
