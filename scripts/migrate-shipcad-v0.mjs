// node scripts/migrate-shipcad-v0.mjs [input.json] > upgraded.json
// With no filename, read model JSON from standard input.
import { readFile } from "node:fs/promises";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";
import { createViteServer } from "vitest/node";

const json = process.argv[2]
  ? await readFile(process.argv[2], "utf8")
  : await text(process.stdin);
const server = await createViteServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false,
  appType: "custom",
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const { migrateLegacyModel } = await server.ssrLoadModule(
    "/packages/ship-cad/src/lib/saved-model.ts",
  );
  const converted = migrateLegacyModel(json);
  if (converted === null) {
    console.error(
      "Expected valid version 0 or unversioned ShipCAD model JSON.",
    );
    process.exitCode = 1;
  } else {
    process.stdout.write(`${converted}\n`);
  }
} finally {
  await server.close();
}
