import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { test } from "node:test";

const keeper = resolve("scripts/git-keeper.mjs");
const verifier = resolve("scripts/verify.mjs");

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "keeper-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, "checkout");
  const bin = join(root, "bin");
  mkdirSync(cwd);
  mkdirSync(bin);
  const exec = (command, args, overrides = {}) =>
    spawnSync(command, args, {
      cwd,
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${bin}${delimiter}${process.env.PATH}`,
        ...overrides,
      },
    });
  const output = (result) => {
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    return result.stdout.trim();
  };
  const git = (...args) => output(exec("git", args));
  const invoke = (...args) => exec(process.execPath, [keeper, ...args]);
  git("init", "-qb", "work");
  git("config", "user.name", "Keeper Test");
  git("config", "user.email", "test@example.invalid");
  git("config", "commit.gpgSign", "false");
  git("config", "core.hooksPath", ".git/hooks");
  writeFileSync(join(cwd, ".gitignore"), "artifacts/\n");
  writeFileSync(join(cwd, "old.md"), "old\n");
  git("add", ".");
  git("commit", "-qm", "test: fixture");
  for (const hook of ["pre-commit", "commit-msg"]) {
    writeFileSync(
      join(cwd, ".git/hooks", hook),
      `#!/bin/sh
printf '%s\\n' ${hook} >> artifacts/hooks
if test '${hook}' = commit-msg && test -f artifacts/reject; then exit 1; fi
`,
      { mode: 0o755 },
    );
  }
  writeFileSync(
    join(bin, "pnpm"),
    `#!${process.execPath}
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const [command, name, ...args] = process.argv.slice(2);
fs.mkdirSync('artifacts', {recursive:true});
fs.appendFileSync('artifacts/commands', name + '\\n');
if (command === 'exec' && name === 'commitlint' && args[0] === '--edit') {
  const message = fs.readFileSync(args[1], 'utf8');
  process.exit(message.includes('\\\\n') || message.split('\\n').some(line => line.length > 100) ? 1 : 0);
}
if (command === 'run' && name === 'verify:changed') {
  const result = spawnSync(process.execPath, [${JSON.stringify(verifier)}, '--changed', ...args], {stdio:'inherit'});
  process.exit(result.status ?? 1);
}
if (name === 'check:types' && fs.existsSync('artifacts/fail-types')) process.exit(1);
if (name === 'lint' && fs.existsSync('artifacts/mutate')) fs.writeFileSync('old.md', 'changed during verification');
process.exit(0);
`,
    { mode: 0o755 },
  );
  const message = join(root, "message");
  writeFileSync(
    message,
    "docs: replace the old note\n\nExplain why it moved.\n",
  );
  const save = () =>
    output(invoke("checkpoint")).match(/Checkpoint saved: (\S+)/)[1];
  const log = (name) => readFileSync(join(cwd, "artifacts", name), "utf8");
  return { cwd, root, exec, git, invoke, save, message, log, output };
}

test("checkpoint saves the whole checkout without touching the index; bad message runs no gates", (t) => {
  const { cwd, git, save, invoke, message, log } = fixture(t);
  git("rm", "old.md");
  writeFileSync(join(cwd, "new.md"), "untracked\n");
  const index = git("write-tree");
  const ref = save();
  assert.equal(git("write-tree"), index);
  assert.equal(git("show", `${ref}:new.md`), "untracked");
  assert.equal(git("ls-tree", "--name-only", ref), ".gitignore\nnew.md");
  writeFileSync(message, "docs: replace the old note\\n\\nExplain why");
  assert.match(invoke("commit", ref, message).stderr, /Use real line breaks/);
  writeFileSync(message, `docs: replace the old note\n\n${"a".repeat(101)}\n`);
  assert.equal(invoke("commit", ref, message).status, 1);
  assert.equal(log("commands"), "commitlint\n");
  assert.equal(git("write-tree"), index);
});

test("a hook rejection can retry the identical snapshot without rerunning verification", (t) => {
  const { cwd, git, save, invoke, message, log, output } = fixture(t);
  writeFileSync(join(cwd, "old.md"), "updated\n");
  const ref = save();
  mkdirSync(join(cwd, "artifacts"));
  writeFileSync(join(cwd, "artifacts/reject"), "reject");
  const failed = invoke("commit", ref, message);
  assert.equal(failed.status, 1);
  assert.match(failed.stdout, /Partial verification PASSED/);
  rmSync(join(cwd, "artifacts/reject"));
  writeFileSync(
    message,
    "docs: update the old note\n\nPreserve this line break.\n",
  );
  assert.match(output(invoke("commit", ref, message)), /Reused verification:/);
  assert.equal(log("commands").match(/verify:changed/g).length, 1);
  assert.equal(
    log("hooks"),
    "pre-commit\ncommit-msg\npre-commit\ncommit-msg\n",
  );
  assert.equal(
    git("rev-parse", "HEAD^{tree}"),
    git("rev-parse", `${ref}^{tree}`),
  );
  assert.equal(
    git("log", "-1", "--format=%B"),
    "docs: update the old note\n\nPreserve this line break.",
  );
});

test("a source failure skips expensive stages and never stages or commits", (t) => {
  const { cwd, git, save, invoke, message, log } = fixture(t);
  mkdirSync(join(cwd, "tests/browser"), { recursive: true });
  writeFileSync(join(cwd, "tests/browser/check.spec.ts"), "new test\n");
  const ref = save();
  const head = git("rev-parse", "HEAD");
  const index = git("write-tree");
  mkdirSync(join(cwd, "artifacts"));
  writeFileSync(join(cwd, "artifacts/fail-types"), "fail");
  assert.equal(invoke("commit", ref, message).status, 1);
  assert.equal(
    log("commands"),
    "commitlint\nverify:changed\ncheck:repo\nlint\ncheck:types\n",
  );
  const report = JSON.parse(
    readFileSync(join(cwd, "artifacts/verification/latest.json"), "utf8"),
  );
  assert.deepEqual(report.notRunSteps, ["test", "build", "test:browser"]);
  assert.equal(git("rev-parse", "HEAD"), head);
  assert.equal(git("write-tree"), index);
});

test("source drift during a gate or before retry leaves the checkpoint intact", (t) => {
  const { cwd, git, save, invoke, message, log } = fixture(t);
  writeFileSync(join(cwd, "old.md"), "updated\n");
  const ref = save();
  mkdirSync(join(cwd, "artifacts"));
  writeFileSync(join(cwd, "artifacts/mutate"), "mutate");
  assert.equal(invoke("commit", ref, message).status, 1);
  assert.equal(git("show", "HEAD:old.md"), "old");
  assert.equal(git("show", `${ref}:old.md`), "updated");
  assert.match(
    invoke("commit", ref, message).stderr,
    /differs from the checkpoint/,
  );
  assert.equal(log("commands").match(/verify:changed/g).length, 1);
});

test("a matching tree on a different branch cannot use the checkpoint", (t) => {
  const { cwd, git, save, invoke, message } = fixture(t);
  writeFileSync(join(cwd, "old.md"), "updated\n");
  const ref = save();
  git("switch", "-c", "other");
  assert.match(invoke("commit", ref, message).stderr, /Branch or base moved/);
  assert.equal(git("show", "HEAD:old.md"), "old");
});

test("push is a separate operation and sends only the exact tip to its upstream branch", (t) => {
  const { cwd, root, git, save, invoke, message } = fixture(t);
  const remote = join(root, "remote.git");
  git("init", "--bare", remote);
  git("remote", "add", "origin", remote);
  const base = git("rev-parse", "HEAD");
  git("push", "-u", "origin", "HEAD:refs/heads/keeper-target");
  writeFileSync(join(cwd, "old.md"), "updated\n");
  const ref = save();
  assert.equal(invoke("commit", ref, message).status, 0);
  const oid = git("rev-parse", "HEAD");
  assert.match(git("ls-remote", "origin"), new RegExp(base));
  assert.equal(invoke("push", "refs/heads/work", base).status, 1);
  assert.equal(invoke("push", "refs/heads/work", oid).status, 0);
  assert.equal(git("ls-remote", "origin"), `${oid}\trefs/heads/keeper-target`);
});
