// node scripts/migrate-shipcad-v1.0.0.mjs [input.json] > upgraded.json
// With no filename, read model JSON from standard input.
import { migrateShipCad } from "./migrate-shipcad.mjs";

await migrateShipCad(
  (codec, json) => codec.migrateModelV1_0(json),
  "version 1.0.0",
);
