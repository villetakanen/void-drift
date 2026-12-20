// node scripts/migrate-shipcad-v2.1.0.mjs [input.json] > upgraded.json
import { migrateShipCad } from "./migrate-shipcad.mjs";

await migrateShipCad(
  (codec, json) => codec.migrateModelV2_0(json),
  "version 2.0.0",
);
