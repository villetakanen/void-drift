import { buildSlotLinks, CHASSIS, type Loadout } from "@void-drift/mode-a";
import { expect, it } from "vitest";
import {
  fitPreviewPart,
  MountPlanSchema,
  moveMount,
  moveSlotLinkLine,
  newMountPlan,
  previewMounts,
  previewSlotLinkLines,
  snapSlotLinkX,
} from "./mount-plan";

it("captures every chassis's authored routes, including empty and multi-link maps", () => {
  for (const chassis of Object.keys(CHASSIS) as Loadout["chassis"][]) {
    const plan = newMountPlan(chassis);
    expect(plan.version).toBe(2);
    expect(plan.baselineSlotLinkLines).toEqual(CHASSIS[chassis].slotLinkLines);
    expect(plan.slotLinkLines).toEqual(plan.baselineSlotLinkLines);
  }
});

it("edits only the selected route and round-trips both paths", () => {
  const plan = newMountPlan("fighter");
  const next = moveSlotLinkLine(plan, "right", -38.75);
  expect(next).toEqual({ ...plan, slotLinkLines: { right: -39 } });
  expect(moveSlotLinkLine(next, "right", -38.8)).toBe(next);
  expect(() => moveSlotLinkLine(next, "hull-0", 5)).toThrow(/hull-0/);
  expect(CHASSIS.fighter.slotLinkLines).toEqual(plan.baselineSlotLinkLines);
  expect(MountPlanSchema.parse(JSON.parse(JSON.stringify(next)))).toEqual(next);

  const mounts = previewMounts(next);
  const [original] = buildSlotLinks(plan.chassis, mounts);
  const [draft] = buildSlotLinks(
    plan.chassis,
    mounts,
    previewSlotLinkLines(next),
  );
  expect(draft.points).toEqual([
    original.points[0],
    [-39, original.primary.y],
    [-39, original.secondary.y],
    original.points[3],
  ]);
  expect(
    buildSlotLinks(plan.chassis, mounts, previewSlotLinkLines(next, true)),
  ).toEqual([original]);
  expect(buildSlotLinks(plan.chassis, mounts, {})).toEqual([]);
});

it("snaps ties away from zero without corrupting large numbers or small offsets", () => {
  expect(
    [
      0.25,
      -0.25,
      0.75,
      -0.75,
      -0.01,
      0.75 - Number.EPSILON,
      Number.MAX_VALUE,
    ].map(snapSlotLinkX),
  ).toEqual([0.5, -0.5, 1, -1, 0, 0.5, Number.MAX_VALUE]);
  expect(() => snapSlotLinkX(Infinity)).toThrow(/finite/);
});

it("rejects missing, extra, non-number and off-grid crossbar entries at their fields", () => {
  const plan = newMountPlan("fighter");
  plan.mirrorPairs.push({ a: "hull-0", b: "hull-1", origin: "planner" });
  const linked = moveMount(plan, "hull-0", {});
  for (const field of ["slotLinkLines", "baselineSlotLinkLines"] as const) {
    expect(
      MountPlanSchema.safeParse({ ...linked, [field]: undefined }).success,
    ).toBe(false);
    for (const [map, key] of [
      [{}, "right"],
      [{ right: -40, "hull-1": 2 }, "hull-1"],
      [{ right: -38.25 }, "right"],
      [{ right: -38 + 2 ** -47 }, "right"],
      [{ right: "-38" }, "right"],
      [{ right: Infinity }, "right"],
      [JSON.parse('{"right":-40,"__proto__":0}'), "__proto__"],
    ] as const) {
      const invalid = MountPlanSchema.safeParse({ ...linked, [field]: map });
      expect(invalid.success).toBe(false);
      expect(invalid.error?.issues.map((issue) => issue.path)).toContainEqual([
        field,
        key,
      ]);
    }
  }
  expect(
    buildSlotLinks(linked.chassis, previewMounts(linked), linked.slotLinkLines),
  ).toHaveLength(1);
});

it.each([
  ["side-1-port", "side"],
  ["side-1-starboard", "side"],
  ["side-2-port", "side2"],
  ["side-2-starboard", "side2"],
] as const)("fits Corvette pair from %s independently", (key, field) => {
  const plan = newMountPlan("corvette-mk1");
  const next = fitPreviewPart(plan, key, "heavy-ion");
  expect(next).toBeDefined();
  if (!next) throw new Error("Fitting failed");
  expect(next.previewLoadout[field]).toBe("heavy-ion");
  expect(next.previewLoadout[field === "side" ? "side2" : "side"]).toBe("ion");
  expect(next.mounts).toEqual(plan.mounts);
  expect(next.mirrorPairs).toEqual(plan.mirrorPairs);
  expect(next.slotLinkLines).toEqual(plan.slotLinkLines);
  const pair = key.slice(0, 6);
  expect(
    previewMounts(next)
      .filter((m) => m.key.startsWith(pair))
      .map((m) => m.part),
  ).toEqual(["heavy-ion", "heavy-ion"]);
  const exported = MountPlanSchema.parse(JSON.parse(JSON.stringify(next)));
  expect(exported.previewLoadout.side).toBe(
    field === "side" ? "heavy-ion" : "ion",
  );
  expect(exported.previewLoadout.side2).toBe(
    field === "side2" ? "heavy-ion" : "ion",
  );
});

it.each(["left", "right"])("fits a single production pair from %s", (key) => {
  const plan = newMountPlan("fighter");
  const next = fitPreviewPart(plan, key, "heavy-ion");
  if (!next) throw new Error("Expected a valid side engine fitting");
  expect(next.previewLoadout.side).toBe("heavy-ion");
  expect(
    previewMounts(next)
      .filter((m) => m.group === "side")
      .map((m) => m.part),
  ).toEqual(["heavy-ion", "heavy-ion"]);
});

it("rejects invalid choices and allows only production-valid empty fittings", () => {
  const plan = newMountPlan("corvette-mk1");
  expect(fitPreviewPart(plan, "missing", "ion")).toBeUndefined();
  expect(
    fitPreviewPart(plan, "side-1-port", "not-a-part" as never),
  ).toBeUndefined();
  expect(
    fitPreviewPart(plan, "side-1-port", "light-ion-cannon"),
  ).toBeUndefined();
  const empty = fitPreviewPart(plan, "side-1-port", null);
  if (!empty) throw new Error("Expected the non-required pair to be removable");
  expect(empty.previewLoadout.side).toBeNull();
  expect(fitPreviewPart(empty, "side-2-port", null)).toBeUndefined();
  expect(fitPreviewPart(newMountPlan("fighter"), "left", null)).toBeUndefined();
});

it("does not fit a planner-only mirror partner", () => {
  const plan = newMountPlan("fighter");
  plan.mirrorPairs.push({ a: "hull-0", b: "hull-1", origin: "planner" });
  const linked = moveMount(plan, "hull-0", {});
  const next = fitPreviewPart(linked, "hull-0", "light-ion-cannon");
  if (!next) throw new Error("Expected a valid hull fitting");
  expect(next.previewLoadout.hull[0]).toBe("light-ion-cannon");
  expect(next.previewLoadout.hull[1]).toBe(linked.previewLoadout.hull[1]);
});

it.each(["aft-0", "aft-1"])(
  "fits Fiddler linked rear engines from %s",
  (key) => {
    const next = fitPreviewPart(newMountPlan("fiddler"), key, "heavy-ion");
    expect(next?.previewLoadout.aft).toEqual(["heavy-ion", "heavy-ion"]);
  },
);
