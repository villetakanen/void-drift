import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { test } from "node:test";

const lefthook = resolve("node_modules/.bin/lefthook");
const verifier = resolve("scripts/verify.mjs");

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "pre-push-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, "checkout");
  const bin = join(root, "bin");
  const remote = join(root, "remote.git");
  mkdirSync(cwd);
  mkdirSync(bin);
  const env = {
    ...process.env,
    PATH: `${bin}${delimiter}${process.env.PATH}`,
    GIT_CONFIG_GLOBAL: "/dev/null",
    LEFTHOOK: "1",
    LEFTHOOK_BIN: lefthook,
    PLAYWRIGHT_PORT: "invalid-browser-port",
    PLAYWRIGHT_FIREBASE_PORT: "invalid-firebase-port",
  };
  const run = (command, ...args) =>
    spawnSync(command, args, { cwd, env, encoding: "utf8" });
  const success = (result) => {
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    return result.stdout.trim();
  };
  const git = (...args) => success(run("git", ...args));
  git("init", "-qb", "work");
  git("config", "user.name", "Push Test");
  git("config", "user.email", "test@example.invalid");
  git("init", "--bare", remote);
  git("remote", "add", "origin", remote);
  writeFileSync(join(cwd, ".gitignore"), "/artifacts/\n");
  writeFileSync(join(cwd, "lefthook.yml"), readFileSync("lefthook.yml"));
  mkdirSync(join(cwd, "scripts"));
  writeFileSync(
    join(cwd, "scripts/pre-push.mjs"),
    readFileSync("scripts/pre-push.mjs"),
  );
  writeFileSync(
    join(bin, "pnpm"),
    `#!${process.execPath}
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const [command, name, ...args] = process.argv.slice(2);
const evidence = process.env.VOID_DRIFT_PUSH_EVIDENCE;
if (command === 'install') {
  assert.deepEqual([name, ...args], ['--frozen-lockfile', '--prefer-offline', '--ignore-scripts']);
} else if (command === 'run' && name === 'verify:changed') {
  assert.equal(process.env.PLAYWRIGHT_PORT, 'invalid-browser-port');
  assert.equal(process.env.PLAYWRIGHT_FIREBASE_PORT, 'invalid-firebase-port');
  const result = spawnSync(process.execPath, [${JSON.stringify(verifier)}, '--changed', ...args], {stdio:'inherit'});
  process.exit(result.status ?? 1);
} else {
  assert.equal(command, 'run');
  const source = fs.readFileSync('source.ts', 'utf8');
  fs.appendFileSync(evidence + '/observed', name + ':' + source + '\\n');
  if (name === 'check:types' && source === 'broken') process.exit(1);
}
`,
    { mode: 0o755 },
  );
  writeFileSync(join(cwd, "source.ts"), "base");
  git("add", ".");
  git("commit", "-qm", "test: set up the push fixture");
  git("push", "origin", "HEAD:refs/heads/outgoing");
  const base = git("rev-parse", "HEAD");
  success(run(lefthook, "install", "pre-push"));
  const commit = (source) => {
    writeFileSync(join(cwd, "source.ts"), source);
    git("commit", "-qam", `test: save ${source}`);
    return git("rev-parse", "HEAD");
  };
  const push = (tip, destination = "outgoing") =>
    run("git", "push", "origin", `${tip}:refs/heads/${destination}`);
  const published = () =>
    git("--git-dir", remote, "rev-parse", "refs/heads/outgoing");
  const evidence = () => {
    const directory = join(cwd, "artifacts/pre-push");
    const [entry, ...rest] = readdirSync(directory);
    assert.equal(rest.length, 0);
    return join(directory, entry);
  };
  return { cwd, git, success, commit, push, published, evidence, base };
}

function report(evidence) {
  return JSON.parse(
    readFileSync(join(evidence, "verification/latest.json"), "utf8"),
  );
}

test("Lefthook checks the pushed OID, not HEAD, staged files or unstaged edits", (t) => {
  const { cwd, git, success, commit, push, published, evidence, base } =
    fixture(t);
  const tip = commit("outgoing");
  const head = commit("later");
  writeFileSync(join(cwd, "source.ts"), "staged");
  git("add", "source.ts");
  writeFileSync(join(cwd, "source.ts"), "unstaged");
  writeFileSync(join(cwd, "untracked.ts"), "also uncommitted");
  success(push(tip));
  assert.equal(published(), tip);
  assert.equal(git("rev-parse", "HEAD"), head);
  assert.equal(git("show", ":source.ts"), "staged");
  assert.equal(readFileSync(join(cwd, "source.ts"), "utf8"), "unstaged");
  assert.equal(
    git("worktree", "list", "--porcelain").match(/^worktree /gm).length,
    1,
  );
  const result = report(evidence());
  assert.equal(result.revision, tip);
  assert.equal(result.comparisonBase, base);
  assert.deepEqual(result.changedPaths, ["source.ts"]);
  assert.equal(result.workingTree, "");
  assert.equal(
    readFileSync(join(evidence(), "observed"), "utf8"),
    "check:repo:outgoing\nlint:outgoing\ncheck:types:outgoing\ntest:outgoing\n",
  );
});

test("a failing push leaves the remote and local commit intact and retains evidence", (t) => {
  const { git, commit, push, published, evidence, base } = fixture(t);
  const tip = commit("broken");
  const result = push(tip);
  assert.notEqual(result.status, 0);
  assert.equal(published(), base);
  assert.equal(git("rev-parse", "HEAD"), tip);
  assert.equal(
    git("worktree", "list", "--porcelain").match(/^worktree /gm).length,
    1,
  );
  const failed = report(evidence());
  assert.equal(failed.selectedChecksPassed, false);
  assert.deepEqual(failed.notRunSteps, ["test"]);
});

test("a new destination verifies all tracked paths", (t) => {
  const { success, commit, push, evidence } = fixture(t);
  const tip = commit("outgoing");
  success(push(tip, "new-branch"));
  const result = report(evidence());
  assert.equal(result.comparisonBase, "empty");
  assert.deepEqual(result.changedPaths, [
    ".gitignore",
    "lefthook.yml",
    "scripts/pre-push.mjs",
    "source.ts",
  ]);
});
