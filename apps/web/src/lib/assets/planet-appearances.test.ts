import { CloudBodyPainter, RockBodyPainter, Vec2 } from "@void-drift/core";
import {
  FLIGHT_PASSES,
  type FlightFrame,
  gameSettings,
  Simulation,
} from "@void-drift/mode-a";
import { describe, expect, it, vi } from "vitest";
import { habitableMaterialKey, planetAppearances } from "./planet-appearances";

function pass(id: string) {
  const result = FLIGHT_PASSES.find((item) => item.id === id);
  if (!result) throw new Error(`Missing pass ${id}`);
  return result;
}

function planet(id: string, systemPosition: number, x: number) {
  return {
    id,
    systemPosition,
    pos: new Vec2(x, 50),
    orbitCenter: new Vec2(40, 50),
    orbitRadius: Math.hypot(x - 40, 0),
    orbitSpeed: 0,
    orbitAngle: 0,
    initialAngle: 0,
    radius: 10,
    mass: 100,
    color: "#777",
    type: "rock",
  };
}

describe("shared body appearance adapter", () => {
  it("culls a body just outside the view unless its atmosphere reaches in", () => {
    // Both bodies sit just beyond the left edge of the view by their radius.
    const mercury = planet("moon", 1, -10.01);
    const venus = planet("venus", 3, -10.01);
    const material = <T extends object>(painter: T) => {
      Object.assign(painter, {
        materials: [],
        body: vi.fn(),
        light: vi.fn(),
        atmosphere: vi.fn(),
      });
      return { painter, surface: { draw: vi.fn() } };
    };
    const rock = material(
      Object.create(RockBodyPainter.prototype) as RockBodyPainter,
    );
    const cloud = material(
      Object.create(CloudBodyPainter.prototype) as CloudBodyPainter,
    );
    const frame = {
      bodyAppearances: planetAppearances([mercury, venus], {
        mercury: rock,
        venus: cloud,
      }),
      camera: {
        zoom: 0.5,
        getViewRect: () => ({ x: 0, y: 0, width: 100, height: 100 }),
      },
      renderer: { drawPlanet: vi.fn() },
      sim: {
        planets: [mercury, venus],
        star: { pos: new Vec2(40, 50) },
        ticks: 9,
      },
    } as unknown as FlightFrame;
    const ctx = {} as CanvasRenderingContext2D;

    pass("planets").draw(frame, ctx);
    pass("body-light").draw(frame, ctx);
    expect(rock.surface.draw).not.toHaveBeenCalled();
    expect(rock.painter.body).not.toHaveBeenCalled();
    expect(rock.painter.light).not.toHaveBeenCalled();
    expect(cloud.painter.body).toHaveBeenCalledTimes(1);
    expect(cloud.painter.atmosphere).toHaveBeenCalledTimes(1);
  });
});

describe("generated planet material binding", () => {
  it.each([false, true])(
    "draws repeated families with %s distinct Habitable pairs",
    (distinct) => {
      const first = { ground: "archipelago", clouds: "fronts" } as const;
      const second = distinct
        ? ({ ground: "violet", clouds: "cover-40" } as const)
        : first;
      const worlds = [
        {
          ...planet("h1", 5, 20),
          type: "habitable",
          habitable: first,
          radius: 10,
        },
        { ...planet("o1", 8, 40), type: "outer-mercurial", radius: 12 },
        {
          ...planet("h2", 3, 60),
          type: "habitable",
          habitable: second,
          radius: 14,
        },
        { ...planet("o2", 11, 80), type: "outer-mercurial", radius: 16 },
      ];
      const rock = () => ({
        painter: {
          body: vi.fn(),
          light: vi.fn(),
        } as unknown as RockBodyPainter,
        surface: { draw: vi.fn() },
      });
      const clouded = () => ({
        ...rock(),
        clouds: { draw: vi.fn(), canvas: {} as CanvasImageSource },
      });
      const a = clouded();
      const b = distinct ? clouded() : a;
      const outer = rock();
      const materials = new Map([
        [habitableMaterialKey(first), a],
        [habitableMaterialKey(second), b],
      ]);
      const appearances = planetAppearances(worlds, {
        habitable: materials,
        outerMercurial: outer,
      });
      expect([...appearances.keys()].sort((x, y) => x - y)).toEqual([
        3, 5, 8, 11,
      ]);
      const frame = {
        camera: { zoom: 2 },
        sim: { ticks: 10, star: { pos: new Vec2(100, 200) } },
      } as FlightFrame;
      const ctx = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
      for (const world of worlds) {
        const appearance = appearances.get(world.systemPosition);
        expect(appearance).toBeDefined();
        appearance?.drawWorld(frame, ctx, world);
        appearance?.light?.draw(frame, ctx, world);
      }
      expect(a.painter.body).toHaveBeenCalledWith(ctx, 0, 20, 50, 10);
      expect(b.painter.body).toHaveBeenCalledWith(ctx, 0, 60, 50, 14);
      expect(a.surface.draw).toHaveBeenCalledWith(expect.any(Number), 40);
      expect(b.clouds.draw).toHaveBeenCalledWith(expect.any(Number), 56);
      expect(ctx.drawImage).toHaveBeenCalledWith(
        a.clouds.canvas,
        10,
        40,
        20,
        20,
      );
      expect(ctx.drawImage).toHaveBeenCalledWith(
        b.clouds.canvas,
        46,
        36,
        28,
        28,
      );
      expect(outer.painter.body).toHaveBeenCalledTimes(2);
      expect(outer.painter.body).toHaveBeenCalledWith(ctx, 0, 40, 50, 12);
      expect(outer.painter.body).toHaveBeenCalledWith(ctx, 0, 80, 50, 16);
      expect(outer.painter.light).toHaveBeenCalledWith(
        ctx,
        80,
        50,
        16,
        100,
        200,
      );
    },
  );

  it("rejects duplicate identities and positions even without materials", () => {
    expect(() =>
      planetAppearances([planet("same", 1, 0), planet("same", 2, 0)], {}),
    ).toThrow(/identity.*ambiguous/);
    expect(() =>
      planetAppearances([planet("a", 1, 0), planet("b", 1, 0)], {}),
    ).toThrow(/unique full-system positions/);
  });
  it("binds the mercurial identity across modes, replacement runs and changing ordinals", () => {
    const material = {
      painter: { body: vi.fn(), light: vi.fn() } as unknown as RockBodyPainter,
      surface: { draw: vi.fn() },
    };
    for (const mode of [
      "survival",
      "derelicts",
      "gauntlet",
      "practice",
    ] as const) {
      for (const seed of [1, 12345]) {
        const sim = new Simulation({ ...gameSettings("wasp"), mode, seed });
        const moon = sim.planets.find((body) => body.id === "moon");
        // White dwarfs retain only outer slots, so there is no inner Moon.
        if (!moon?.systemPosition) {
          expect(sim.star.appearance).toBe("white-dwarf");
          expect(
            planetAppearances(sim.planets, { mercury: material }).size,
          ).toBe(0);
          continue;
        }
        const map = planetAppearances(sim.planets, { mercury: material });
        expect([...map.keys()]).toEqual([moon.systemPosition]);
        expect(planetAppearances(sim.planets, {}).size).toBe(0);
      }
    }
    const staged = [planet("rock", 1, 0), planet("moon", 2, 50)];
    expect([
      ...planetAppearances(staged, { mercury: material }).keys(),
    ]).toEqual([2]);
  });
});
