import { expect, it } from "vitest";
import { defaultLoadout, PLAYER_ROSTER } from "./schemas/loadout";
import { gameSettings, Simulation } from "./simulation";

it("launches a sanctioned Mk.2 fitting without changing the salvage schedule", () => {
  const mk2 = defaultLoadout("fighter-mk2");
  mk2.side = "service-ion";
  mk2.hull[0] = "drone-launcher";
  mk2.aft[0] = "fusion";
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
