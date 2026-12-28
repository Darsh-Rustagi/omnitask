import test from "node:test";
import assert from "node:assert/strict";
import { loadCore, loadWorkflows, loadAgents, loadSkills, validateSkillMarkdown } from "../engine/index.js";

const EXPECTED_WORKFLOWS = [
  "plan",
  "build",
  "audit",
  "test",
  "debug",
  "document",
  "sync",
  "refactor",
  "review",
  "research",
  "optimize",
  "migrate",
  "deploy",
  "explain",
];

const EXPECTED_AGENTS = [
  "architect",
  "builder",
  "debugger",
  "documentation-engineer",
  "independent-reviewer",
  "performance-analyst",
  "security-auditor",
  "test-engineer",
];

test("universal core loads with all schemas, policies, templates, and orchestrator", () => {
  const core = loadCore();
  assert.equal(core.version, "1.0.0");
  assert.ok(core.orchestrator.includes("OmniTask"));
  assert.ok(core.policies.safety);
  assert.ok(core.policies["execution-modes"]);
  assert.ok(core.policies.verification);
  assert.ok(core.templates["task-report.md"]);
  assert.ok(core.templates["audit-report.md"]);
  assert.ok(core.templates["sync-report.md"]);
  assert.ok(core.templates["execution-plan.md"]);
  assert.ok(core.schemas.config);
  assert.ok(core.schemas["task-state"]);
  assert.ok(core.schemas.workflow);
  assert.ok(core.schemas.agent);
});

test("all 14 canonical workflows conform to workflow.schema.json", () => {
  const workflows = loadWorkflows();
  const ids = workflows.map((w) => w.id).sort();
  assert.deepEqual(ids, [...EXPECTED_WORKFLOWS].sort());

  const readOnly = workflows.filter((w) => !w.mutatesFiles).map((w) => w.id).sort();
  assert.deepEqual(readOnly, ["audit", "deploy", "explain", "plan", "research", "review", "sync"]);

  const deploy = workflows.find((w) => w.id === "deploy");
  assert.equal(deploy.mode, "gated");
  assert.equal(deploy.disableModelInvocation, true);
});

test("all 8 specialized subagents conform to agent.schema.json", () => {
  const agents = loadAgents();
  const ids = agents.map((a) => a.id).sort();
  assert.deepEqual(ids, EXPECTED_AGENTS);
  for (const agent of agents) {
    assert.ok(agent.name.startsWith("omnitask-"));
    assert.ok(agent.systemPrompt.length >= 30);
  }
  assert.equal(agents.find((a) => a.id === "security-auditor").readOnly, true);
  assert.equal(agents.find((a) => a.id === "independent-reviewer").readOnly, true);
  assert.equal(agents.find((a) => a.id === "builder").readOnly, false);
});

test("all 14 portable skills comply with agentskills.io specification", () => {
  const skills = loadSkills();
  assert.equal(skills.length, 14);
  for (const skill of skills) {
    const res = validateSkillMarkdown(skill.content, skill.dirName);
    assert.equal(res.valid, true, `${skill.dirName}: ${res.errors.join(", ")}`);
    assert.match(res.frontmatter.name, /^omnitask-[a-z]+$/);
    assert.ok(res.frontmatter.description.length > 20);
  }
});
