import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { parseArgs } from "node:util";

import { verificationUrls } from "../packages/core/src/lib/schemas/verification-ports.mjs";
import { fingerprint } from "./verification-source.mjs";
import { runBackend } from "./verify-backend.mjs";
import { selectSteps, studyOnly } from "./verify-selection.mjs";

const { values } = parseArgs({
  options: {
    quick: { type: "boolean" },
    changed: { type: "boolean" },
    "fail-fast": { type: "boolean" },
    base: { type: "string" },
  },
});
const { base, "fail-fast": failFast } = values;
if (
  (values.changed && values.quick) ||
  ((base !== undefined || failFast) && !values.changed)
)
  throw new Error(
    "Use --base and --fail-fast only with --changed, not --quick.",
  );
if (base !== undefined && !/^(?:empty|[0-9a-f]{40}|[0-9a-f]{64})$/.test(base))
  throw new Error("--base requires a full commit OID or 'empty'.");
const mode = values.changed ? "changed" : values.quick ? "quick" : "full";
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

const revision = git("rev-parse", "HEAD");
const workingTree = git("status", "--short");
if (base && workingTree)
  throw new Error("Outgoing verification needs a clean checkout.");

function changes() {
  if (base === "empty")
    return list("ls-tree", "-r", "--name-only", "-z", revision).sort();
  if (base)
    return list(
      "diff",
      "--name-only",
      "--no-renames",
      "-z",
      base,
      revision,
      "--",
    ).sort();
  return [
    ...new Set([
      ...list("diff", "--name-only", "--no-renames", "-z", "HEAD"),
      ...list("ls-files", "-z", "--others", "--exclude-standard"),
    ]),
  ].sort();
}
const changedPaths = mode === "changed" ? changes() : undefined;
const selectedSteps =
  mode === "quick"
    ? ["check:repo", "lint", "check:types", "test"]
    : mode === "changed"
      ? selectSteps(changedPaths, allSteps)
      : allSteps;

const root =
  base && process.env.VOID_DRIFT_PUSH_EVIDENCE
    ? `${process.env.VOID_DRIFT_PUSH_EVIDENCE}/verification`
    : "artifacts/verification";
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
  revision,
  comparisonBase: base,
  branch: git("branch", "--show-current"),
  workingTree,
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
      ? "No changed paths; no checks selected."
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
  // A positional Vitest filter applies across projects; --dir does not.
  const args =
    name === "test" && mode === "changed" && studyOnly(changedPaths)
      ? [
          "run",
          name,
          `${resolve("packages/design-studies")}${sep}`,
          "--passWithNoTests",
        ]
      : ["run", name];
  const result = spawnSync("pnpm", args, {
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
    ...(args.length > 2
      ? {
          executedCommand: `pnpm ${args.map((arg) => JSON.stringify(arg)).join(" ")}`,
        }
      : {}),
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
report.sourceUnchanged =
  fingerprint(git) === report.sourceFingerprint &&
  (!base ||
    (git("rev-parse", "HEAD") === revision && !git("status", "--short")));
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
