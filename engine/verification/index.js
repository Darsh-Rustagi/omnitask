import { spawnSync } from "node:child_process";
import { redactSecrets } from "../lib/fs-safe.js";
import { inspectRepository } from "../context/index.js";
import { loadConfig } from "../task-state/index.js";

const DANGEROUS_PATTERNS = [
  { pattern: /\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)\s+(\/|~|\.\.|\*)(?:\s|$)/i, category: "destructive-fs", reason: "Recursive forced deletion targeting a root, home, parent, or wildcard path." },
  { pattern: /\bgit\s+push\b.*(--force|-f|--force-with-lease)\b/i, category: "git-force-push", reason: "Force-pushing rewrites remote history and requires explicit user approval." },
  { pattern: /\bgit\s+push\b/i, category: "git-push", reason: "Pushing commits to a remote repository requires explicit user approval." },
  { pattern: /\bgit\s+reset\s+--hard\b/i, category: "git-reset-hard", reason: "Hard reset discards uncommitted user changes." },
  { pattern: /\bgit\s+clean\s+-[a-zA-Z]*f/i, category: "git-clean", reason: "git clean -f permanently deletes untracked files." },
  { pattern: /\b(npm|pnpm|yarn)\s+publish\b/i, category: "package-publish", reason: "Publishing packages externally requires explicit user approval." },
  { pattern: /\b(DROP\s+(DATABASE|TABLE|SCHEMA)|TRUNCATE\s+TABLE)\b/i, category: "destructive-db", reason: "Destructive database operation requires explicit user approval." },
  { pattern: /\b(kubectl\s+apply|terraform\s+apply|firebase\s+deploy|vercel\s+--prod|gcloud\s+run\s+deploy)\b/i, category: "production-deploy", reason: "Deployment or infrastructure mutation requires explicit user approval." },
  { pattern: /\bgh\s+release\s+create\b/i, category: "release-publish", reason: "Creating a public release requires explicit user approval." },
];

export function evaluateApprovalGate(command) {
  const cmd = String(command ?? "");
  for (const rule of DANGEROUS_PATTERNS) {
    if (rule.pattern.test(cmd)) {
      return {
        requiresApproval: true,
        category: rule.category,
        reason: rule.reason,
      };
    }
  }
  return { requiresApproval: false, category: null, reason: null };
}

function runSingleCheck(command, cwd, timeoutMs = 120000) {
  const start = Date.now();
  const proc = spawnSync(command, {
    cwd,
    shell: true,
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 2 * 1024 * 1024,
  });
  const durationMs = Date.now() - start;
  const stdout = redactSecrets((proc.stdout ?? "").slice(-4000));
  const stderr = redactSecrets((proc.stderr ?? "").slice(-4000));
  const timedOut = Boolean(proc.error && proc.error.code === "ETIMEDOUT");
  const exitCode = typeof proc.status === "number" ? proc.status : 1;
  return {
    command,
    exitCode,
    passed: exitCode === 0 && !timedOut,
    timedOut,
    durationMs,
    stdout,
    stderr,
  };
}

export function runProjectChecks(repoRoot, options = {}) {
  const { kinds = ["test", "build", "lint", "typecheck"], commands: explicitCommands, timeoutMs = 120000 } = options;
  const config = (() => {
    try {
      return loadConfig(repoRoot);
    } catch {
      return null;
    }
  })();
  const detected = inspectRepository(repoRoot).stack.commands;
  const selected = [];

  if (Array.isArray(explicitCommands) && explicitCommands.length > 0) {
    for (const cmd of explicitCommands) {
      selected.push({ kind: "custom", command: cmd });
    }
  } else {
    for (const kind of kinds) {
      const list = (config?.commands?.[kind]?.length ? config.commands[kind] : detected[kind]) ?? [];
      for (const cmd of list) {
        selected.push({ kind, command: cmd });
      }
    }
  }

  const results = [];
  for (const item of selected) {
    const gate = evaluateApprovalGate(item.command);
    if (gate.requiresApproval) {
      results.push({
        kind: item.kind,
        command: item.command,
        exitCode: -1,
        passed: false,
        skippedForApproval: true,
        reason: gate.reason,
        durationMs: 0,
        stdout: "",
        stderr: "",
      });
      continue;
    }
    const res = runSingleCheck(item.command, repoRoot, timeoutMs);
    results.push({ kind: item.kind, ...res });
  }

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed && !r.skippedForApproval).length;
  const approvalBlockedCount = results.filter((r) => r.skippedForApproval).length;

  let status = "COMPLETED";
  if (approvalBlockedCount > 0) status = "NEEDS APPROVAL";
  else if (results.length === 0) status = "BLOCKED";
  else if (failedCount > 0 && passedCount > 0) status = "PARTIALLY COMPLETED";
  else if (failedCount > 0) status = "FAILED";

  return {
    root: repoRoot,
    status,
    total: results.length,
    passedCount,
    failedCount,
    approvalBlockedCount,
    checks: results,
  };
}

export function verifyTaskCompletion(input) {
  const {
    acceptanceCriteria = [],
    metCriteria = [],
    checks = [],
    pendingApproval = false,
    blockedReason = "",
    unresolvedIssues = [],
  } = input;

  const issues = [...unresolvedIssues];
  if (blockedReason) {
    return { status: "BLOCKED", verified: false, reason: blockedReason, unresolvedIssues: issues, checks };
  }
  if (pendingApproval) {
    return { status: "NEEDS APPROVAL", verified: false, reason: "Awaiting explicit user approval for gated action.", unresolvedIssues: issues, checks };
  }

  const failedChecks = checks.filter((c) => c.passed === false);
  for (const fc of failedChecks) {
    issues.push(`Check failed: ${fc.command} (exit ${fc.exitCode ?? "unknown"})`);
  }

  const unmet = acceptanceCriteria.filter((c) => !metCriteria.includes(c));
  for (const u of unmet) {
    issues.push(`Unmet acceptance criterion: ${u}`);
  }

  if (failedChecks.length > 0 && checks.some((c) => c.passed === true)) {
    return { status: "PARTIALLY COMPLETED", verified: false, unmetCriteria: unmet, failedChecks, unresolvedIssues: issues, checks };
  }
  if (failedChecks.length > 0) {
    return { status: "FAILED", verified: false, unmetCriteria: unmet, failedChecks, unresolvedIssues: issues, checks };
  }
  if (unmet.length > 0) {
    return { status: "PARTIALLY COMPLETED", verified: false, unmetCriteria: unmet, failedChecks: [], unresolvedIssues: issues, checks };
  }
  if (checks.length === 0 && acceptanceCriteria.length === 0) {
    return {
      status: "PARTIALLY COMPLETED",
      verified: false,
      reason: "No checks or acceptance criteria supplied for independent verification.",
      unresolvedIssues: issues,
      checks,
    };
  }
  return { status: "COMPLETED", verified: true, unmetCriteria: [], failedChecks: [], unresolvedIssues: issues, checks };
}
