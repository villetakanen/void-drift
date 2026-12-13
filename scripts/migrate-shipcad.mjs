import { readFile } from "node:fs/promises";
import { text } from "node:stream/consumers";
import { fileURLToPath } from "node:url";
import { createViteServer } from "vitest/node";

export async function migrateShipCad(convert, expected) {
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
    const codec = await server.ssrLoadModule(
      "/packages/ship-cad/src/lib/saved-model.ts",
    );
    const converted = convert(codec, json);
    if (converted === null) {
      console.error(`Expected valid ${expected} ShipCAD model JSON.`);
      process.exitCode = 1;
    } else {
      process.stdout.write(`${converted}\n`);
    }
  } finally {
    await server.close();
  }
}
