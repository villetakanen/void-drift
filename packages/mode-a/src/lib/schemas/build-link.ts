import { z } from "zod";
import { buildMounts } from "../build-renderer";
import { defaultLoadout, PartIdSchema, PLAYER_ROSTER } from "./loadout";

export const BuildLinkPartSchema = z.union([
  PartIdSchema.exclude(["rail"]),
  z.literal("-"),
]);

/** Validate decoded v1 fields against the recipient's effective Playground setting. */
export function buildLinkSchema(
  playgroundOn: boolean,
  roster: typeof PLAYER_ROSTER = PLAYER_ROSTER,
) {
  return z
    .object({
      v: z.literal("1"),
      ship: roster.PlayerIdSchema,
      parts: z.array(BuildLinkPartSchema),
      playground: z.literal("on").optional(),
    })
    .strict()
    .transform((link) => ({
      ...link,
      chassis: link.ship,
      playgroundOn: playgroundOn || link.playground === "on",
    }))
    .superRefine((link, ctx) => {
      const build = defaultLoadout(link.chassis);
      const count = buildMounts(build).filter(
        (mount) => !mount.linkedTo,
      ).length;
      if (link.parts.length !== count)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Incorrect mount count",
        });
    });
}
export type ParsedBuildLink = z.output<ReturnType<typeof buildLinkSchema>>;
