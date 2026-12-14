import { z } from "zod";
import { buildMounts } from "../build-renderer";
import {
  type createPlayerRoster,
  defaultLoadout,
  flightChassis,
  PartIdSchema,
  PLAYER_ROSTER,
} from "./loadout";
import { ShipProfileIdSchema } from "./ship-profile";

export const BuildLinkShipSchema = ShipProfileIdSchema.exclude([
  "fighter-mk2",
  "bug",
]);
export const BuildLinkPartSchema = z.union([
  PartIdSchema.exclude(["rail"]),
  z.literal("-"),
]);

/** Validate decoded v1 fields against the recipient's effective Playground setting. */
export function buildLinkSchema(
  playgroundOn: boolean,
  roster: ReturnType<typeof createPlayerRoster> = PLAYER_ROSTER,
) {
  return z
    .object({
      v: z.literal("1"),
      ship:
        roster.release === "shipped"
          ? BuildLinkShipSchema
          : roster.PlayerIdSchema,
      parts: z.array(BuildLinkPartSchema),
      playground: z.literal("on").optional(),
    })
    .strict()
    .transform((link) => ({
      ...link,
      chassis:
        roster.release === "shipped" &&
        link.ship === "fighter" &&
        (playgroundOn || link.playground === "on")
          ? ("fighter-mk2" as const)
          : link.ship,
      playgroundOn: playgroundOn || link.playground === "on",
    }))
    .superRefine((link, ctx) => {
      const build = defaultLoadout(link.chassis);
      const physical = flightChassis(build).mounts;
      const count =
        physical?.length ??
        buildMounts(build).filter((mount) => !mount.linkedTo).length;
      if (link.parts.length !== count)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Incorrect mount count",
        });
    });
}
export type ParsedBuildLink = z.output<ReturnType<typeof buildLinkSchema>>;
