import { spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmdirSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

function run(command, args, options) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      result.stderr?.trim() ||
        `${command} ${args[0]} failed (${result.signal ?? result.status})`,
    );
  return result.stdout?.trimEnd();
}

const git = (...args) => run("git", args);
const oid = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const zero = /^0+$/;

function commit(object) {
  const result = spawnSync(
    "git",
    ["rev-parse", "--quiet", "--verify", `${object}^{commit}`],
    { encoding: "utf8" },
  );
  if (result.error) throw result.error;
  if (result.status === 1) return undefined;
  if (result.status !== 0) throw new Error(`Could not resolve ${object}.`);
  return result.stdout.trim();
}

function updates(input) {
  const ranges = new Map();
  for (const line of input.trim().split("\n").filter(Boolean)) {
    const [localRef, localOid, remoteRef, remoteOid, ...extra] =
      line.split(/\s+/);
    if (
      !localRef ||
      !remoteRef ||
      !oid.test(localOid) ||
      !oid.test(remoteOid) ||
      localOid.length !== remoteOid.length ||
      extra.length
    )
      throw new Error(`Invalid Git pre-push update: ${line}`);
    if (zero.test(localOid)) continue; // Ref deletion sends no source.
    const tip = commit(localOid);
    if (!tip) throw new Error(`${remoteRef} does not point to a commit.`);
    const base =
      (zero.test(remoteOid) ? undefined : commit(remoteOid)) ?? "empty";
    if (tip !== base) ranges.set(`${base}:${tip}`, { base, tip, remoteRef });
  }
  return ranges.values();
}

function loopbackPort() {
  return new Promise((resolve, reject) => {
    const server = createServer().once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

async function verify({ tip, base, remoteRef }, root) {
  const evidence = mkdtempSync(join(root, "run-"));
  console.log(
    `Verifying ${tip} for ${remoteRef} (base ${base}). Evidence: ${evidence}`,
  );
  const env = { ...process.env, VOID_DRIFT_PUSH_EVIDENCE: evidence };
  for (const key of git("rev-parse", "--local-env-vars").split("\n"))
    delete env[key];
  delete env.GIT_PREFIX;
  const javaHome = join(
    git("rev-parse", "--show-toplevel"),
    "tools.local/java21/jdk/Contents/Home",
  );
  if (existsSync(join(javaHome, "bin/java"))) env.JAVA_HOME = javaHome;
  if (env.JAVA_HOME)
    env.PATH = `${join(env.JAVA_HOME, "bin")}${delimiter}${env.PATH}`;
  const browserPort = await loopbackPort();
  let competitionPort = await loopbackPort();
  while (competitionPort === browserPort)
    competitionPort = await loopbackPort();
  env.PLAYWRIGHT_PORT = String(browserPort);
  env.PLAYWRIGHT_FIREBASE_PORT = String(competitionPort);

  const sandbox = mkdtempSync(join(tmpdir(), "void-drift-push-"));
  const cwd = join(sandbox, "checkout");
  let added = false;
  try {
    git("worktree", "add", "--detach", cwd, tip);
    added = true;
    const log = join(evidence, "install.log");
    const fd = openSync(log, "w");
    console.log(`Preparing outgoing checkout. Install log: ${log}`);
    try {
      // Do not install hooks or run package lifecycle scripts in the worktree.
      run(
        "pnpm",
        [
          "install",
          "--frozen-lockfile",
          "--prefer-offline",
          "--ignore-scripts",
        ],
        {
          cwd,
          env,
          stdio: ["ignore", fd, fd],
          timeout: 180_000,
        },
      );
    } finally {
      closeSync(fd);
    }
    if (run("git", ["rev-parse", "HEAD"], { cwd, env }) !== tip)
      throw new Error("Outgoing checkout no longer matches the push tip.");
    run("pnpm", ["run", "verify:changed", "--base", base, "--fail-fast"], {
      cwd,
      env,
      stdio: ["ignore", "inherit", "inherit"],
    });
  } finally {
    if (added) git("worktree", "remove", "--force", cwd);
    rmdirSync(sandbox);
  }
}

try {
  const ranges = updates(readFileSync(0, "utf8"));
  for (const range of ranges) {
    const root = join(
      git("rev-parse", "--show-toplevel"),
      "artifacts/pre-push",
    );
    mkdirSync(root, { recursive: true });
    await verify(range, root);
  }
} catch (error) {
  console.error(`Pre-push blocked: ${error.message}`);
  process.exitCode = 1;
}
