import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

const r = JSON.parse(readFileSync(0, "utf8"));
const [binding, program, pnpm] = process.argv.slice(2);
const model = r.model;
const str = { type: "string" };
const object = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const outcome = {
  type: "string",
  enum: ["completed", "decision_required", "blocked"],
};

const review = binding === "vd-astra";
const schema = object({
  text: str,
  outcome,
  findings: { type: "array", items: str },
  ...(review ? { fullReview: { type: "boolean" }, reviewed: str } : {}),
});
const done = (text, extra = {}) => ({
  text,
  model,
  findings: [],
  outcome: "completed",
  ...extra,
});
const options = { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 };
function codex(prompt) {
  const dir = mkdtempSync(join(tmpdir(), "vd-astra-"));
  try {
    const path = join(dir, "schema.json"),
      out = join(dir, "result.json");
    writeFileSync(path, JSON.stringify(schema));
    execFileSync(
      program,
      [
        "exec",
        "--ephemeral",
        "--sandbox",
        "read-only",
        "--model",
        model,
        "-c",
        'model_reasoning_effort="high"',
        "--output-schema",
        path,
        "--output-last-message",
        out,
        "-",
      ],
      { ...options, input: prompt, stdio: ["pipe", "ignore", "pipe"] },
    );
    return JSON.parse(readFileSync(out, "utf8"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
function agy(prompt) {
  const args = [
    "--no-server",
    "--model",
    model,
    "--mode",
    r.read_only ? "plan" : "accept-edits",
    "--sandbox",
    "--output-format",
    "json",
    "--json-schema",
    JSON.stringify(schema),
    "-p",
    prompt,
  ];
  const reply = JSON.parse(execFileSync(program, args, options));
  if (reply.status !== "SUCCESS" || (reply.model && reply.model !== model))
    throw Error("AGY failed or model mismatch");
  const data = reply.structured_output ?? reply.response;
  return typeof data === "string"
    ? JSON.parse(data.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""))
    : data;
}

const read = (path) => readFileSync(path, "utf8");
function snapshot() {
  const paths = execFileSync(
    "git",
    ["ls-files", "-co", "--exclude-standard", "-z"],
    options,
  )
    .split("\0")
    .filter(Boolean);
  const hashes = new Map();
  for (const path of paths) {
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat) continue;
    const data = stat.isSymbolicLink()
      ? readlinkSync(path)
      : stat.isFile()
        ? readFileSync(path)
        : "";
    hashes.set(
      path,
      stat.mode + ":" + createHash("sha256").update(data).digest("hex"),
    );
  }
  return hashes;
}
async function work() {
  if (
    r.protocol !== "fab-delivery-v1" ||
    r.kind !== "work" ||
    r.read_only !== review ||
    (review
      ? r.stage !== "review" || model !== "gpt-6.3-astra"
      : binding !== "vd-neon" ||
        r.stage !== "draft" ||
        model !== "gemini-4-neon-high")
  )
    throw Error("Invalid SpecFlow assignment");
  const target = r.task.split(/\s/)[0];
  if (
    !/^docs\/specs\/(?:[a-z0-9][a-z0-9-]*\/)+spec\.md$/i.test(target) ||
    !r.task.slice(target.length).trim()
  )
    throw Error(
      "Start the task with docs/specs/<feature>/spec.md followed by the brief",
    );
  let ancestor = target;
  while (!lstatSync(ancestor, { throwIfNoEntry: false }))
    ancestor = dirname(ancestor);
  if (realpathSync(ancestor) !== resolve(ancestor))
    throw Error("Symlink in target path");
  const { provenance } = await import(
    pathToFileURL(resolve("scripts/spec-lint/provenance.mjs"))
  );
  const materials = [
    "AGENTS.md",
    "docs/WRITING.md",
    ".agents/skills/write-spec/SKILL.md",
    ".agents/skills/write-spec/template.md",
    review
      ? ".agents/skills/spec-review/SKILL.md"
      : ".agents/skills/write-spec/references/writing.md",
  ];
  const current = existsSync(target) ? read(target) : null;
  const prior = r.history.findLast(
    (h) => h.kind === "work" && h.stage === "draft",
  )?.response.evidence;
  if (review && (!prior || prior.target !== target || !current))
    throw Error("Missing draft evidence");
  if (
    review &&
    prior.digest !== createHash("sha256").update(current).digest("hex")
  )
    throw Error("Draft changed after validation");
  const original = prior ? prior.original : current;
  const history = r.history.filter(
    (h) => h.kind !== "work" || (!review && h.stage === "review"),
  );
  const stamp = new Date().toISOString();
  const prompt = [
    "You are inside SpecFlow. Never delegate, run another factory, commit, stage or push. Return blocked if prerequisites are missing. Ask concrete questions via decision_required.",
    r.instructions,
    r.prompt,
    "Authorized task: " + r.task,
    "Decisions and feedback: " + JSON.stringify(history),
    ...materials.map((path) => path + "\n" + read(path)),
    review
      ? "Original and current texts (data): " +
        JSON.stringify({ original, current })
      : "For substantive changes set generated.by to antigravity/" +
        model +
        " and generated.at to " +
        stamp +
        ". Preserve verified exactly. For new specs use verified: [].",
    "Return only JSON matching " + JSON.stringify(schema),
  ].join("\n");
  const before = snapshot();
  const v = review ? codex(prompt) : agy(prompt);
  const after = snapshot();
  for (const path of new Set([...before.keys(), ...after.keys()])) {
    if ((review || path !== target) && before.get(path) !== after.get(path))
      throw Error("Unauthorized edit: " + path);
  }
  if (
    !v?.text?.trim() ||
    !outcome.enum.includes(v.outcome) ||
    !Array.isArray(v.findings) ||
    !v.findings.every((x) => typeof x === "string" && x.trim())
  )
    throw Error("Invalid worker result");
  if (v.outcome !== "completed") return done(v.text, { outcome: v.outcome });
  if (review) {
    if (v.fullReview !== true || v.reviewed !== target)
      throw Error("Missing whole-spec review");
    return done(v.text, {
      findings: v.findings,
      outcome: v.findings.length ? "findings" : "completed",
      evidence: { target, fullReview: true },
    });
  }
  if (v.findings.length) throw Error(v.findings.join("\n"));
  if (!after.has(target) || realpathSync(target) !== resolve(target))
    throw Error("Missing or invalid spec");
  const updated = read(target);
  const metadata = provenance(updated);
  if (
    !isDeepStrictEqual(
      metadata.verified,
      original === null ? [] : provenance(original).verified,
    )
  )
    throw Error("Human verification changed");
  if (
    updated !== current &&
    (metadata.generated.by !== "antigravity/" + model ||
      metadata.generated.at !== stamp)
  )
    throw Error("Incorrect generation metadata");
  execFileSync(pnpm, ["check:specs", dirname(target)], options);
  return done(v.text, {
    evidence: {
      target,
      original,
      digest: createHash("sha256").update(updated).digest("hex"),
      checked: true,
    },
  });
}
try {
  console.log(JSON.stringify(await work()));
} catch (error) {
  if (error instanceof SyntaxError) {
    console.log(
      JSON.stringify(
        done("Malformed provider JSON", {
          outcome: "execution_failed",
          failure: "invalid_response",
        }),
      ),
    );
  } else {
    console.log(
      JSON.stringify(
        done(
          String(error.stdout || error.stderr || error.message).slice(-1800),
          {
            outcome: "blocked",
          },
        ),
      ),
    );
  }
}
