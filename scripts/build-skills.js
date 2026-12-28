#!/usr/bin/env node
/**
 * Generates portable Agent Skills (agentskills.io compliant SKILL.md)
 * directly from core/workflows/*.json so the universal core remains
 * the single source of truth.
 */
import path from "node:path";
import { loadWorkflows, getPackageVersion, OMNITASK_ROOT } from "../engine/core-loader.js";
import { buildFrontmatter, validateSkillMarkdown } from "../engine/lib/frontmatter.js";
import { writeFileAtomic } from "../engine/lib/fs-safe.js";

export function renderWorkflowSkill(wf, version) {
  const frontmatter = {
    name: wf.skillName,
    description: wf.summary,
    license: "MIT",
    compatibility: "Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.",
    metadata: {
      omnitask_workflow: wf.id,
      omnitask_command: wf.command,
      omnitask_mode: wf.mode,
      version: String(version),
    },
  };

  const sections = [
    `# OmniTask: ${wf.title} (\`${wf.command}\`)`,
    "",
    `> **Execution Mode:** \`${wf.mode}\` | **Mutates Files:** \`${wf.mutatesFiles}\``,
    "",
    "## When to Activate",
    "",
    ...wf.activationHints.map((h) => `- ${h}`),
    "",
    "## Expected Inputs",
    "",
    ...wf.inputs.map((i) => `- ${i}`),
  ];

  if (wf.categories?.length) {
    sections.push("", "## Audit Categories", "", ...wf.categories.map((c) => `- ${c}`));
  }

  sections.push(
    "",
    "## Procedure",
    "",
    ...wf.procedure.map((step, i) => `${i + 1}. ${step}`),
    "",
    "## Expected Outputs",
    "",
    ...wf.outputs.map((o) => `- ${o}`),
    "",
    "## Completion Criteria",
    "",
    ...wf.completionCriteria.map((c) => `- [ ] ${c}`),
    "",
    "## Error Handling",
    "",
    ...wf.errorHandling.map((e) => `- ${e}`),
    "",
    "## Quality & Safety Requirements",
    "",
    ...wf.qualityRequirements.map((q) => `- ${q}`),
    "",
    "## Approval Gates",
    "",
    ...wf.requiresApprovalFor.map((a) => `- Ask for explicit approval before: ${a}`),
  );

  if (wf.recommendedAgents?.length) {
    sections.push("", "## Recommended Subagents (Use Only When Supported & Helpful)", "", ...wf.recommendedAgents.map((a) => `- \`omnitask-${a}\``));
  }

  if (wf.mcpTools?.length) {
    sections.push("", "## Optional OmniTask MCP Tools", "", ...wf.mcpTools.map((t) => `- \`${t}\``));
  }

  sections.push("", "## Canonical Verification Statuses", "", "Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.");

  const markdown = buildFrontmatter(frontmatter, sections.join("\n") + "\n");
  const check = validateSkillMarkdown(markdown, wf.skillName);
  if (!check.valid) {
    throw new Error(`Generated invalid SKILL.md for ${wf.id}:\n${check.errors.join("\n")}`);
  }
  return markdown;
}

export function buildAllSkills(rootDir = OMNITASK_ROOT) {
  const version = getPackageVersion();
  const workflows = loadWorkflows(rootDir);
  const generated = [];
  for (const wf of workflows) {
    const content = renderWorkflowSkill(wf, version);
    const skillPath = path.join(rootDir, "skills", wf.skillName, "SKILL.md");
    writeFileAtomic(skillPath, content);
    generated.push({ id: wf.id, skillName: wf.skillName, path: skillPath });
  }
  return generated;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const generated = buildAllSkills();
  console.log(`Generated ${generated.length} portable SKILL.md files in skills/.`);
}
