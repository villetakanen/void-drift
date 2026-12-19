import {
  buildMounts,
  buildStats,
  defaultLoadout,
  LoadoutSchema,
  PARTS,
} from "@void-drift/mode-a";
import { describe, expect, it } from "vitest";
import { applyMountChoice, canEmptyMount } from "./hangar-fitting";

function mount(build: ReturnType<typeof defaultLoadout>, key: string) {
  const result = buildMounts(build).find((item) => item.key === key);
  if (!result) throw new Error(`Missing mount ${key}`);
  return result;
}

describe("Hangar fitting", () => {
  it("edits Corvette side pairs independently while retaining at least one", () => {
    const base = defaultLoadout("corvette-mk1");
    for (const key of ["side-1-port", "side-2-port"])
      expect(canEmptyMount(base, mount(base, key))).toBe(true);
    for (const key of ["side-1-starboard", "side-2-starboard"])
      expect(canEmptyMount(base, mount(base, key))).toBe(false);
    const empty = LoadoutSchema.parse(
      applyMountChoice(base, mount(base, "side-1-port"), null),
    );
    expect(empty).toMatchObject({ side: null, side2: "ion" });
    expect(canEmptyMount(empty, mount(empty, "side-1-port"))).toBe(true);
    expect(canEmptyMount(empty, mount(empty, "side-2-port"))).toBe(false);
    const refitted = LoadoutSchema.parse(
      applyMountChoice(empty, mount(empty, "side-1-port"), "heavy-ion"),
    );
    expect(refitted).toMatchObject({ side: "heavy-ion", side2: "ion" });
    expect(canEmptyMount(refitted, mount(refitted, "side-2-port"))).toBe(true);
    const pair2 = LoadoutSchema.parse(
      applyMountChoice(refitted, mount(refitted, "side-2-port"), "fusion"),
    );
    expect(pair2).toMatchObject({ side: "heavy-ion", side2: "fusion" });
    for (const item of buildMounts(base).filter(
      (item) => item.group !== "side",
    ))
      expect(canEmptyMount(base, item)).toBe(true);
  });

  it("keeps required linked engines fitted and swaps the primary", () => {
    const base = defaultLoadout("fighter-mk2");
    expect(canEmptyMount(base, mount(base, "left"))).toBe(false);
    expect(canEmptyMount(base, mount(base, "right"))).toBe(false);
    expect(
      LoadoutSchema.parse(
        applyMountChoice(base, mount(base, "left"), "heavy-ion"),
      ).side,
    ).toBe("heavy-ion");
  });

  it("uses effective Playground life support in flight estimates", () => {
    const fighter = defaultLoadout("fighter-mk2");
    expect(buildStats(fighter, PARTS, true).lifeSupportDrain).toBe(0.72);
    expect(buildStats(fighter, PARTS, false).lifeSupportDrain).toBe(0.8);
    expect(
      buildStats(defaultLoadout("corvette-mk1"), PARTS, true).lifeSupportDrain,
    ).toBe(0.72);
  });
});
