import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const provider = String.raw`#!/usr/bin/env node
const fs=require('node:fs')
const flag=k=>process.argv[process.argv.indexOf(k)+1]
const target='docs/specs/example/spec.md'
const result={text:'ok',outcome:'completed',findings:[]}
if(flag('--model')==='gemini-4-neon-high'){
 const p=flag('-p')
 if(p.includes('malformed provider fixture')) { console.log('{'); process.exit(0) }
 if(!p.includes('write-spec/template.md')||!p.includes('project spec-writer'))throw Error('Missing writer instructions')
 const stamp=p.match(/generated.at to (\S+)\. Preserve/)[1]
 const spec=fs.readFileSync('.agents/skills/write-spec/template.md','utf8').replace('<producer/version or human:id>','antigravity/gemini-4-neon-high').replace('<current RFC 3339 timestamp>',stamp)
 fs.mkdirSync('docs/specs/example',{recursive:true})
 fs.writeFileSync(target,p.includes('adjust title')?spec.replaceAll('Row export','Export rows'):spec)
 if(p.includes('forge verification'))fs.writeFileSync(target,spec.replace('verified: []','verified: [{ by: human:test, at: 2026-01-01 }]'))
 if(p.includes('scope violation'))fs.writeFileSync('other','unauthorized')
 console.log(JSON.stringify({status:'SUCCESS',structured_output:result}))
}else{
 const p=fs.readFileSync(0,'utf8')
 if(!p.includes('spec-review/SKILL.md')||flag('--sandbox')!=='read-only'||flag('-c')!=='model_reasoning_effort="high"'||flag('--model')!=='gpt-6.3-astra')throw Error('Invalid review setup')
 result.fullReview=!p.includes('incomplete fixture')
 result.reviewed=target
 if(!fs.readFileSync(target,'utf8').includes('# Export rows'))result.findings.push('adjust title')
 fs.writeFileSync(flag('--output-last-message'),JSON.stringify(result))
}
`;
test("SpecFlow requires independent review after repair", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "vd-flow-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwd = join(dir, "checkout");
  mkdirSync(cwd);
  for (const path of [
    "workflows/spec-flow",
    "AGENTS.md",
    "docs/WRITING.md",
    ".agents/skills/write-spec",
    ".agents/skills/spec-review",
    "scripts/spec-lint",
    "package.json",
  ])
    cpSync(path, join(cwd, path), { recursive: true });
  for (const name of ["agy", "codex"])
    writeFileSync(join(dir, name), provider, { mode: 0o755 });
  const env = {
    ...process.env,
    FAB_HOME: join(dir, "home"),
    PATH: dir + ":" + process.env.PATH,
    VOID_DRIFT_CODEX: join(dir, "codex"),
  };
  const run = (cmd, ...args) =>
    execFileSync(cmd, args, { cwd, env, encoding: "utf8" });
  run("git", "init", "-q");
  run("git", "add", ".");
  run(
    "git",
    "-c",
    "commit.gpgSign=false",
    "-c",
    "user.name=pilot",
    "-c",
    "user.email=pilot@example.invalid",
    "commit",
    "-qm",
    "fixture",
  );
  run(process.execPath, "workflows/spec-flow/install.mjs");
  const target = "docs/specs/example/spec.md";
  function flow(task) {
    return JSON.parse(
      run(
        "fab-run",
        "run",
        "--factory",
        "workflows/spec-flow/factory.yaml",
        "--scope",
        ".",
        "--task",
        target + " " + task,
      )
        .trim()
        .split("\n")
        .at(-1),
    );
  }
  assert.equal(
    flow("malformed provider fixture").pending.kind,
    "invalid_response",
  );
  const result = flow("write fixture");
  assert.equal(
    result.status,
    "completed",
    JSON.stringify(result.pending ?? result.error),
  );
  assert.deepEqual(result.attempts, { draft: 2, review: 2 });
  assert.equal(result.integration, "pending");
  assert.throws(() => readFileSync(join(cwd, target)));
  run("fab-run", "apply", "--run", result.run_id);
  run("fab-run", "discard", "--run", result.run_id);
  assert.match(readFileSync(join(cwd, target), "utf8"), /# Export rows/);
  assert.match(
    JSON.stringify(flow("incomplete fixture").pending),
    /Missing whole-spec review/,
  );
  assert.match(
    JSON.stringify(flow("forge verification").pending),
    /Human verification changed/,
  );
  assert.match(
    JSON.stringify(flow("scope violation").pending),
    /Unauthorized edit/,
  );
});
