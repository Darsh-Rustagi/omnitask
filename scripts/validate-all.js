#!/usr/bin/env node
/**
 * Validates the universal core, portable SKILL.md files, all 6 platform
 * adapters, and invokes native platform CLI validators when installed.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { loadCore, OMNITASK_ROOT } from "../engine/core-loader.js";
import { buildDist } from "./build-dist.js";
import { validateSkillMarkdown } from "../engine/lib/frontmatter.js";

function runCliValidator(cmd, args, envOverrides = {}) {
  try {
    const output = execFileSync(cmd, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 15000,
      env: { ...process.env, ...envOverrides },
    });
    return { status: "PASS", output: output.trim() };
  } catch (err) {
    if (err.code === "ENOENT") {
      return { status: "SKIPPED", output: `${cmd} not installed` };
    }
    if (err.code === "EPERM") {
      return { status: "SKIPPED", output: `sandbox prevented spawning ${cmd} from Node (EPERM)` };
    }
    return {
      status: "FAIL",
      output: `${(err.stdout ?? "").trim()}\n${(err.stderr ?? "").trim()}`.trim(),
    };
  }
}

function main() {
  const core = loadCore();
  console.log(`Core valid: v${core.version} (${core.workflows.length} workflows, ${core.agents.length} agents, ${core.skills.length} skills)`);

  for (const skill of core.skills) {
    const check = validateSkillMarkdown(skill.content, skill.dirName);
    if (!check.valid) {
      throw new Error(`Skill validation failed for ${skill.dirName}: ${check.errors.join("; ")}`);
    }
  }
  console.log(`Skills valid: ${core.skills.length} agentskills.io-compliant SKILL.md files`);

  const dist = buildDist();
  console.log(`Adapters built: ${dist.map((d) => `${d.platform}(${d.files})`).join(", ")}`);

  let failed = false;
  const agyDir = path.join(OMNITASK_ROOT, "dist", "adapters", "antigravity");
  const agyRes = runCliValidator("agy", ["plugin", "validate", "--strict", agyDir]);
  console.log(`agy plugin validate --strict: ${agyRes.status}`);
  if (agyRes.output) console.log(agyRes.output);
  if (agyRes.status === "FAIL") failed = true;

  const claudeDir = path.join(OMNITASK_ROOT, "dist", "adapters", "claude-code");
  const tmpClaudeCfg = fs.mkdtempSync(path.join(os.tmpdir(), "omnitask-claude-val-"));
  let claudeRes;
  try {
    claudeRes = runCliValidator("claude", ["plugin", "validate", claudeDir], { CLAUDE_CONFIG_DIR: tmpClaudeCfg });
  } finally {
    fs.rmSync(tmpClaudeCfg, { recursive: true, force: true });
  }
  console.log(`claude plugin validate: ${claudeRes.status}`);
  if (claudeRes.output) console.log(claudeRes.output);
  if (claudeRes.status === "FAIL") failed = true;

  if (failed) {
    process.exitCode = 1;
  }
}

main();
