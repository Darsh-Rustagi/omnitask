import path from "node:path";
import { writeFileAtomic, ensureDir, slugify, redactSecrets, assertWithinRoot } from "../lib/fs-safe.js";
import { loadTemplates, loadWorkflows } from "../core-loader.js";
import { getOmnitaskDir } from "../task-state/index.js";

function fill(tpl, vars) {
  return tpl.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ""));
}

function listOrNone(arr) {
  if (!arr || arr.length === 0) return "None";
  return arr.map((x) => `- \`${x}\``).join("\n");
}

export function createExecutionPlan(input) {
  const {
    repoRoot,
    title,
    request,
    workflows: requestedWorkflows = ["plan"],
    mode = "read-only",
    acceptanceCriteria = [],
    steps = [],
    risks = [],
    validation = [],
    write = false,
  } = input;

  const known = new Map(loadWorkflows().map((w) => [w.id, w]));
  const selectedWorkflows = requestedWorkflows.filter((id) => known.has(id));
  const resolvedWorkflows = selectedWorkflows.length > 0 ? selectedWorkflows : ["plan"];

  const defaultSteps =
    steps.length > 0
      ? steps
      : resolvedWorkflows.map((wfId, idx) => {
          const wf = known.get(wfId);
          return {
            id: `step-${idx + 1}`,
            title: `${wf.title}: ${wf.procedure[0]}`,
            workflow: wfId,
            dependsOn: idx > 0 ? [`step-${idx}`] : [],
            owner: wf.recommendedAgents[0] ?? "omnitask",
          };
        });

  const planId = `${slugify(title, 28)}-${Date.now().toString(36)}`;
  const templates = loadTemplates();
  const markdown = fill(templates["execution-plan.md"], {
    title,
    id: planId,
    workflows: resolvedWorkflows.map((w) => `\`${w}\``).join(", "),
    mode,
    createdAt: new Date().toISOString(),
    request,
    acceptanceCriteria:
      acceptanceCriteria.length > 0
        ? acceptanceCriteria.map((c) => `- [ ] ${c}`).join("\n")
        : "- [ ] Define measurable acceptance criteria before implementation.",
    steps: defaultSteps
      .map((s, i) => `${i + 1}. **[${s.workflow}]** ${s.title}${s.dependsOn?.length ? ` _(depends on: ${s.dependsOn.join(", ")})_` : ""}`)
      .join("\n"),
    risks: risks.length > 0 ? risks.map((r) => `- ${r}`).join("\n") : "- None identified yet.",
    validation: validation.length > 0 ? validation.map((v) => `- ${v}`).join("\n") : "- Run relevant build, test, lint, and type checks.",
  });

  let savedPath = null;
  if (write && repoRoot) {
    const plansDir = path.join(getOmnitaskDir(repoRoot), "plans");
    ensureDir(plansDir);
    savedPath = assertWithinRoot(plansDir, path.join(plansDir, `plan-${planId}.md`));
    writeFileAtomic(savedPath, markdown);
  }

  return { id: planId, workflows: resolvedWorkflows, steps: defaultSteps, markdown, savedPath };
}

const SEVERITY_ORDER = { Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4 };

export function generateAuditReport(input) {
  const { repoRoot, target = repoRoot ?? "repository", categories = [], findings = [], recommendations = [], write = false } = input;
  const sorted = [...findings].sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9));

  const counts = {};
  for (const f of sorted) {
    const sev = f.severity ?? "Info";
    counts[sev] = (counts[sev] ?? 0) + 1;
  }
  const summary =
    sorted.length === 0
      ? "0 findings reported."
      : `${sorted.length} finding(s): ` +
        Object.entries(counts)
          .map(([k, v]) => `${v} ${k}`)
          .join(", ");

  const findingsMd =
    sorted.length === 0
      ? "No evidence-backed issues were recorded."
      : sorted
          .map((f, i) =>
            [
              `### ${i + 1}. [${f.severity ?? "Info"}] ${f.title}`,
              "",
              `- **Description:** ${redactSecrets(f.description ?? "")}`,
              `- **Evidence:** ${redactSecrets(f.evidence ?? "See affected location")}`,
              `- **Affected Files / Locations:** ${Array.isArray(f.locations) ? f.locations.map((l) => `\`${l}\``).join(", ") : f.locations ?? "Unspecified"}`,
              `- **Potential Impact:** ${f.impact ?? "Unspecified"}`,
              f.reproduction ? `- **Reproduction:** ${f.reproduction}` : null,
              `- **Recommended Remediation:** ${f.remediation ?? "Review and remediate"}`,
            ]
              .filter(Boolean)
              .join("\n"),
          )
          .join("\n\n");

  const templates = loadTemplates();
  const markdown = fill(templates["audit-report.md"], {
    target,
    generatedAt: new Date().toISOString(),
    summary,
    categories: categories.length > 0 ? categories.map((c) => `- ${c}`).join("\n") : "- General",
    findings: findingsMd,
    recommendations: recommendations.length > 0 ? recommendations.map((r, i) => `${i + 1}. ${r}`).join("\n") : "- Prioritize Critical and High findings first.",
  });

  let savedPath = null;
  if (write && repoRoot) {
    const reportsDir = path.join(getOmnitaskDir(repoRoot), "reports");
    ensureDir(reportsDir);
    savedPath = assertWithinRoot(reportsDir, path.join(reportsDir, `audit-${slugify(target, 28)}-${Date.now().toString(36)}.md`));
    writeFileAtomic(savedPath, markdown);
  }

  return { summary, counts, findingCount: sorted.length, markdown, savedPath };
}

export function generateSyncReport(syncResult, options = {}) {
  const { repoRoot = syncResult.root, write = false } = options;
  const templates = loadTemplates();
  const discrepancies = syncResult.discrepancies ?? [];
  const discrepanciesMd =
    discrepancies.length === 0
      ? "No discrepancies detected across the scanned surfaces."
      : discrepancies
          .map((d, i) =>
            [
              `### ${i + 1}. [${d.severity}] ${d.title}`,
              `- **Code / Source:** ${d.codeRef}`,
              `- **Doc / Spec:** ${d.docRef}`,
              `- **Recommended Source of Truth:** \`${d.recommendedSourceOfTruth}\``,
              `- **Action:** ${d.recommendation}`,
            ].join("\n"),
          )
          .join("\n\n");

  const markdown = fill(templates["sync-report.md"], {
    target: syncResult.root ?? repoRoot ?? "repository",
    generatedAt: new Date().toISOString(),
    summary: `${discrepancies.length} discrepancy(ies) found across ${syncResult.scannedFiles ?? 0} scanned file(s).`,
    discrepancies: discrepanciesMd,
    reconciliationPlan:
      discrepancies.length === 0
        ? "No reconciliation needed."
        : discrepancies.map((d, i) => `${i + 1}. Resolve **${d.title}** (prefer \`${d.recommendedSourceOfTruth}\`).`).join("\n"),
  });

  let savedPath = null;
  if (write && repoRoot) {
    const reportsDir = path.join(getOmnitaskDir(repoRoot), "reports");
    ensureDir(reportsDir);
    savedPath = assertWithinRoot(reportsDir, path.join(reportsDir, `sync-${Date.now().toString(36)}.md`));
    writeFileAtomic(savedPath, markdown);
  }

  return { markdown, savedPath };
}

export function generateTaskReport(repoRoot, task, extra = {}) {
  const templates = loadTemplates();
  const verificationChecks =
    task.verification?.checks?.length > 0
      ? task.verification.checks
          .map((c) => `- \`${c.command}\` — **${c.passed ? "PASS" : "FAIL"}** (exit ${c.exitCode}, ${c.durationMs ?? 0}ms)`)
          .join("\n")
      : "No verification checks recorded.";

  const commandsMd =
    task.commandsExecuted?.length > 0
      ? task.commandsExecuted
          .map((c) => `- \`${redactSecrets(c.command)}\` — exit ${c.exitCode}${c.summary ? `: ${redactSecrets(c.summary)}` : ""}`)
          .join("\n")
      : "None recorded.";

  const markdown = fill(templates["task-report.md"], {
    title: task.title,
    id: task.id,
    platform: task.platform ?? "unknown",
    workflows: (task.workflows ?? []).map((w) => `\`${w}\``).join(", "),
    mode: task.mode,
    status: task.verification?.status ?? task.status,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    request: task.request,
    gitBranch: task.repoSnapshot?.gitBranch || "N/A",
    gitHead: task.repoSnapshot?.gitHead || "N/A",
    dirtyFiles: task.repoSnapshot?.dirtyFiles?.length ? task.repoSnapshot.dirtyFiles.join(", ") : "Clean",
    observations: extra.observations ?? "See repository inspection and task notes.",
    steps: task.steps?.length
      ? task.steps.map((s) => `- [${s.status === "done" ? "x" : " "}] **${s.workflow}**: ${s.title} (${s.status})`).join("\n")
      : "No steps recorded.",
    workPerformed: extra.workPerformed ?? (task.notes?.length ? task.notes.map((n) => `- ${n}`).join("\n") : "See changed files and executed commands."),
    filesCreated: "\n" + listOrNone(task.filesCreated),
    filesModified: "\n" + listOrNone(task.filesModified),
    filesDeleted: "\n" + listOrNone(task.filesDeleted),
    commandsExecuted: commandsMd,
    verificationChecks,
    problems: extra.problems ?? "None recorded.",
    unresolvedIssues:
      task.verification?.unresolvedIssues?.length > 0
        ? task.verification.unresolvedIssues.map((u) => `- ${u}`).join("\n")
        : "None.",
    recommendations: extra.recommendations ?? "None.",
  });

  const reportsDir = path.join(getOmnitaskDir(repoRoot), "reports");
  ensureDir(reportsDir);
  const reportPath = assertWithinRoot(reportsDir, path.join(reportsDir, `task-${task.id}.md`));
  writeFileAtomic(reportPath, markdown);
  return { markdown, path: reportPath };
}
