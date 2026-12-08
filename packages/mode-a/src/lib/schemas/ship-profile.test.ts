import { expect, it } from "vitest";
import { SHIP_IDENTITY } from "../config";
import { ShipIdentitiesSchema } from "./ship-profile";

it("accepts two roster ids sharing a non-empty display name", () => {
  const identities = {
    ...SHIP_IDENTITY,
    scout: { ...SHIP_IDENTITY.scout, shortName: "Fighter" },
  };
  expect(ShipIdentitiesSchema.parse(identities).scout.shortName).toBe(
    "Fighter",
  );
  expect(identities.fighter.shortName).toBe("Fighter");
  expect(
    ShipIdentitiesSchema.safeParse({
      ...identities,
      scout: { ...identities.scout, shortName: "" },
    }).success,
  ).toBe(false);
});
