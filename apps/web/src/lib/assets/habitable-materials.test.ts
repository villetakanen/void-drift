import { PLANET_MAPS, type Planet } from "@void-drift/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HabitableMaterials } from "./habitable-materials";

const create = vi.hoisted(() => vi.fn());
vi.mock("@void-drift/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@void-drift/core")>()),
  createCloudedWorld: create,
}));

const world = (
  id: string,
  ground: "archipelago" | "violet",
  clouds: "fronts" | "cover-40",
) => ({ id, type: "habitable", habitable: { ground, clouds } }) as Planet;

describe("Habitable material preparation", () => {
  beforeEach(() => create.mockReset());

  it.each([false, true])(
    "prepares repeated worlds with %s distinct pairs once, including concurrent requests",
    async (distinct) => {
      const first = world("h1", "archipelago", "fronts");
      const second = distinct
        ? world("h2", "violet", "cover-40")
        : world("h2", "archipelago", "fronts");
      const created: object[] = [];
      create.mockImplementation(async () => {
        const material = { painter: { dispose: vi.fn() } };
        created.push(material);
        return material;
      });
      const cache = new HabitableMaterials();
      await Promise.all([
        cache.prepare([first, second]),
        cache.prepare([second, first]),
      ]);
      expect(create).toHaveBeenCalledTimes(distinct ? 2 : 1);
      expect(create).toHaveBeenCalledWith(
        PLANET_MAPS.habitableArchipelago,
        PLANET_MAPS.habitableFronts,
      );
      expect(cache.materials.get("archipelago/fronts")).toBe(created[0]);
      if (distinct) {
        expect(create).toHaveBeenCalledWith(
          PLANET_MAPS.habitableViolet,
          PLANET_MAPS.habitableCover40,
        );
        expect(cache.materials.get("violet/cover-40")).toBe(created[1]);
      }
      await cache.prepare([first, second]);
      expect(create).toHaveBeenCalledTimes(distinct ? 2 : 1);
    },
  );
});
