// node scripts/migrate-shipcad-v0.mjs [input.json] > upgraded.json
// With no filename, read model JSON from standard input.
import { migrateShipCad } from "./migrate-shipcad.mjs";

await migrateShipCad(
  (codec, json) => codec.migrateLegacyModel(json),
  "version 0 or unversioned",
);
