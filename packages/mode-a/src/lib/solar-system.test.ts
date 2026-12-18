import { assert, describe, expect, it } from "vitest";
import { gameSettings, Simulation } from "./simulation";
import { generateSolarSystem } from "./solar-system";

describe("Mode A solar system adapter", () => {
  it("reproduces current and seasonal systems independently", () => {
    for (const seasonal of [false, true]) {
      const input = { seed: 12345, starSelection: "yellow" };
      const system = generateSolarSystem(input, seasonal);
      expect(system).toEqual(generateSolarSystem(input, seasonal));
      const moon = system.planets.find((p) => p.id === "moon");
      expect(moon?.radius).toBeGreaterThanOrEqual(seasonal ? 16 : 24);
      expect(moon?.radius).toBeLessThan(seasonal ? 36 : 54);
    }
  });
});

// Captured by running the HEAD generator before the shared-world extraction.
it("preserves historical seasonal geometry for both roster branches", () => {
  const fixtures = [
    {
      seed: 1,
      star: [
        58.29091699235141, 3087.575319938115, 248.49850381594314,
        83.272738560502, 269.8345129284615,
      ],
      planets: [
        [
          "moon",
          30.251877274364233,
          214.8436654860952,
          3.787364476827695,
          925.5463609060972,
          -221.58178036591767,
          -56.29614551858526,
          1,
        ],
        [
          "habitable",
          34.64432304366019,
          666.6113989637305,
          2.0594885173533086,
          3028.750324140848,
          -362.95509524239134,
          661.5829300873477,
          2,
        ],
        [
          "outer-mercurial",
          33.59174522012472,
          1039.3190544892211,
          2.0594885173533086,
          989.1641467189237,
          -537.9307407442088,
          990.6642573736739,
          3,
        ],
      ],
    },
    {
      seed: 12345,
      star: [
        134.5040642041713, 34890.53818380629, 835.3506830524087,
        192.14866314881613, 622.6328307065977,
      ],
      planets: [
        [
          "moon",
          33.788402889855206,
          226.93706603867133,
          5.602506898901797,
          993.1175815387664,
          126.36322437684726,
          -69.81612314315953,
          1,
        ],
        [
          "outer-mercurial",
          29.90500727109611,
          398.7759288263726,
          5.602506898901797,
          919.3207236280352,
          259.9071026136678,
          -177.9578234702751,
          2,
        ],
        [
          "habitable",
          42.42699273915717,
          676.0598234457549,
          3.8746309394274117,
          3208.0350441427404,
          -552.4103595068734,
          -379.3723195971206,
          3,
        ],
      ],
    },
  ];
  for (const fixture of fixtures) {
    const { star, planets } = generateSolarSystem(
      { seed: fixture.seed, centerX: -50, centerY: 73 },
      true,
    );
    assert.isDefined(star.damageField);
    assert.isDefined(star.collectionField);
    [
      star.radius,
      star.mass,
      star.influenceRadius,
      star.damageField.reach,
      star.collectionField.reach,
    ].forEach((value, i) => {
      expect(value).toBeCloseTo(fixture.star[i], 9);
    });
    expect(planets).toHaveLength(fixture.planets.length);
    planets.forEach((p, i) => {
      const [id, ...numbers] = fixture.planets[i];
      expect(p.id).toBe(id);
      [
        p.radius,
        p.orbitRadius,
        p.orbitAngle,
        p.mass,
        p.pos.x,
        p.pos.y,
        p.systemPosition,
      ].forEach((value, j) => {
        expect(value).toBeCloseTo(numbers[j] as number, 9);
      });
    });
  }
});

it("uses seeded systems for Survival and Derelicts and stamped Sirius B for Gauntlet", () => {
  const systems = (["survival", "derelicts", "gauntlet"] as const).map(
    (mode) => {
      const sim = new Simulation({
        ...gameSettings("wasp"),
        mode,
        seed: 12345,
        experimental: "On",
      });
      return { star: sim.star, planets: sim.planets };
    },
  );
  expect(systems[1]).toEqual(systems[0]);
  expect(systems[2]).toEqual(
    generateSolarSystem({ seed: 12345, starSelection: "sirius-b" }),
  );
});
