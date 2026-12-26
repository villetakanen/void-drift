import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

const home = process.env.FAB_HOME || join(homedir(), ".fab");
if (!isAbsolute(home))
  throw Error("Use an absolute FAB_HOME outside the checkout");
const config = join(home, "adapters.json");
const data = existsSync(config)
  ? JSON.parse(readFileSync(config, "utf8"))
  : { adapters: {} };
const source = readFileSync(new URL("./adapter.mjs", import.meta.url));
const hash = createHash("sha256").update(source).digest("hex").slice(0, 16);
const file = join(home, "adapters", "void-drift-spec-" + hash + ".mjs");
const find = (tool) =>
  execFileSync("/usr/bin/which", [tool], { encoding: "utf8" })
    .trim()
    .split("\n")[0];
const bundled =
  "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex";
const codex =
  process.env.VOID_DRIFT_CODEX ||
  (existsSync(bundled) ? bundled : find("codex"));
const agy = find("agy"),
  pnpm = find("pnpm");
for (const [harness, model, program] of [
  ["vd-astra", "gpt-6.3-astra", codex],
  ["vd-neon", "gemini-4-neon-high", agy],
]) {
  if (!isAbsolute(program)) throw Error("Expected absolute executable");
  accessSync(program, constants.X_OK);
  const prior = data.adapters[harness];
  if (
    prior &&
    !prior.work.argv[1]?.startsWith(join(home, "adapters", "void-drift-spec-"))
  )
    throw Error("Binding conflict: " + harness);
  data.adapters[harness] = {
    models: [model],
    work: {
      harness,
      argv: [process.execPath, file, harness, program, pnpm],
      timeout_seconds: 1200,
      read_only: harness !== "vd-neon",
    },
    decision: null,
  };
}
mkdirSync(join(home, "adapters"), { recursive: true, mode: 0o700 });
writeFileSync(file, source, { mode: 0o600 });
const temp = config + "." + process.pid;
writeFileSync(temp, JSON.stringify(data, null, 2) + "\n", {
  flag: "wx",
  mode: 0o600,
});
renameSync(temp, config);
