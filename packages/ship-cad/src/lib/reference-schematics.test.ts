import { createHash } from "node:crypto";
import {
  FIGHTER_MK2_CAD_COCKPIT,
  FIGHTER_MK2_CAD_MESHES,
} from "@void-drift/core";
import { AEGIS_VISOR_MK2_OUTLINE } from "@void-drift/core/ships/aegis-visor";
import { SCOUT, WASP } from "@void-drift/mode-a";
import { expect, it } from "vitest";
import {
  FIGHTER_MK2_MATERIAL_PATHS,
  SCHEMATIC_PATHS,
} from "./reference-schematics";

// Each baseline pairs the production coordinates with the reviewed Stage paths.
// On a mismatch, retrace the changed boundary or interior lines in CAD units,
// check the registration at 100% zoom, then update the affected baseline.
function fingerprint(master: unknown, trace: unknown) {
  return createHash("sha256")
    .update(JSON.stringify([master, trace]))
    .digest("hex");
}

it("keeps the Wasp schematic registered to the Mode A facets", () => {
  expect(
    fingerprint(
      WASP.facets.map((f) => f.points),
      SCHEMATIC_PATHS.wasp,
    ),
  ).toBe("06cd4afbe2b47ddf05582c565bf6cf05cfbfbf5b612e4e739c6762b271365bda");
});

it("keeps the Scout schematic registered to the Mode A facets and cockpit collar", () => {
  expect(
    fingerprint(
      [SCOUT.facets.map((f) => f.points), SCOUT.cockpit],
      SCHEMATIC_PATHS.scout,
    ),
  ).toBe("a45d1de1481220666fea3a47f2793d9babdeded475c5367cabe7b61c5a0816b3");
});

const fighter = SCHEMATIC_PATHS["fighter-mk2"];
const visorStart = fighter.details.lastIndexOf("M ");
it("keeps the Fighter Mk.2 schematic registered to the Core CAD triangles", () => {
  const triangles = FIGHTER_MK2_CAD_MESHES.flatMap((mesh) =>
    mesh.faces.flatMap<readonly number[]>(([, ...faces]) => faces),
  );
  expect(
    fingerprint(triangles, [
      fighter.outline,
      fighter.details.slice(0, visorStart).trim(),
    ]),
  ).toBe("b870bae139e79e7d5fc492b493bad18c573974dbd7a5150e732c79c7fcb23869");
});

it("keeps Fighter Mk.2 material fills in the reviewed Core paint order", () => {
  expect(FIGHTER_MK2_MATERIAL_PATHS.map(({ ramp }) => ramp)).toEqual([
    "weapon",
    "adv-mk2",
  ]);
  expect(FIGHTER_MK2_MATERIAL_PATHS.every(({ path }) => path.length > 0)).toBe(
    true,
  );
});

it("keeps the Fighter Mk.2 visor curve registered to the Core outline", () => {
  expect(
    fingerprint(
      [FIGHTER_MK2_CAD_COCKPIT, AEGIS_VISOR_MK2_OUTLINE],
      fighter.details.slice(visorStart),
    ),
  ).toBe("61f1b14a9775ec8f8b61246bb843db00768d4f09407e901fa8b8e51b797f6315");
});
