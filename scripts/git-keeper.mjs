import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fingerprint } from "./verification-source.mjs";

const env = process.env;
const checkpointPrefix = "refs/checkpoints/";
const checkpointPattern = /^refs\/checkpoints\/keeper-[0-9a-f-]{36}$/;
const [operation, target, argument, ...extra] = process.argv.slice(2);

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      result.stderr?.trim() ||
        `${command} ${args[0]} failed (${result.signal ?? result.status})`,
    );
  }
  return result.stdout?.trimEnd();
}

const git = (...args) => run("git", args);
const branch = () => git("symbolic-ref", "--quiet", "HEAD");
const head = () => git("rev-parse", "--verify", "HEAD");

function requireBase(ref, base) {
  if (branch() !== ref || head() !== base)
    throw new Error("Branch or base moved; checkpoint retained.");
}

function captureTree(base, directory) {
  const index = join(directory, "index");
  const isolated = (...args) =>
    run("git", args, { env: { ...env, GIT_INDEX_FILE: index } });
  isolated("read-tree", base);
  isolated("add", "--all", "--", ".");
  return isolated("write-tree");
}

function checkpoint(directory) {
  const ref = branch();
  const base = head();
  const tree = captureTree(base, directory);
  const oid = run(
    "git",
    ["commit-tree", tree, "-p", base, "-m", ref, "--no-gpg-sign"],
    {
      env: {
        ...env,
        GIT_AUTHOR_NAME: "Void Drift checkpoint",
        GIT_AUTHOR_EMAIL: "checkpoint@void-drift.invalid",
        GIT_COMMITTER_NAME: "Void Drift checkpoint",
        GIT_COMMITTER_EMAIL: "checkpoint@void-drift.invalid",
      },
    },
  );
  const saved = `${checkpointPrefix}keeper-${randomUUID()}`;
  git("update-ref", saved, oid, "0".repeat(oid.length));
  if (git("rev-parse", "--verify", saved) !== oid)
    throw new Error(`Could not confirm checkpoint ${saved}.`);
  console.log(
    `Checkpoint saved: ${saved} ${oid}\nBranch: ${ref}\nBase: ${base}\nTree: ${tree}`,
  );
  requireBase(ref, base);
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

async function verify(ref, base, tree, checkpointRef) {
  const paths = git(
    "diff",
    "--name-only",
    "--no-renames",
    "-z",
    base,
    tree,
    "--",
  )
    .split("\0")
    .filter(Boolean)
    .sort();
  const source = fingerprint(git);
  const cacheDirectory = "artifacts/git-keeper";
  const cache = join(
    cacheDirectory,
    `${checkpointRef.slice(checkpointPrefix.length)}.json`,
  );
  const valid = (report) =>
    report.mode === "changed" &&
    report.branch === ref.slice("refs/heads/".length) &&
    report.revision === base &&
    report.sourceUnchanged === true &&
    report.sourceFingerprint === source &&
    report.selectedChecksPassed === true &&
    JSON.stringify(report.changedPaths) === JSON.stringify(paths);

  if (existsSync(cache)) {
    const saved = readJson(cache);
    if (
      saved.tree === tree &&
      existsSync(saved.path) &&
      valid(readJson(saved.path))
    ) {
      console.log(`Reused verification: ${saved.path}`);
      return source;
    }
  }

  const child = spawn("pnpm", ["run", "verify:changed", "--fail-fast"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  let output = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    output += chunk;
    process.stdout.write(chunk);
  });
  const [status] = await once(child, "close");
  if (status !== 0)
    throw new Error("Verification failed; no commit attempted.");
  const path = output.match(
    /^Partial verification PASSED[^\n]* Evidence: (artifacts\/verification\/[\w.-]+\/report\.json)$/m,
  )?.[1];
  if (!path || !valid(readJson(path)))
    throw new Error("Verification report does not match the checkpoint.");
  mkdirSync(cacheDirectory, { recursive: true });
  writeFileSync(cache, `${JSON.stringify({ path, tree })}\n`);
  return source;
}

async function commit(directory, checkpointRef, messageFile) {
  if (!checkpointPattern.test(checkpointRef))
    throw new Error("Use a checkpoint ref returned by git:keeper checkpoint.");
  const [oid, ref, base, tree, ...other] = git(
    "show",
    "-s",
    "--format=%H%n%s%n%P%n%T",
    checkpointRef,
    "--",
  ).split("\n");
  if (
    !ref.startsWith("refs/heads/") ||
    !/^[0-9a-f]+$/.test(base) ||
    other.length
  )
    throw new Error("Invalid checkpoint metadata.");
  console.log(`Checkpoint: ${checkpointRef} ${oid}\nTree: ${tree}`);
  requireBase(ref, base);
  for (const state of [
    "MERGE_HEAD",
    "CHERRY_PICK_HEAD",
    "REVERT_HEAD",
    "rebase-merge",
    "rebase-apply",
    "sequencer",
  ])
    if (existsSync(git("rev-parse", "--git-path", state)))
      throw new Error(
        `Git operation in progress (${state}); no commit attempted.`,
      );
  if (env.LEFTHOOK === "0" || env.LEFTHOOK_EXCLUDE)
    throw new Error("Enable Lefthook and all its checks before committing.");
  for (const hook of ["pre-commit", "commit-msg"]) {
    try {
      accessSync(
        git("rev-parse", "--git-path", `hooks/${hook}`),
        constants.X_OK,
      );
    } catch {
      throw new Error(
        `Missing executable ${hook} hook; install Lefthook first.`,
      );
    }
  }
  if (tree === git("rev-parse", `${base}^{tree}`))
    throw new Error("Nothing to commit.");

  const message = join(directory, "message");
  const contents = readFileSync(messageFile);
  const text = contents.toString().trim();
  if (!text || contents.includes(0))
    throw new Error("Use a nonempty plain-text commit message.");
  if (!text.includes("\n") && text.includes("\\n\\n"))
    throw new Error("Use real line breaks between the subject and body.");
  writeFileSync(message, contents);
  run("pnpm", ["exec", "commitlint", "--edit", message], { stdio: "inherit" });
  console.log("Commit message preflight passed.");

  const indexBefore = git("write-tree");
  if (captureTree(base, directory) !== tree)
    throw new Error(
      "Working tree differs from the checkpoint; save a new one.",
    );
  const source = await verify(ref, base, tree, checkpointRef);
  requireBase(ref, base);
  if (captureTree(base, directory) !== tree || fingerprint(git) !== source)
    throw new Error(
      "Working tree changed during verification; no commit attempted.",
    );
  if (git("write-tree") !== indexBefore)
    throw new Error(
      "Shared index changed during verification; no commit attempted.",
    );
  requireBase(ref, base);
  git("read-tree", tree);
  if (git("write-tree") !== tree)
    throw new Error("Staged tree does not match the checkpoint.");
  requireBase(ref, base);
  console.log(`Verified tree: ${tree}; running commit hooks.`);
  run("git", ["commit", "--file", message, "--cleanup=verbatim"], {
    stdio: "inherit",
  });
  const committed = head();
  if (
    branch() !== ref ||
    git("show", "-s", "--format=%P%n%T", committed) !== `${base}\n${tree}`
  )
    throw new Error(
      `Commit outcome needs review: HEAD ${committed} does not match the verified snapshot.`,
    );
  console.log(`Committed: ${committed} (commit and hooks exited successfully)`);
}

function push(ref, oid) {
  if (
    !ref.startsWith("refs/heads/") ||
    !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(oid)
  )
    throw new Error("Pass a full local branch ref and exact commit OID.");
  requireBase(ref, oid);
  const row = git(
    "for-each-ref",
    "--format=%(refname)%09%(upstream:remotename)%09%(upstream:remoteref)",
    ref,
  )
    .split("\n")
    .find((line) => line.split("\t")[0] === ref);
  const [, remote, destination] = row?.split("\t") ?? [];
  if (!remote || !destination?.startsWith("refs/heads/"))
    throw new Error("No configured upstream branch; nothing pushed.");
  requireBase(ref, oid);
  run(
    "git",
    [
      "-c",
      `remote.${remote}.mirror=false`,
      "push",
      "--no-follow-tags",
      "--recurse-submodules=no",
      "--",
      remote,
      `${oid}:${destination}`,
    ],
    { stdio: "inherit" },
  );
  console.log(`Pushed: ${oid} to ${remote} ${destination}`);
  if (branch() !== ref || head() !== oid)
    throw new Error(
      "Local branch moved during push; only the reported OID was pushed.",
    );
}

async function main() {
  if (
    extra.length ||
    !(operation === "checkpoint"
      ? !target
      : ["commit", "push"].includes(operation) && target && argument)
  )
    throw new Error(
      "Usage: pnpm git:keeper checkpoint | commit <checkpoint-ref> <message-file> | push <refs/heads/branch> <commit-oid>",
    );
  for (const key of [
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_INDEX_FILE",
    "GIT_COMMON_DIR",
  ])
    if (env[key]) throw new Error(`Unset ${key} before using git:keeper.`);
  if (git("rev-parse", "--show-prefix"))
    throw new Error("Run from the checkout root.");
  const directory = mkdtempSync(join(tmpdir(), "void-drift-keeper-"));
  try {
    if (operation === "checkpoint") return checkpoint(directory);
    const lock = git("rev-parse", "--git-path", "void-drift-keeper.lock");
    try {
      mkdirSync(lock);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      throw new Error(
        `Keeper lock exists (${lock}). Remove it only after confirming no keeper is running.`,
      );
    }
    try {
      if (operation === "commit") await commit(directory, target, argument);
      else push(target, argument);
    } finally {
      rmdirSync(lock);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

try {
  await main();
} catch (error) {
  console.error(`Blocked: ${error.message}`);
  process.exitCode = 1;
}
