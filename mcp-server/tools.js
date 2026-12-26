import path from "node:path";
import {
  inspectRepository,
  collectProjectContext,
  compareDocumentation,
  inspectApiContracts,
} from "../engine/context/index.js";
import { runProjectChecks, verifyTaskCompletion } from "../engine/verification/index.js";
import { createExecutionPlan, generateAuditReport } from "../engine/reporting/index.js";
import { validateSchema } from "../engine/lib/schema-validator.js";

function requireDir(rawPath) {
  if (typeof rawPath !== "string" || rawPath.trim() === "") {
    throw new Error("repoRoot must be a non-empty directory path string.");
  }
  return path.resolve(rawPath);
}

export const MCP_TOOLS = [
  {
    name: "inspect_repository",
    description: "Inspect repository layout, detected stack, package manager, build/test/lint/typecheck commands, git snapshot, docs, tests, API specs, and CI configs (bounded read-only scan).",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoRoot"],
      properties: {
        repoRoot: { type: "string", minLength: 1 },
        maxFiles: { type: "integer", minimum: 10, maximum: 2000 },
        maxDepth: { type: "integer", minimum: 1, maximum: 10 },
      },
    },
    handler: (args) => inspectRepository(requireDir(args.repoRoot), { maxFiles: args.maxFiles, maxDepth: args.maxDepth }),
  },
  {
    name: "collect_project_context",
    description: "Collect repository inspection plus .omnitask/ persistent project memory status and instruction files (AGENTS.md, GEMINI.md, CLAUDE.md, README.md).",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoRoot"],
      properties: {
        repoRoot: { type: "string", minLength: 1 },
      },
    },
    handler: (args) => collectProjectContext(requireDir(args.repoRoot)),
  },
  {
    name: "create_execution_plan",
    description: "Create a structured OmniTask execution plan from canonical workflows, steps, risks, acceptance criteria, and validation strategy. Optionally write to .omnitask/plans/.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["title", "request"],
      properties: {
        repoRoot: { type: "string" },
        title: { type: "string", minLength: 1 },
        request: { type: "string", minLength: 1 },
        workflows: { type: "array", items: { type: "string" } },
        mode: { type: "string", enum: ["read-only", "mutating", "autonomous", "review"] },
        acceptanceCriteria: { type: "array", items: { type: "string" } },
        risks: { type: "array", items: { type: "string" } },
        validation: { type: "array", items: { type: "string" } },
        write: { type: "boolean" },
      },
    },
    handler: (args) =>
      createExecutionPlan({
        ...args,
        repoRoot: args.repoRoot ? requireDir(args.repoRoot) : undefined,
      }),
  },
  {
    name: "run_project_checks",
    description: "Run bounded project checks (test, build, lint, typecheck) or explicit commands while enforcing OmniTask safety approval gates and secret redaction.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoRoot"],
      properties: {
        repoRoot: { type: "string", minLength: 1 },
        kinds: { type: "array", items: { type: "string", enum: ["test", "build", "lint", "typecheck"] } },
        commands: { type: "array", items: { type: "string" } },
        timeoutMs: { type: "integer", minimum: 1000, maximum: 300000 },
      },
    },
    handler: (args) =>
      runProjectChecks(requireDir(args.repoRoot), {
        kinds: args.kinds,
        commands: args.commands,
        timeoutMs: args.timeoutMs,
      }),
  },
  {
    name: "compare_documentation",
    description: "Detect inconsistencies between source code environment variables, .env.example templates, package.json scripts, and README.md references (read-only).",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoRoot"],
      properties: {
        repoRoot: { type: "string", minLength: 1 },
      },
    },
    handler: (args) => compareDocumentation(requireDir(args.repoRoot)),
  },
  {
    name: "inspect_api_contracts",
    description: "Extract HTTP route declarations from source code and compare them against OpenAPI/Swagger JSON specs when present (read-only).",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoRoot"],
      properties: {
        repoRoot: { type: "string", minLength: 1 },
      },
    },
    handler: (args) => inspectApiContracts(requireDir(args.repoRoot)),
  },
  {
    name: "generate_audit_report",
    description: "Format severity-ordered, redacted audit findings into an OmniTask Markdown audit report. Optionally save under .omnitask/reports/.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["findings"],
      properties: {
        repoRoot: { type: "string" },
        target: { type: "string" },
        categories: { type: "array", items: { type: "string" } },
        findings: { type: "array", items: { type: "object" } },
        recommendations: { type: "array", items: { type: "string" } },
        write: { type: "boolean" },
      },
    },
    handler: (args) =>
      generateAuditReport({
        ...args,
        repoRoot: args.repoRoot ? requireDir(args.repoRoot) : undefined,
      }),
  },
  {
    name: "verify_task_completion",
    description: "Evaluate acceptance criteria, executed check results, blockers, and approval gates to compute the honest canonical OmniTask status.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        acceptanceCriteria: { type: "array", items: { type: "string" } },
        metCriteria: { type: "array", items: { type: "string" } },
        checks: { type: "array", items: { type: "object" } },
        pendingApproval: { type: "boolean" },
        blockedReason: { type: "string" },
        unresolvedIssues: { type: "array", items: { type: "string" } },
      },
    },
    handler: (args) => verifyTaskCompletion(args ?? {}),
  },
];

export function callMcpTool(name, rawArgs = {}) {
  const tool = MCP_TOOLS.find((t) => t.name === name);
  if (!tool) {
    throw Object.assign(new Error(`Unknown tool: ${name}`), { code: -32601 });
  }
  const validation = validateSchema(rawArgs, tool.inputSchema, "arguments");
  if (!validation.valid) {
    throw Object.assign(new Error(`Invalid arguments for ${name}: ${validation.errors.join("; ")}`), { code: -32602 });
  }
  return tool.handler(rawArgs);
}
