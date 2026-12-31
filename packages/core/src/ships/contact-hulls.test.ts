import { describe, expect, it } from "vitest";
import { CONTACT_HULLS } from "./contact-hulls";

describe("contact hulls", () => {
  it("bounds every authored chassis vertex", () => {
    expect(Object.keys(CONTACT_HULLS)).toEqual(
      expect.arrayContaining([
        "bug",
        "fighter",
        "fighter-mk2",
        "corvette",
        "corvette-mk1",
        "scout",
        "ahk-mk1",
        "fiddler",
        "wasp",
      ]),
    );
    for (const shape of Object.values(CONTACT_HULLS))
      for (const piece of shape.pieces ?? [])
        for (const [x, y] of piece)
          expect(Math.hypot(x, y)).toBeLessThanOrEqual(shape.radius);
  });
});
