import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("selects the candidate roster for launch validation and preserves salvage scheduling", async () => {
  vi.stubGlobal("__ROSTER_CANDIDATE__", true);
  vi.resetModules();
  const { defaultLoadout, PLAYER_ROSTER } = await import("./schemas/loadout");
  const { gameSettings, Simulation } = await import("./simulation");
  const mk2 = defaultLoadout("fighter-mk2");
  mk2.side = "service-ion";
  mk2.hull[0] = "drone-launcher";
  mk2.aft[0] = "fusion";
  expect(PLAYER_ROSTER.release).toBe("mk2");
  for (const experimental of ["Off", "On"] as const) {
    expect(PLAYER_ROSTER.canLaunch(mk2, experimental === "On")).toBe(true);
    const sim = new Simulation({
      ...gameSettings("fighter-mk2"),
      loadout: mk2,
      experimental,
    });
    expect(sim.settings.loadout).toEqual(mk2);
    expect(sim.salvage).toBeDefined();
    const wasp = new Simulation({ ...gameSettings("wasp"), experimental });
    expect(sim.salvage?.nextPass).toBe(wasp.salvage?.nextPass);
  }
});
