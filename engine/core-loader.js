import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readJsonSafe, readTextSafe, exists } from "./lib/fs-safe.js";
import { validateSchema } from "./lib/schema-validator.js";
import { validateSkillMarkdown, parseFrontmatter } from "./lib/frontmatter.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const OMNITASK_ROOT = path.resolve(__dirname, "..");

export function getPackageVersion() {
  const pkg = readJsonSafe(path.join(OMNITASK_ROOT, "package.json"), { version: "0.0.0" });
  return pkg.version;
}

export function loadSchemas(rootDir = OMNITASK_ROOT) {
  const schemasDir = path.join(rootDir, "core", "schemas");
  const result = {};
  for (const file of fs.readdirSync(schemasDir)) {
    if (file.endsWith(".schema.json")) {
      const key = file.replace(/\.schema\.json$/, "");
      result[key] = readJsonSafe(path.join(schemasDir, file));
    }
  }
  return result;
}

export function loadWorkflows(rootDir = OMNITASK_ROOT) {
  const dir = path.join(rootDir, "core", "workflows");
  const schema = readJsonSafe(path.join(rootDir, "core", "schemas", "workflow.schema.json"));
  const workflows = [];
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith(".json")) continue;
    const wf = readJsonSafe(path.join(dir, file));
    const check = validateSchema(wf, schema, file);
    if (!check.valid) {
      throw new Error(`Invalid workflow ${file}:\n${check.errors.join("\n")}`);
    }
    workflows.push(wf);
  }
  return workflows;
}

export function loadAgents(rootDir = OMNITASK_ROOT) {
  const dir = path.join(rootDir, "core", "agents");
  const schema = readJsonSafe(path.join(rootDir, "core", "schemas", "agent.schema.json"));
  const agents = [];
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith(".json")) continue;
    const agent = readJsonSafe(path.join(dir, file));
    const check = validateSchema(agent, schema, file);
    if (!check.valid) {
      throw new Error(`Invalid agent ${file}:\n${check.errors.join("\n")}`);
    }
    agents.push(agent);
  }
  return agents;
}

export function loadSkills(rootDir = OMNITASK_ROOT) {
  const dir = path.join(rootDir, "skills");
  if (!exists(dir)) return [];
  const skills = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const skillPath = path.join(dir, entry.name, "SKILL.md");
    if (!exists(skillPath)) continue;
    const content = readTextSafe(skillPath);
    const check = validateSkillMarkdown(content, entry.name);
    if (!check.valid) {
      throw new Error(`Invalid skill ${entry.name}/SKILL.md:\n${check.errors.join("\n")}`);
    }
    const { frontmatter, body } = parseFrontmatter(content);
    skills.push({ dirName: entry.name, path: skillPath, content, frontmatter, body });
  }
  return skills;
}

export function loadPolicies(rootDir = OMNITASK_ROOT) {
  const dir = path.join(rootDir, "core", "policies");
  const policies = {};
  for (const file of fs.readdirSync(dir).sort()) {
    if (file.endsWith(".md")) {
      policies[file.replace(/\.md$/, "")] = readTextSafe(path.join(dir, file));
    }
  }
  return policies;
}

export function loadTemplates(rootDir = OMNITASK_ROOT) {
  const dir = path.join(rootDir, "core", "templates");
  const templates = {};
  for (const file of fs.readdirSync(dir).sort()) {
    templates[file] = readTextSafe(path.join(dir, file));
  }
  return templates;
}

export function loadCore(rootDir = OMNITASK_ROOT) {
  return {
    root: rootDir,
    version: getPackageVersion(),
    orchestrator: readTextSafe(path.join(rootDir, "core", "orchestrator.md")),
    projectMemorySpec: readTextSafe(path.join(rootDir, "core", "context", "project-memory.md")),
    workflows: loadWorkflows(rootDir),
    agents: loadAgents(rootDir),
    skills: loadSkills(rootDir),
    policies: loadPolicies(rootDir),
    templates: loadTemplates(rootDir),
    schemas: loadSchemas(rootDir),
  };
}
