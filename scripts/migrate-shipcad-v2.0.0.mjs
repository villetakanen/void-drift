// node scripts/migrate-shipcad-v2.0.0.mjs [input.json] > upgraded.json
import { migrateShipCad } from "./migrate-shipcad.mjs";

await migrateShipCad(
  (codec, json) => codec.migrateModelV2(json),
  "version 0 or 1.x",
);
