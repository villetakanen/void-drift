import { z } from "zod";

export const ShipProfileIdSchema = z.enum([
  "wasp",
  "scout",
  "fighter",
  "fighter-mk2",
  "corvette",
  "corvette-mk1",
  "fiddler",
  "bug",
]);

export const ShipProfileSchema = z.object({
  id: ShipProfileIdSchema,
  thrustMultiplier: z.number().positive(),
  turnMultiplier: z.number().positive(),
  hullMultiplier: z.number().positive(),
  powerDrainMultiplier: z.number().positive(),
  zoomDefault: z.number().positive(),
  tint: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export const ShipProfilesSchema = z.array(ShipProfileSchema).length(8);

/** Display identity is independent of the roster id. */
export const ShipIdentitySchema = z
  .object({
    shortName: z.string().min(1),
    longName: z.string().min(1),
    trait: z.string().min(1),
  })
  .strict();

export const ShipIdentitiesSchema = z
  .object({
    wasp: ShipIdentitySchema,
    scout: ShipIdentitySchema,
    fighter: ShipIdentitySchema,
    "fighter-mk2": ShipIdentitySchema,
    corvette: ShipIdentitySchema,
    "corvette-mk1": ShipIdentitySchema,
    fiddler: ShipIdentitySchema,
    bug: ShipIdentitySchema,
  })
  .strict();

export type ShipProfileId = z.infer<typeof ShipProfileIdSchema>;
export type ShipProfile = z.infer<typeof ShipProfileSchema>;
export type ShipIdentity = z.infer<typeof ShipIdentitySchema>;
