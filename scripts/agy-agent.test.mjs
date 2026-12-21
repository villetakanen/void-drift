import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import readline from "node:readline";
import test from "node:test";
import {
  buildAgyArgs,
  loadAgentConfig,
  parseAgyJsonOutput,
  REPO_ROOT,
  resolveAgentSpec,
} from "./agy-agent.mjs";

const EXPECTED_MODELS = {
  architect: "gemini-4-carbon-high",
  "spec-reviewer": "gemini-4-neon-xhigh",
  reviewer: "gemini-4-neon-high",
  "ux-reviewer": "gemini-4-neon-high",
  "study-reviewer": "gemini-4-neon-high",
  "docs-editor-neon": "gemini-4-neon-high",
  "spec-writer": "gemini-4-neon-medium",
  developer: "gemini-4-hydrogen-high",
  "git-keeper": "gemini-4-hydrogen-low",
  "fix-assesor": "gemini-4-hydrogen-low",
};

test("all configured agents exist and map to exact Gemini 4 slugs", () => {
  const config = loadAgentConfig(REPO_ROOT);
  assert.deepEqual(
    Object.keys(config.agents).sort(),
    Object.keys(EXPECTED_MODELS).sort(),
  );

  for (const [role, expectedModel] of Object.entries(EXPECTED_MODELS)) {
    const spec = resolveAgentSpec(role, config, REPO_ROOT);
    assert.equal(spec.role, role);
    assert.equal(spec.model, expectedModel);
    assert.ok(spec.description.length > 0, `Missing description for ${role}`);
  }
});

test("alias docs-editor resolves to docs-editor-neon", () => {
  const config = loadAgentConfig(REPO_ROOT);
  const spec = resolveAgentSpec("docs-editor", config, REPO_ROOT);
  assert.equal(spec.role, "docs-editor-neon");
  assert.equal(spec.aliasedFrom, "docs-editor");
  assert.equal(spec.model, "gemini-4-neon-high");
});

test("resolveAgentSpec throws on unknown agent", () => {
  const config = loadAgentConfig(REPO_ROOT);
  assert.throws(
    () => resolveAgentSpec("nonexistent-role", config, REPO_ROOT),
    /Unknown agent/,
  );
});

test("buildAgyArgs builds expected flags for reviewer, spec-writer, fix-assesor, and overrides", () => {
  const config = loadAgentConfig(REPO_ROOT);

  const reviewer = resolveAgentSpec("reviewer", config, REPO_ROOT);
  const reviewerBuilt = buildAgyArgs(reviewer, {
    prompt: "Check diff",
    depth: 0,
  });
  assert.equal(reviewerBuilt.effectiveModel, "gemini-4-neon-high");
  assert.equal(reviewerBuilt.effectiveMode, "plan");
  assert.equal(reviewerBuilt.useSandbox, true);
  assert.ok(reviewerBuilt.args.includes("--sandbox"));
  assert.ok(reviewerBuilt.args.includes("--disable-slash-commands"));
  assert.deepEqual(reviewerBuilt.args.slice(-2), ["-p", "Check diff"]);

  const specWriter = resolveAgentSpec("spec-writer", config, REPO_ROOT);
  const writerBuilt = buildAgyArgs(specWriter, {
    prompt: "Revise spec",
    depth: 0,
  });
  assert.equal(writerBuilt.effectiveModel, "gemini-4-neon-medium");
  assert.equal(writerBuilt.effectiveMode, "accept-edits");

  const fixAssesor = resolveAgentSpec("fix-assesor", config, REPO_ROOT);
  const fixDefault = buildAgyArgs(fixAssesor, {
    prompt: "Classify patch",
    depth: 0,
  });
  assert.equal(fixDefault.args.includes("--json-schema"), false);

  const fixBuilt = buildAgyArgs(fixAssesor, {
    prompt: "Classify patch",
    structured: true,
    depth: 0,
  });
  const schemaIdx = fixBuilt.args.indexOf("--json-schema");
  assert.notEqual(schemaIdx, -1);
  assert.match(fixBuilt.args[schemaIdx + 1], /mechanical/);

  const fixNoSchema = buildAgyArgs(fixAssesor, {
    prompt: "Classify patch",
    structured: true,
    noSchema: true,
    depth: 0,
  });
  assert.equal(fixNoSchema.args.includes("--json-schema"), false);

  const overridden = buildAgyArgs(reviewer, {
    prompt: "Follow up",
    resumeId: "conv-123",
    model: "gemini-4-carbon-high",
    effort: "xhigh",
    noSandbox: true,
    depth: 1,
  });
  assert.equal(overridden.useSandbox, false);
  assert.equal(overridden.args.includes("--sandbox"), false);
  assert.ok(overridden.args.includes("-r"));
  assert.ok(overridden.args.includes("conv-123"));
  assert.ok(overridden.args.includes("gemini-4-carbon-high"));
  assert.ok(overridden.args.includes("--effort"));
  assert.ok(overridden.args.includes("xhigh"));
});

test("ux-reviewer starts a fresh sandboxed plan with permission checks", () => {
  const config = loadAgentConfig(REPO_ROOT);
  const spec = resolveAgentSpec("ux-reviewer", config, REPO_ROOT);
  const prompt = "Review the flight controls";
  const { args } = buildAgyArgs(spec, { prompt, depth: 0 });
  assert.deepEqual(args.slice(0, 6), [
    "--agent",
    "ux-reviewer",
    "--model",
    "gemini-4-neon-high",
    "--mode",
    "plan",
  ]);
  assert.ok(args.includes("--sandbox"));
  assert.equal(args.includes("--disable-slash-commands"), false);
  assert.equal(args.includes("--dangerously-skip-permissions"), false);
  assert.equal(args.includes("-r"), false);
  assert.equal(args.includes("--resume"), false);
  assert.deepEqual(args.slice(-2), ["-p", prompt]);

  const overridden = buildAgyArgs(spec, { prompt, mode: "auto", depth: 0 });
  assert.ok(overridden.args.includes("--disable-slash-commands"));
});

test("buildAgyArgs blocks recursion at maxDepth", () => {
  const config = loadAgentConfig(REPO_ROOT);
  const reviewer = resolveAgentSpec("reviewer", config, REPO_ROOT);
  assert.throws(
    () => buildAgyArgs(reviewer, { prompt: "Check", depth: 2 }),
    /AGY_AGENT_DEPTH=2/,
  );
});

test("parseAgyJsonOutput parses clean JSON, warning-prefixed output, and plain text fallback", () => {
  const realPayload = JSON.stringify({
    conversation_id: "18a79fa0-3b77-495e-aa04-402f1bcb72f7",
    status: "SUCCESS",
    response: "Package void-drift-monorepo is at 0.8.4.\n",
    duration_seconds: 11.74,
    num_turns: 1,
    usage: { total_tokens: 11429 },
  });

  const clean = parseAgyJsonOutput(realPayload);
  assert.equal(clean.conversation_id, "18a79fa0-3b77-495e-aa04-402f1bcb72f7");
  assert.equal(clean.status, "SUCCESS");
  assert.match(clean.result, /void-drift-monorepo/);

  const withWarning = parseAgyJsonOutput(
    `warning: --mode plan has no effect while slash command expansion is disabled.\n${realPayload}\n`,
  );
  assert.equal(
    withWarning.conversation_id,
    "18a79fa0-3b77-495e-aa04-402f1bcb72f7",
  );
  assert.equal(withWarning.status, "SUCCESS");

  const fallback = parseAgyJsonOutput("plain non-json text");
  assert.equal(fallback.conversation_id, null);
  assert.equal(fallback.result, "plain non-json text");
});

test("MCP stdio server handles initialize, ping, tools/list, and list_agents", async () => {
  const child = spawn(
    process.execPath,
    [path.join(REPO_ROOT, "scripts", "agy-agent.mjs"), "--mcp"],
    { cwd: REPO_ROOT, stdio: ["pipe", "pipe", "pipe"] },
  );

  const rl = readline.createInterface({ input: child.stdout });
  const pending = [];
  rl.on("line", (line) => {
    if (line.trim()) pending.push(JSON.parse(line));
  });

  const waitForCount = (count) =>
    new Promise((resolve, reject) => {
      const deadline = setTimeout(
        () => reject(new Error(`Timed out waiting for ${count} MCP responses`)),
        5000,
      );
      const check = () => {
        if (pending.length >= count) {
          clearTimeout(deadline);
          resolve();
        } else {
          setTimeout(check, 15);
        }
      };
      check();
    });

  try {
    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-03-26" },
      })}\n`,
    );
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`,
    );
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping" })}\n`,
    );
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/list" })}\n`,
    );
    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "list_agents", arguments: {} },
      })}\n`,
    );

    await waitForCount(4);

    assert.equal(pending[0].id, 1);
    assert.equal(pending[0].result.serverInfo.name, "void-drift-agents");

    assert.equal(pending[1].id, 2);
    assert.deepEqual(pending[1].result, {});

    assert.equal(pending[2].id, 3);
    const toolNames = pending[2].result.tools.map((t) => t.name);
    assert.deepEqual(toolNames, ["list_agents", "run_agent"]);

    assert.equal(pending[3].id, 4);
    const body = JSON.parse(pending[3].result.content[0].text);
    assert.deepEqual(
      body.agents.map((agent) => agent.name).sort(),
      Object.keys(EXPECTED_MODELS).sort(),
    );
  } finally {
    rl.close();
    child.stdin.end();
    child.kill();
  }
});
