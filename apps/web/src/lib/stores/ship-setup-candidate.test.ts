import {
  createPlayerRoster,
  defaultBuildStore,
  defaultLoadout,
  starterLoadout,
} from "@void-drift/mode-a";
import { describe, expect, it, vi } from "vitest";

vi.mock("@void-drift/mode-a", async (importOriginal) => {
  const original = await importOriginal<typeof import("@void-drift/mode-a")>();
  return { ...original, PLAYER_ROSTER: original.createPlayerRoster("mk2") };
});

import {
  initializeShipSetup,
  resetShipSetupForTests,
  setActiveChassis,
  setExperimentalSetting,
  shipSetup,
} from "./ship-setup";

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

describe("candidate roster in the web store", () => {
  for (const setting of ["Off", "On"] as const) {
    it(`recovers retired Mk.1 independently with Playground ${setting}`, () => {
      resetShipSetupForTests();
      const storage = new MemoryStorage();
      const builds = defaultBuildStore();
      builds.activeChassis = "fighter";
      builds.fighter.hull[0] = "laser";
      builds.wasp.hull[0] = "battery";
      builds.wasp.linkedEngines = true;
      builds["fighter-mk2"].hull[0] = "gravity-coil";
      builds["fighter-mk2"].linkedEngines = true;
      storage.setItem("void-drift-builds-v3", JSON.stringify(builds));
      storage.setItem("void-drift:experimental", setting);
      initializeShipSetup(storage);
      expect(shipSetup.get().builds).not.toHaveProperty("fighter");
      expect(shipSetup.get().builds.activeChassis).toBe("wasp");
      expect(shipSetup.get().builds.wasp).toEqual(builds.wasp);
      expect(shipSetup.get().builds["fighter-mk2"]).toEqual(
        builds["fighter-mk2"],
      );
      const json = storage.getItem("void-drift-builds-v3");
      expect(json).not.toBeNull();
      const persisted: unknown = JSON.parse(json ?? "null");
      expect(persisted).not.toHaveProperty("fighter");
      expect(
        createPlayerRoster("mk2").BuildStoreSchema.parse(persisted),
      ).toEqual(shipSetup.get().builds);
      setActiveChassis("fighter");
      expect(shipSetup.get().builds.activeChassis).toBe("wasp");
      setActiveChassis("fighter-mk2");
      setExperimentalSetting(setting === "On" ? "Off" : "On");
      expect(shipSetup.get().builds.activeChassis).toBe("fighter-mk2");
      expect(shipSetup.get().builds["fighter-mk2"]).toEqual(
        builds["fighter-mk2"],
      );
    });
  }
  it("imports a candidate Mk.2 link and rejects a retired link", () => {
    resetShipSetupForTests();
    const storage = new MemoryStorage();
    expect(
      initializeShipSetup(
        storage,
        "?v=1&ship=fighter-mk2&parts=ion,battery,-,-,-&playground=on",
      ),
    ).toBe("valid");
    expect(shipSetup.get().builds.activeChassis).toBe("fighter-mk2");
    const before = shipSetup.get();
    expect(
      initializeShipSetup(
        storage,
        "?v=1&ship=fighter&parts=ion,battery,-,-,-&playground=on",
      ),
    ).toBe("malformed");
    expect(shipSetup.get()).toEqual(before);
  });
  it("starts with the fitted Wasp and rejects retired launch even On", () => {
    resetShipSetupForTests();
    initializeShipSetup(new MemoryStorage());
    expect(shipSetup.get().builds.wasp).toEqual(starterLoadout("wasp"));
    expect(shipSetup.get().builds.activeChassis).toBe("wasp");
    expect(
      createPlayerRoster("mk2").canLaunch(defaultLoadout("fighter"), true),
    ).toBe(false);
  });
});
