import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, writeFileSync } from "node:fs";

import { verificationUrls } from "../packages/core/src/lib/schemas/verification-ports.mjs";
import { fingerprint } from "./verification-source.mjs";
import { runBackend } from "./verify-backend.mjs";
import { selectSteps } from "./verify-selection.mjs";

const modes = { "--quick": "quick", "--changed": "changed" };
const args = process.argv.slice(2);
const failFast = args[0] === "--changed" && args[1] === "--fail-fast";
if (args.length > (failFast ? 2 : 1) || (args.length && !modes[args[0]])) {
  throw new Error(
    "Usage: node scripts/verify.mjs [--quick | --changed [--fail-fast]]",
  );
}
const mode = modes[args[0]] ?? "full";
const browserUrls = verificationUrls();
const allSteps = [
  "check:repo",
  "check:commits",
  "lint",
  "check:types",
  "test",
  "build",
  "test:browser",
  "test:rules",
  "test:competition",
];

function git(...args) {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.status !== 0)
    throw new Error(result.stderr || "Git evidence unavailable");
  return result.stdout.trimEnd();
}

function list(...args) {
  return git(...args)
    .split("\0")
    .filter(Boolean);
}

// Every path that differs from HEAD: staged, unstaged, deleted and untracked.
const changedPaths =
  mode === "changed"
    ? [
        ...new Set([
          ...list("diff", "--name-only", "--no-renames", "-z", "HEAD"),
          ...list("ls-files", "-z", "--others", "--exclude-standard"),
        ]),
      ].sort()
    : undefined;
const selectedSteps =
  mode === "quick"
    ? ["check:repo", "lint", "check:types", "test"]
    : mode === "changed"
      ? selectSteps(changedPaths, allSteps)
      : allSteps;

const root = "artifacts/verification";
mkdirSync(root, { recursive: true });
const directory = mkdtempSync(
  `${root}/${new Date().toISOString().replaceAll(":", "-")}-`,
);
const report = {
  mode,
  partial: mode !== "full",
  changedPaths,
  browserUrls,
  skippedSteps: allSteps.filter((name) => !selectedSteps.includes(name)),
  startedAt: new Date().toISOString(),
  revision: git("rev-parse", "HEAD"),
  branch: git("branch", "--show-current"),
  workingTree: git("status", "--short"),
  sourceFingerprint: fingerprint(git),
  node: process.version,
  platform: `${process.platform}/${process.arch}`,
  steps: [],
};

console.log(
  `Verification mode: ${mode}${mode === "full" ? "" : " (PARTIAL; not full verification)"}`,
);
if (mode === "changed")
  console.log(
    changedPaths.length === 0
      ? "Nothing differs from HEAD; no checks selected."
      : `${changedPaths.length} changed path(s) select: ${selectedSteps.join(", ")}`,
  );
for (const name of selectedSteps) {
  if (name === "test:competition") continue;
  if (name === "test:rules") {
    const backend = await runBackend(directory);
    report.backendLifecycle = backend.lifecycle;
    report.steps.push(...backend.steps);
    if (
      failFast &&
      (backend.lifecycle.status !== "passed" ||
        backend.steps.some((step) => step.status !== "passed"))
    )
      break;
    continue;
  }
  console.log(`Running ${name}…`);
  const started = Date.now();
  const result = spawnSync("pnpm", ["run", name], {
    encoding: "utf8",
    timeout: name === "test:browser" ? 600_000 : 180_000,
    maxBuffer: 20 * 1024 * 1024,
  });
  const log = `${directory}/${name.replaceAll(":", "-")}.log`;
  writeFileSync(
    log,
    `${result.stdout ?? ""}${result.stderr ?? ""}${result.error?.message ?? ""}`,
  );
  const step = {
    command: `pnpm run ${name}`,
    status:
      result.status === 0 && !result.error && !result.signal
        ? "passed"
        : "failed",
    exitCode: result.status,
    signal: result.signal,
    durationMs: Date.now() - started,
    log,
  };
  report.steps.push(step);
  console.log(`${step.status.toUpperCase()}: ${name} (${log})`);
  if (failFast && step.status !== "passed") break;
}

report.notRunSteps = selectedSteps.filter(
  (name) => !report.steps.some((step) => step.command === `pnpm run ${name}`),
);
report.finishedAt = new Date().toISOString();
report.sourceUnchanged = fingerprint(git) === report.sourceFingerprint;
report.selectedChecksPassed =
  report.sourceUnchanged &&
  report.notRunSteps.length === 0 &&
  (report.backendLifecycle?.status ?? "passed") === "passed" &&
  report.steps.every((step) => step.status === "passed");
report.passed = mode === "full" && report.selectedChecksPassed;
const serialized = `${JSON.stringify(report, null, 2)}\n`;
writeFileSync(`${directory}/report.json`, serialized);
// Atomic convenience copy; each completed run retains its own report and logs.
const latestTemporary = `${directory}/latest.tmp`;
writeFileSync(latestTemporary, serialized);
renameSync(latestTemporary, `${root}/latest.json`);
console.log(
  `${mode === "full" ? "Verification" : "Partial verification"} ${report.selectedChecksPassed ? "PASSED" : "FAILED"}${mode === "full" ? "" : " (not a full pass)"}. Evidence: ${directory}/report.json`,
);
process.exitCode = report.selectedChecksPassed ? 0 : 1;
