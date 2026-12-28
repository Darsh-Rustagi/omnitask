import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import {
  parseYaml,
  stringifyYaml,
  parseFrontmatter,
  inspectRepository,
  collectProjectContext,
  compareDocumentation,
  inspectApiContracts,
  initProjectMemory,
  loadConfig,
  createTask,
  updateTask,
  listTasks,
  checkResumability,
  recordDecision,
  evaluateApprovalGate,
  runProjectChecks,
  verifyTaskCompletion,
  createExecutionPlan,
  generateAuditReport,
  generateSyncReport,
  generateTaskReport,
  redactSecrets,
} from "../engine/index.js";

const FIXTURE = path.resolve("tests/fixtures/sample-app");

function makeTempCopy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omnitask-eng-"));
  fs.cpSync(FIXTURE, dir, { recursive: true });
  return dir;
}

test("YAML parser and serializer round-trip config structures", () => {
  const obj = {
    version: 1,
    project: { name: "demo-app", language: "JavaScript" },
    mode: "autonomous",
    commands: { build: ["npm run build"], test: ["npm test"], lint: [] },
    verification: { requireTests: true, maxRepairAttempts: 3 },
  };
  const yaml = stringifyYaml(obj);
  const parsed = parseYaml(yaml);
  assert.deepEqual(parsed, obj);
});

test("frontmatter parser handles YAML metadata and markdown body", () => {
  const raw = "---\nname: demo\ndescription: Hello world\n---\n\n# Body\nContent here.\n";
  const { frontmatter, body } = parseFrontmatter(raw);
  assert.equal(frontmatter.name, "demo");
  assert.equal(frontmatter.description, "Hello world");
  assert.ok(body.includes("# Body"));
});

test("inspectRepository detects stack, framework, scripts, specs, and tests", () => {
  const info = inspectRepository(FIXTURE);
  assert.equal(info.stack.languages.includes("JavaScript"), true);
  assert.equal(info.stack.frameworks.includes("Express"), true);
  assert.equal(info.stack.packageManager, "npm");
  assert.ok(info.stack.commands.test.includes("npm test"));
  assert.ok(info.apiSpecs.includes("openapi.json"));
  assert.ok(info.envTemplates.includes(".env.example"));
  assert.ok(info.tests.some((t) => t.endsWith("sample.test.js")));
});

test("compareDocumentation finds env var and README script mismatches", () => {
  const res = compareDocumentation(FIXTURE);
  assert.ok(res.discrepancyCount >= 3);
  assert.ok(res.discrepancies.some((d) => d.type === "env-var-undocumented" && d.title.includes("PAYMENT_API_KEY")));
  assert.ok(res.discrepancies.some((d) => d.type === "env-var-unused" && d.title.includes("LEGACY_UNUSED_FLAG")));
  assert.ok(res.discrepancies.some((d) => d.type === "script-mismatch" && d.title.includes("deploy-prod")));

  const report = generateSyncReport(res);
  assert.ok(report.markdown.includes("PAYMENT_API_KEY"));
  assert.ok(report.markdown.includes("deploy-prod"));
});

test("inspectApiContracts detects undocumented and unimplemented routes", () => {
  const res = inspectApiContracts(FIXTURE);
  assert.equal(res.inSync, false);
  assert.ok(res.undocumentedRoutes.some((r) => r.method === "POST" && r.path === "/orders"));
  assert.ok(res.unimplementedSpecRoutes.some((r) => r.method === "DELETE" && r.path === "/legacy"));
});

test("project memory lifecycle, cross-platform resumption, and drift detection", () => {
  const dir = makeTempCopy();
  try {
    execFileSync("git", ["init", "-q"], { cwd: dir });
    execFileSync("git", ["config", "user.email", "test@omnitask.dev"], { cwd: dir });
    execFileSync("git", ["config", "user.name", "OmniTask Test"], { cwd: dir });
    execFileSync("git", ["add", "."], { cwd: dir });
    execFileSync("git", ["commit", "-q", "-m", "initial"], { cwd: dir });

    const init = initProjectMemory(dir);
    assert.ok(init.created.includes(".omnitask/config.yaml"));
    const cfg = loadConfig(dir);
    assert.equal(cfg.version, 1);
    assert.equal(cfg.project.name, path.basename(dir));

    const ctx = collectProjectContext(dir);
    assert.equal(ctx.omnitask.initialized, true);
    assert.equal(ctx.omnitask.configPresent, true);

    const { task } = createTask(dir, {
      id: "cross-plat-1",
      title: "Add billing webhook",
      request: "Implement and test webhook handler",
      workflows: ["plan", "build", "test"],
      platform: "antigravity",
      steps: [
        { id: "s1", title: "Inspect routes", workflow: "plan", status: "done" },
        { id: "s2", title: "Implement handler", workflow: "build", status: "pending" },
      ],
    });
    assert.equal(task.platform, "antigravity");
    assert.equal(listTasks(dir).length, 1);

    // Same repo state -> safe to resume from another platform (e.g., Claude Code / OpenCode)
    const resumeClean = checkResumability(dir, "cross-plat-1");
    assert.equal(resumeClean.resumable, true);
    assert.equal(resumeClean.originPlatform, "antigravity");
    assert.equal(resumeClean.pendingSteps.length, 1);

    // New commit -> drift detected -> requires revalidation
    fs.writeFileSync(path.join(dir, "CHANGELOG.md"), "# Changes\n");
    execFileSync("git", ["add", "."], { cwd: dir });
    execFileSync("git", ["commit", "-q", "-m", "drift"], { cwd: dir });
    const resumeDrift = checkResumability(dir, "cross-plat-1");
    assert.equal(resumeDrift.resumable, false);
    assert.equal(resumeDrift.needsRevalidation, true);
    assert.ok(resumeDrift.drift.length > 0);

    const adr = recordDecision(dir, "Use JSON task state");
    assert.equal(adr.id, "0001");
    assert.ok(fs.existsSync(adr.path));

    const updated = updateTask(dir, "cross-plat-1", { status: "COMPLETED", platform: "opencode" });
    const report = generateTaskReport(dir, updated.task, { observations: "Cross-platform resume verified." });
    assert.ok(fs.existsSync(report.path));
    assert.ok(report.markdown.includes("opencode"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("approval gates block destructive/remote commands and allow routine commands", () => {
  assert.equal(evaluateApprovalGate("npm test").requiresApproval, false);
  assert.equal(evaluateApprovalGate("git status").requiresApproval, false);
  assert.equal(evaluateApprovalGate("git push origin main").requiresApproval, true);
  assert.equal(evaluateApprovalGate("rm -rf /").requiresApproval, true);
  assert.equal(evaluateApprovalGate("npm publish").requiresApproval, true);
  assert.equal(evaluateApprovalGate("DROP TABLE users;").requiresApproval, true);
  assert.equal(evaluateApprovalGate("terraform apply").requiresApproval, true);
});

test("runProjectChecks executes real fixture checks and handles failed commands", () => {
  const dir = makeTempCopy();
  try {
    const passRes = runProjectChecks(dir, { kinds: ["build", "test", "lint"] });
    assert.equal(passRes.status, "COMPLETED");
    assert.equal(passRes.passedCount, 3);

    const failRes = runProjectChecks(dir, { commands: ["node -e \"process.exit(2)\""] });
    assert.equal(failRes.status, "FAILED");
    assert.equal(failRes.failedCount, 1);

    const gatedRes = runProjectChecks(dir, { commands: ["git push origin main"] });
    assert.equal(gatedRes.status, "NEEDS APPROVAL");
    assert.equal(gatedRes.approvalBlockedCount, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("verifyTaskCompletion returns honest canonical statuses", () => {
  assert.equal(verifyTaskCompletion({ blockedReason: "No DB" }).status, "BLOCKED");
  assert.equal(verifyTaskCompletion({ pendingApproval: true }).status, "NEEDS APPROVAL");
  assert.equal(
    verifyTaskCompletion({
      acceptanceCriteria: ["a"],
      metCriteria: ["a"],
      checks: [{ command: "npm test", passed: true, exitCode: 0 }],
    }).status,
    "COMPLETED",
  );
  assert.equal(
    verifyTaskCompletion({
      acceptanceCriteria: ["a", "b"],
      metCriteria: ["a"],
      checks: [{ command: "npm test", passed: true, exitCode: 0 }],
    }).status,
    "PARTIALLY COMPLETED",
  );
  assert.equal(
    verifyTaskCompletion({
      checks: [{ command: "npm test", passed: false, exitCode: 1 }],
    }).status,
    "FAILED",
  );
});

test("execution plan and audit report redact secrets and sort by severity", () => {
  const plan = createExecutionPlan({
    title: "Rate limiter",
    request: "Build distributed rate limiter",
    workflows: ["plan", "build", "test"],
    acceptanceCriteria: ["Handles burst traffic"],
  });
  assert.ok(plan.markdown.includes("distributed rate limiter"));
  assert.equal(plan.steps.length, 3);

  const audit = generateAuditReport({
    target: "sample-app",
    categories: ["Security"],
    findings: [
      { title: "Minor note", severity: "Low", description: "Low item", locations: ["README.md"] },
      {
        title: "Hardcoded secret",
        severity: "Critical",
        description: "api_key=sk-1234567890abcdefghij",
        locations: ["src/config.js:12"],
      },
    ],
  });
  assert.ok(audit.markdown.indexOf("Hardcoded secret") < audit.markdown.indexOf("Minor note"));
  assert.ok(!audit.markdown.includes("sk-1234567890abcdefghij"));
  assert.ok(audit.markdown.includes("[REDACTED]"));
  assert.equal(redactSecrets("token=abcdefgh12345678"), "token=[REDACTED]");
});
