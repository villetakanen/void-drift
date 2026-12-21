#!/usr/bin/env node

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REPO_ROOT = path.resolve(__dirname, "..");
const DEFAULT_PROTOCOL_VERSION = "2025-03-26";

const LIST_AGENTS_TOOL = {
  name: "list_agents",
  description:
    "List configured Void Drift specialist agents, aliases, exact Gemini 4 models, modes, and sandbox defaults.",
  inputSchema: {
    type: "object",
    properties: {},
    additionalProperties: false,
  },
};

const RUN_AGENT_TOOL = {
  name: "run_agent",
  description:
    "Run a Void Drift specialist agent headlessly with its configured exact Gemini 4 model, mode, and sandbox policy.",
  inputSchema: {
    type: "object",
    properties: {
      agent: {
        type: "string",
        description:
          "Agent role name or alias (e.g., architect, reviewer, spec-writer, developer, docs-editor).",
      },
      prompt: {
        type: "string",
        description: "Self-contained task prompt for the agent.",
      },
      resume_id: {
        type: "string",
        description: "Optional conversation_id to resume a prior turn.",
      },
      model: {
        type: "string",
        description: "Optional exact model slug override from `agy models`.",
      },
      effort: {
        type: "string",
        enum: ["none", "low", "medium", "high", "xhigh", "max"],
        description: "Optional reasoning effort override.",
      },
      mode: {
        type: "string",
        enum: ["accept-edits", "auto", "plan"],
        description: "Optional execution mode override.",
      },
      json_schema: {
        type: "string",
        description:
          "Optional JSON schema string to enforce structured output.",
      },
      timeout: {
        type: "string",
        description: "Optional print timeout duration (e.g., 8m, 90s).",
      },
      allow_network: {
        type: "boolean",
        description:
          "Disable --sandbox only when network access is explicitly required.",
      },
    },
    required: ["agent", "prompt"],
    additionalProperties: false,
  },
};

export function loadAgentConfig(repoRoot = REPO_ROOT) {
  const configPath = path.join(repoRoot, ".agents", "agent-models.json");
  const raw = fs.readFileSync(configPath, "utf8");
  return JSON.parse(raw);
}

export function extractFrontmatterField(markdown, field) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return undefined;
  const lineRegex = new RegExp(`^${field}:\\s*(.+)$`, "m");
  const lineMatch = match[1].match(lineRegex);
  if (!lineMatch) return undefined;
  return lineMatch[1].trim().replace(/^["']|["']$/g, "");
}

export function resolveAgentSpec(roleOrAlias, config, repoRoot = REPO_ROOT) {
  const aliases = config.aliases ?? {};
  const role = aliases[roleOrAlias] ?? roleOrAlias;
  const entry = config.agents?.[role];
  if (!entry) {
    const known = [
      ...Object.keys(config.agents ?? {}),
      ...Object.keys(aliases),
    ].sort();
    throw new Error(
      `Unknown agent "${roleOrAlias}". Known agents/aliases: ${known.join(", ")}`,
    );
  }

  const agentFile = path.join(repoRoot, ".agents", "agents", `${role}.md`);
  if (!fs.existsSync(agentFile)) {
    throw new Error(`Missing agent definition file: ${agentFile}`);
  }

  const markdown = fs.readFileSync(agentFile, "utf8");
  const defaults = config.defaults ?? {};
  return {
    role,
    aliasedFrom: role !== roleOrAlias ? roleOrAlias : null,
    model: entry.model,
    mode: entry.mode ?? "plan",
    sandbox: entry.sandbox ?? defaults.sandbox ?? true,
    timeout: entry.timeout ?? defaults.timeout ?? "8m",
    maxDepth: entry.maxDepth ?? defaults.maxDepth ?? 2,
    skipPermissions: entry.skipPermissions ?? false,
    defaultJsonSchema: entry.defaultJsonSchema ?? null,
    description: extractFrontmatterField(markdown, "description") ?? "",
    agentFile,
  };
}

function resolveJsonSchemaValue(rawSchema, repoRoot) {
  if (!rawSchema) return null;
  if (typeof rawSchema === "object") {
    return JSON.stringify(rawSchema);
  }
  const trimmed = String(rawSchema).trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return trimmed;
  }
  const candidate = path.isAbsolute(trimmed)
    ? trimmed
    : path.resolve(repoRoot, trimmed);
  if (fs.existsSync(candidate)) {
    return fs.readFileSync(candidate, "utf8").trim();
  }
  return trimmed;
}

export function buildAgyArgs(spec, options = {}) {
  const {
    prompt,
    resumeId,
    model,
    effort,
    mode,
    timeout,
    outputFormat = "text",
    jsonSchema,
    noSchema = false,
    structured = false,
    allowNetwork = false,
    noSandbox = false,
    repoRoot = REPO_ROOT,
    depth = Number(process.env.AGY_AGENT_DEPTH ?? "0"),
  } = options;

  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    throw new Error("A non-empty prompt is required.");
  }

  if (!Number.isFinite(depth) || depth >= spec.maxDepth) {
    throw new Error(
      `AGY_AGENT_DEPTH=${depth} reached maxDepth (${spec.maxDepth}); refusing nested spawn.`,
    );
  }

  const effectiveModel = model ?? spec.model;
  const effectiveMode = mode ?? spec.mode;
  // agy ignores plan mode when slash command expansion is disabled.
  const disableSlashCommands =
    options.disableSlashCommands ??
    (spec.role !== "ux-reviewer" || effectiveMode !== "plan");
  const effectiveTimeout = timeout ?? spec.timeout;
  const useSandbox = !(allowNetwork || noSandbox) && spec.sandbox !== false;

  const args = [
    "--agent",
    spec.role,
    "--model",
    effectiveModel,
    "--mode",
    effectiveMode,
    "--print-timeout",
    effectiveTimeout,
    "--output-format",
    outputFormat,
  ];

  if (useSandbox) {
    args.push("--sandbox");
  }
  if (effort) {
    args.push("--effort", effort);
  }
  if (resumeId) {
    args.push("-r", resumeId);
  }
  if (disableSlashCommands) {
    args.push("--disable-slash-commands");
  }
  if (spec.skipPermissions && useSandbox) {
    args.push("--dangerously-skip-permissions");
  }

  let schemaString = null;
  if (!noSchema) {
    if (jsonSchema) {
      schemaString = resolveJsonSchemaValue(jsonSchema, repoRoot);
    } else if (spec.defaultJsonSchema && structured) {
      schemaString = JSON.stringify(spec.defaultJsonSchema);
    }
  }
  if (schemaString) {
    args.push("--json-schema", schemaString);
  }

  // `-p` takes the prompt as its flag argument.
  args.push("-p", prompt);
  return {
    args,
    effectiveModel,
    effectiveMode,
    useSandbox,
    nextDepth: depth + 1,
  };
}

export function parseAgyJsonOutput(rawText) {
  const trimmed = (rawText ?? "").trim();
  if (!trimmed) {
    return {
      conversation_id: null,
      status: null,
      result: "",
      duration_seconds: null,
      num_turns: null,
      usage: null,
      raw: null,
    };
  }

  let parsed = null;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const lines = trimmed.split(/\r?\n/).reverse();
    for (const line of lines) {
      const candidate = line.trim();
      if (!candidate.startsWith("{")) continue;
      try {
        parsed = JSON.parse(candidate);
        break;
      } catch {
        // Keep scanning earlier lines.
      }
    }
    if (!parsed) {
      const firstBrace = trimmed.indexOf("{");
      const lastBrace = trimmed.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try {
          parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
        } catch {
          parsed = null;
        }
      }
    }
  }

  if (!parsed || typeof parsed !== "object") {
    return {
      conversation_id: null,
      status: null,
      result: trimmed,
      duration_seconds: null,
      num_turns: null,
      usage: null,
      raw: null,
    };
  }

  return {
    conversation_id: parsed.conversation_id ?? null,
    status: parsed.status ?? null,
    result: parsed.response ?? parsed.result ?? parsed.text ?? "",
    duration_seconds: parsed.duration_seconds ?? null,
    num_turns: parsed.num_turns ?? null,
    usage: parsed.usage ?? null,
    raw: parsed,
  };
}

export function spawnAgy(args, options = {}) {
  const {
    cwd = REPO_ROOT,
    env = process.env,
    nextDepth = 1,
    captureOutput = false,
  } = options;

  return new Promise((resolve, reject) => {
    const child = spawn("agy", args, {
      cwd,
      env: { ...env, AGY_AGENT_DEPTH: String(nextDepth) },
      stdio: captureOutput
        ? ["ignore", "pipe", "pipe"]
        : ["ignore", "inherit", "inherit"],
    });

    let stdout = "";
    let stderr = "";
    if (captureOutput) {
      child.stdout.on("data", (chunk) => {
        stdout += chunk;
      });
      child.stderr.on("data", (chunk) => {
        stderr += chunk;
      });
    }

    child.on("error", reject);
    child.on("close", (code, signal) => {
      resolve({
        exitCode: code ?? (signal ? 1 : 0),
        signal,
        stdout,
        stderr,
      });
    });
  });
}

function buildAgentList(config, repoRoot = REPO_ROOT) {
  const aliasesByTarget = new Map();
  for (const [alias, target] of Object.entries(config.aliases ?? {})) {
    const list = aliasesByTarget.get(target) ?? [];
    list.push(alias);
    aliasesByTarget.set(target, list);
  }

  return Object.keys(config.agents ?? {}).map((role) => {
    const spec = resolveAgentSpec(role, config, repoRoot);
    return {
      name: spec.role,
      aliases: aliasesByTarget.get(spec.role) ?? [],
      model: spec.model,
      mode: spec.mode,
      sandbox: spec.sandbox,
      timeout: spec.timeout,
      description: spec.description,
    };
  });
}

export async function handleMcpRequest(msg, deps = {}) {
  const repoRoot = deps.repoRoot ?? REPO_ROOT;
  const runCommand = deps.spawnAgy ?? spawnAgy;
  const getConfig = deps.loadAgentConfig ?? loadAgentConfig;

  if (!msg || typeof msg !== "object" || typeof msg.method !== "string") {
    return {
      jsonrpc: "2.0",
      id: msg?.id ?? null,
      error: { code: -32600, message: "Invalid Request" },
    };
  }

  const isNotification = !Object.hasOwn(msg, "id") || msg.id === undefined;

  if (msg.method === "notifications/initialized" || isNotification) {
    return null;
  }

  const ok = (result) => ({ jsonrpc: "2.0", id: msg.id, result });
  const fail = (code, message) => ({
    jsonrpc: "2.0",
    id: msg.id,
    error: { code, message },
  });

  switch (msg.method) {
    case "initialize": {
      const protocolVersion =
        msg.params?.protocolVersion ?? DEFAULT_PROTOCOL_VERSION;
      return ok({
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: "void-drift-agents", version: "1.0.0" },
      });
    }

    case "ping":
      return ok({});

    case "tools/list":
      return ok({ tools: [LIST_AGENTS_TOOL, RUN_AGENT_TOOL] });

    case "tools/call": {
      const toolName = msg.params?.name;
      const args = msg.params?.arguments ?? {};
      const config = getConfig(repoRoot);

      if (toolName === "list_agents") {
        const agents = buildAgentList(config, repoRoot);
        return ok({
          content: [
            {
              type: "text",
              text: JSON.stringify({ agents }, null, 2),
            },
          ],
        });
      }

      if (toolName === "run_agent") {
        try {
          const spec = resolveAgentSpec(args.agent, config, repoRoot);
          const built = buildAgyArgs(spec, {
            prompt: args.prompt,
            resumeId: args.resume_id,
            model: args.model,
            effort: args.effort,
            mode: args.mode,
            timeout: args.timeout,
            jsonSchema: args.json_schema,
            allowNetwork: Boolean(args.allow_network),
            outputFormat: "json",
            repoRoot,
          });

          const outcome = await runCommand(built.args, {
            cwd: repoRoot,
            nextDepth: built.nextDepth,
            captureOutput: true,
          });

          const parsed = parseAgyJsonOutput(outcome.stdout);
          const payload = {
            agent: spec.role,
            model: built.effectiveModel,
            conversation_id: parsed.conversation_id,
            status:
              parsed.status ?? (outcome.exitCode === 0 ? "SUCCESS" : "ERROR"),
            result: parsed.result,
            exit_code: outcome.exitCode,
          };
          if (outcome.exitCode !== 0 && outcome.stderr.trim()) {
            payload.stderr = outcome.stderr.trim();
          }

          return ok({
            content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
            isError: outcome.exitCode !== 0,
          });
        } catch (err) {
          return ok({
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  error: err instanceof Error ? err.message : String(err),
                }),
              },
            ],
            isError: true,
          });
        }
      }

      return fail(-32601, `Unknown tool: ${toolName}`);
    }

    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}

function runMcpServer() {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error" },
        })}\n`,
      );
      return;
    }

    try {
      const response = await handleMcpRequest(msg);
      if (response !== null) {
        process.stdout.write(`${JSON.stringify(response)}\n`);
      }
    } catch (err) {
      process.stderr.write(
        `[void-drift-agents] MCP error: ${err instanceof Error ? err.stack : String(err)}\n`,
      );
      if (Object.hasOwn(msg, "id") && msg.id !== undefined) {
        process.stdout.write(
          `${JSON.stringify({
            jsonrpc: "2.0",
            id: msg.id,
            error: { code: -32603, message: "Internal error" },
          })}\n`,
        );
      }
    }
  });
}

export function parseCliArgs(argv) {
  const parsed = {
    list: false,
    help: false,
    mcp: false,
    dryRun: false,
    outputFormat: "text",
    structured: false,
    noSchema: false,
    noSandbox: false,
    role: null,
    prompt: null,
    resumeId: null,
    model: null,
    effort: null,
    mode: null,
    timeout: null,
    jsonSchema: null,
    cwd: null,
  };

  const positionals = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const nextValue = () => {
      if (i + 1 >= argv.length) {
        throw new Error(`Flag ${arg} requires a value.`);
      }
      i += 1;
      return argv[i];
    };

    if (arg === "--list") parsed.list = true;
    else if (arg === "--help" || arg === "-h") parsed.help = true;
    else if (arg === "--mcp") parsed.mcp = true;
    else if (arg === "--dry-run") parsed.dryRun = true;
    else if (arg === "--json") parsed.outputFormat = "json";
    else if (arg === "--stream-json") parsed.outputFormat = "stream-json";
    else if (arg === "--structured") parsed.structured = true;
    else if (arg === "--no-schema") parsed.noSchema = true;
    else if (arg === "--no-sandbox") parsed.noSandbox = true;
    else if (arg === "-r" || arg === "--resume") parsed.resumeId = nextValue();
    else if (arg === "--model") parsed.model = nextValue();
    else if (arg === "--effort") parsed.effort = nextValue();
    else if (arg === "--mode") parsed.mode = nextValue();
    else if (arg === "--timeout") parsed.timeout = nextValue();
    else if (arg === "--json-schema") parsed.jsonSchema = nextValue();
    else if (arg === "--cwd") parsed.cwd = nextValue();
    else if (arg.startsWith("-")) {
      throw new Error(`Unknown flag: ${arg}`);
    } else {
      positionals.push(arg);
    }
  }

  if (positionals.length > 0) {
    parsed.role = positionals[0];
    if (positionals.length > 1) {
      parsed.prompt = positionals.slice(1).join(" ");
    }
  }

  return parsed;
}

function printUsage() {
  process.stdout.write(`Usage:
  node scripts/agy-agent.mjs --list
  node scripts/agy-agent.mjs --mcp
  node scripts/agy-agent.mjs <role> [flags] <prompt>

Flags:
  --list                List configured roles, aliases, and exact models
  --mcp                 Run as a stdio MCP server exposing list_agents and run_agent
  -r, --resume <id>     Resume an existing conversation ID
  --model <slug>        Override exact model slug from \`agy models\`
  --effort <level>      Override reasoning effort (none|low|medium|high|xhigh|max)
  --mode <mode>         Override execution mode (accept-edits|auto|plan)
  --timeout <dur>       Override --print-timeout (e.g. 8m, 90s)
  --json                Set --output-format json
  --stream-json         Set --output-format stream-json
  --json-schema <val>   JSON schema string or file path
  --structured          Apply agent's defaultJsonSchema when defined
  --no-schema           Disable agent's defaultJsonSchema when --structured is set
  --no-sandbox          Run without --sandbox (use only when network access is required)
  --cwd <dir>           Working directory for agy (defaults to repo root)
  --dry-run             Print the resolved command JSON without spawning agy
  -h, --help            Show this help
`);
}

function printAgentTable(config) {
  const rows = buildAgentList(config);
  const lines = [
    "ROLE               MODEL                    MODE          SANDBOX  TIMEOUT  ALIASES",
    "-----------------  -----------------------  ------------  -------  -------  -----------",
  ];
  for (const row of rows) {
    lines.push(
      [
        row.name.padEnd(17),
        row.model.padEnd(23),
        row.mode.padEnd(12),
        String(row.sandbox).padEnd(7),
        row.timeout.padEnd(7),
        row.aliases.join(", "),
      ].join("  "),
    );
  }
  process.stdout.write(`${lines.join("\n")}\n`);
}

async function readStdinIfAvailable() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8").trim();
}

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.mcp) {
    runMcpServer();
    return;
  }
  if (cli.help) {
    printUsage();
    return;
  }

  const config = loadAgentConfig(REPO_ROOT);
  if (cli.list) {
    printAgentTable(config);
    return;
  }

  if (!cli.role) {
    printUsage();
    process.exitCode = 2;
    return;
  }

  let prompt = cli.prompt;
  if (!prompt || prompt === "-") {
    prompt = await readStdinIfAvailable();
  }

  const spec = resolveAgentSpec(cli.role, config, REPO_ROOT);
  const built = buildAgyArgs(spec, {
    prompt,
    resumeId: cli.resumeId,
    model: cli.model,
    effort: cli.effort,
    mode: cli.mode,
    timeout: cli.timeout,
    outputFormat: cli.outputFormat,
    jsonSchema: cli.jsonSchema,
    structured: cli.structured,
    noSchema: cli.noSchema,
    noSandbox: cli.noSandbox,
    repoRoot: REPO_ROOT,
  });

  const cwd = cli.cwd ? path.resolve(cli.cwd) : REPO_ROOT;
  if (cli.dryRun) {
    process.stdout.write(
      `${JSON.stringify(
        {
          command: "agy",
          args: built.args,
          cwd,
          role: spec.role,
          model: built.effectiveModel,
          mode: built.effectiveMode,
          sandbox: built.useSandbox,
        },
        null,
        2,
      )}\n`,
    );
    return;
  }

  const outcome = await spawnAgy(built.args, {
    cwd,
    nextDepth: built.nextDepth,
    captureOutput: false,
  });
  process.exitCode = outcome.exitCode;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((err) => {
    process.stderr.write(
      `${err instanceof Error ? err.message : String(err)}\n`,
    );
    process.exitCode = 1;
  });
}
