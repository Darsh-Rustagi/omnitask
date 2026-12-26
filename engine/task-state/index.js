import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { exists, readJsonSafe, readTextSafe, writeFileAtomic, ensureDir, slugify, assertWithinRoot } from "../lib/fs-safe.js";
import { parseYaml, stringifyYaml } from "../lib/yaml.js";
import { validateSchema } from "../lib/schema-validator.js";
import { inspectRepository, getGitSnapshot } from "../context/index.js";
import { loadSchemas, loadTemplates } from "../core-loader.js";

export function getOmnitaskDir(repoRoot) {
  return path.join(path.resolve(repoRoot), ".omnitask");
}

function renderTemplate(tpl, vars) {
  return tpl.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : "",
  );
}

export function initProjectMemory(repoRoot, options = {}) {
  const { overwrite = false } = options;
  const inspection = inspectRepository(repoRoot);
  const omnitaskDir = getOmnitaskDir(inspection.root);
  for (const sub of ["decisions", "plans", "tasks", "reports", "context"]) {
    ensureDir(path.join(omnitaskDir, sub));
  }

  const templates = loadTemplates();
  const created = [];
  const skipped = [];

  const configPath = path.join(omnitaskDir, "config.yaml");
  if (!exists(configPath) || overwrite) {
    const configObj = {
      version: 1,
      project: {
        name: inspection.name,
        language: inspection.stack.languages.join(", "),
        framework: inspection.stack.frameworks.join(", "),
        packageManager: inspection.stack.packageManager,
        description: "",
      },
      mode: "autonomous",
      commands: inspection.stack.commands,
      constraints: [],
      protectedDirectories: [".git", "node_modules"],
      documentation: {
        paths: inspection.docs.slice(0, 10),
        requireSyncCheck: false,
      },
      verification: {
        requireTests: inspection.stack.commands.test.length > 0,
        requireBuild: inspection.stack.commands.build.length > 0,
        requireLint: inspection.stack.commands.lint.length > 0,
        requireTypecheck: inspection.stack.commands.typecheck.length > 0,
        independentReviewerForComplexChanges: true,
        maxRepairAttempts: 3,
      },
      state: {
        persistent: true,
        minimalMode: false,
      },
    };
    writeFileAtomic(configPath, `${stringifyYaml(configObj)}\n`);
    created.push(".omnitask/config.yaml");
  } else {
    skipped.push(".omnitask/config.yaml");
  }

  const profilePath = path.join(omnitaskDir, "project-profile.md");
  if (!exists(profilePath) || overwrite) {
    const profile = renderTemplate(templates["project-profile.md"], {
      name: inspection.name,
      root: inspection.root,
      languages: inspection.stack.languages.join(", ") || "Unknown",
      frameworks: inspection.stack.frameworks.join(", ") || "None detected",
      packageManager: inspection.stack.packageManager || "None detected",
      timestamp: new Date().toISOString(),
      buildCommands: inspection.stack.commands.build.join(", ") || "None detected",
      testCommands: inspection.stack.commands.test.join(", ") || "None detected",
      lintCommands: inspection.stack.commands.lint.join(", ") || "None detected",
      typecheckCommands: inspection.stack.commands.typecheck.join(", ") || "None detected",
      directories: inspection.directories.slice(0, 20).map((d) => `- \`${d}\``).join("\n") || "- (root)",
    });
    writeFileAtomic(profilePath, profile);
    created.push(".omnitask/project-profile.md");
  } else {
    skipped.push(".omnitask/project-profile.md");
  }

  const archPath = path.join(omnitaskDir, "architecture.md");
  if (!exists(archPath) || overwrite) {
    writeFileAtomic(archPath, templates["architecture.md"]);
    created.push(".omnitask/architecture.md");
  } else {
    skipped.push(".omnitask/architecture.md");
  }

  const gitignorePath = path.join(omnitaskDir, ".gitignore");
  if (!exists(gitignorePath)) {
    writeFileAtomic(gitignorePath, "context/local/\ntasks/*.tmp\nreports/local-*\n");
    created.push(".omnitask/.gitignore");
  }

  return { omnitaskDir, created, skipped, inspection };
}

export function loadConfig(repoRoot) {
  const configPath = path.join(getOmnitaskDir(repoRoot), "config.yaml");
  if (!exists(configPath)) return null;
  const parsed = parseYaml(readTextSafe(configPath));
  const schemas = loadSchemas();
  const validation = validateSchema(parsed, schemas.config, "config.yaml");
  if (!validation.valid) {
    throw new Error(`Invalid .omnitask/config.yaml:\n${validation.errors.join("\n")}`);
  }
  return parsed;
}

export function saveConfig(repoRoot, config) {
  const schemas = loadSchemas();
  const validation = validateSchema(config, schemas.config, "config.yaml");
  if (!validation.valid) {
    throw new Error(`Invalid OmniTask config:\n${validation.errors.join("\n")}`);
  }
  const configPath = path.join(getOmnitaskDir(repoRoot), "config.yaml");
  writeFileAtomic(configPath, `${stringifyYaml(config)}\n`);
  return configPath;
}

export function createTask(repoRoot, input) {
  const now = new Date().toISOString();
  const suffix = crypto.randomBytes(3).toString("hex");
  const id = input.id || `${slugify(input.title, 28)}-${suffix}`;
  const git = getGitSnapshot(repoRoot);

  const task = {
    id,
    title: input.title,
    request: input.request,
    workflows: input.workflows ?? ["plan"],
    mode: input.mode ?? "autonomous",
    status: input.status ?? "PENDING",
    platform: input.platform ?? "unknown",
    createdAt: now,
    updatedAt: now,
    repoSnapshot: {
      gitHead: git.gitHead,
      gitBranch: git.gitBranch,
      dirtyFiles: git.dirtyFiles,
    },
    acceptanceCriteria: input.acceptanceCriteria ?? [],
    steps: (input.steps ?? []).map((step, i) => ({
      id: step.id ?? `step-${i + 1}`,
      title: step.title,
      workflow: step.workflow ?? (input.workflows?.[0] ?? "plan"),
      status: step.status ?? "pending",
      owner: step.owner ?? "omnitask",
      notes: step.notes ?? "",
    })),
    filesCreated: input.filesCreated ?? [],
    filesModified: input.filesModified ?? [],
    filesDeleted: input.filesDeleted ?? [],
    commandsExecuted: input.commandsExecuted ?? [],
    verification: input.verification,
    notes: input.notes ?? [],
  };

  const schemas = loadSchemas();
  const validation = validateSchema(task, schemas["task-state"], `task-${id}.json`);
  if (!validation.valid) {
    throw new Error(`Invalid task state:\n${validation.errors.join("\n")}`);
  }

  const tasksDir = path.join(getOmnitaskDir(repoRoot), "tasks");
  const taskPath = assertWithinRoot(tasksDir, path.join(tasksDir, `task-${id}.json`));
  writeFileAtomic(taskPath, `${JSON.stringify(task, null, 2)}\n`);
  return { task, path: taskPath };
}

export function getTask(repoRoot, taskId) {
  const tasksDir = path.join(getOmnitaskDir(repoRoot), "tasks");
  const taskPath = assertWithinRoot(tasksDir, path.join(tasksDir, `task-${taskId}.json`));
  if (!exists(taskPath)) return null;
  const task = readJsonSafe(taskPath);
  const schemas = loadSchemas();
  const validation = validateSchema(task, schemas["task-state"], `task-${taskId}.json`);
  if (!validation.valid) {
    throw new Error(`Corrupt task state ${taskId}:\n${validation.errors.join("\n")}`);
  }
  return task;
}

export function updateTask(repoRoot, taskId, patch) {
  const current = getTask(repoRoot, taskId);
  if (!current) {
    throw new Error(`Task not found: ${taskId}`);
  }
  const updated = {
    ...current,
    ...patch,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
  };
  const schemas = loadSchemas();
  const validation = validateSchema(updated, schemas["task-state"], `task-${taskId}.json`);
  if (!validation.valid) {
    throw new Error(`Invalid updated task state:\n${validation.errors.join("\n")}`);
  }
  const tasksDir = path.join(getOmnitaskDir(repoRoot), "tasks");
  const taskPath = assertWithinRoot(tasksDir, path.join(tasksDir, `task-${taskId}.json`));
  writeFileAtomic(taskPath, `${JSON.stringify(updated, null, 2)}\n`);
  return { task: updated, path: taskPath };
}

export function listTasks(repoRoot) {
  const tasksDir = path.join(getOmnitaskDir(repoRoot), "tasks");
  if (!exists(tasksDir)) return [];
  return fs
    .readdirSync(tasksDir)
    .filter((f) => f.startsWith("task-") && f.endsWith(".json"))
    .sort()
    .map((f) => readJsonSafe(path.join(tasksDir, f)))
    .filter(Boolean);
}

/**
 * Validates whether a saved task (possibly created on a different platform)
 * is safe to resume against the current repository state.
 */
export function checkResumability(repoRoot, taskId) {
  const task = getTask(repoRoot, taskId);
  if (!task) {
    return { resumable: false, reason: `Task "${taskId}" not found`, drift: [] };
  }
  if (task.status === "COMPLETED") {
    return { resumable: false, reason: "Task is already COMPLETED", drift: [], task };
  }

  const currentGit = getGitSnapshot(repoRoot);
  const drift = [];
  if (task.repoSnapshot?.gitBranch && currentGit.gitBranch && task.repoSnapshot.gitBranch !== currentGit.gitBranch) {
    drift.push(`Branch changed from "${task.repoSnapshot.gitBranch}" to "${currentGit.gitBranch}"`);
  }
  if (task.repoSnapshot?.gitHead && currentGit.gitHead && task.repoSnapshot.gitHead !== currentGit.gitHead) {
    drift.push(`HEAD commit changed from ${task.repoSnapshot.gitHead} to ${currentGit.gitHead}`);
  }

  const pendingSteps = task.steps.filter((s) => s.status === "pending" || s.status === "in_progress" || s.status === "failed");
  return {
    resumable: drift.length === 0,
    needsRevalidation: drift.length > 0,
    originPlatform: task.platform,
    currentStatus: task.status,
    pendingSteps,
    drift,
    task,
    recommendation:
      drift.length > 0
        ? "Repository has changed since this task was saved. Re-inspect modified files and refresh the plan before continuing."
        : "Repository snapshot matches. Safe to resume from the first pending/in_progress step.",
  };
}

export function recordDecision(repoRoot, title, body = {}) {
  const decisionsDir = path.join(getOmnitaskDir(repoRoot), "decisions");
  ensureDir(decisionsDir);
  const existing = fs.readdirSync(decisionsDir).filter((f) => /^ADR-\d{4}-/.test(f));
  const nextNum = String(existing.length + 1).padStart(4, "0");
  const fileName = `ADR-${nextNum}-${slugify(title, 40)}.md`;
  const filePath = path.join(decisionsDir, fileName);
  const content = [
    `# ADR-${nextNum}: ${title}`,
    "",
    `- **Date:** ${new Date().toISOString().slice(0, 10)}`,
    `- **Status:** ${body.status ?? "Accepted"}`,
    "",
    "## Context",
    "",
    body.context ?? "Document the problem context here.",
    "",
    "## Decision",
    "",
    body.decision ?? "Document the chosen approach here.",
    "",
    "## Alternatives Considered",
    "",
    body.alternatives ?? "- Record evaluated alternatives and trade-offs.",
    "",
    "## Consequences",
    "",
    body.consequences ?? "- Record resulting trade-offs and follow-up actions.",
    "",
  ].join("\n");
  writeFileAtomic(filePath, content);
  return { id: nextNum, fileName, path: filePath };
}
