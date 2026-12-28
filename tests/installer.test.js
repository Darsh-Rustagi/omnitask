import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { install, update, uninstall, doctor } from "../installer/index.js";

function makeTempEnv() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "omnitask-inst-"));
  const home = path.join(base, "home");
  const workspace = path.join(base, "workspace");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(workspace, { recursive: true });
  return { base, home, workspace };
}

test("global install, update, doctor, and uninstall preserve existing user configs across all 6 platforms", () => {
  const { base, home, workspace } = makeTempEnv();
  try {
    // Seed pre-existing user configs that MUST be preserved
    fs.mkdirSync(path.join(home, ".config", "opencode"), { recursive: true });
    fs.writeFileSync(
      path.join(home, ".config", "opencode", "opencode.json"),
      JSON.stringify({ model: "custom/model", instructions: ["EXISTING.md"], mcp: { other: { type: "local", command: ["echo"] } } }, null, 2),
    );
    fs.mkdirSync(path.join(home, ".codex"), { recursive: true });
    fs.writeFileSync(path.join(home, ".codex", "AGENTS.md"), "# Existing User Codex Instructions\n");
    fs.writeFileSync(path.join(home, ".codex", "config.toml"), 'model = "user-model"\n');
    fs.writeFileSync(path.join(home, ".claude.json"), JSON.stringify({ theme: "dark", mcpServers: { userTool: { command: "true" } } }, null, 2));

    // Dry run writes nothing
    const dry = install({ platform: "all", scope: "global", home, workspace, dryRun: true });
    assert.equal(dry.results.length, 6);
    assert.equal(fs.existsSync(path.join(home, ".gemini", "config", "plugins", "omnitask")), false);

    // Real install across all 6 platforms
    const res = install({ platform: "all", scope: "global", home, workspace });
    assert.equal(res.results.length, 6);

    // Verify pre-existing configs were merged, NOT overwritten
    const ocCfg = JSON.parse(fs.readFileSync(path.join(home, ".config", "opencode", "opencode.json"), "utf8"));
    assert.equal(ocCfg.model, "custom/model");
    assert.ok(ocCfg.instructions.includes("EXISTING.md"));
    assert.ok(ocCfg.mcp.other);
    assert.ok(ocCfg.mcp["omnitask-mcp"]);

    const codexAgents = fs.readFileSync(path.join(home, ".codex", "AGENTS.md"), "utf8");
    assert.ok(codexAgents.includes("# Existing User Codex Instructions"));
    assert.ok(codexAgents.includes("<!-- BEGIN OMNITASK -->"));

    const codexToml = fs.readFileSync(path.join(home, ".codex", "config.toml"), "utf8");
    assert.ok(codexToml.includes('model = "user-model"'));
    assert.ok(codexToml.includes("# BEGIN OMNITASK"));

    const claudeCfg = JSON.parse(fs.readFileSync(path.join(home, ".claude.json"), "utf8"));
    assert.equal(claudeCfg.theme, "dark");
    assert.ok(claudeCfg.mcpServers.userTool);
    assert.ok(claudeCfg.mcpServers["omnitask-mcp"]);

    // Doctor reports healthy
    const doc = doctor({ scope: "global", home, workspace });
    assert.equal(doc.ok, true);
    assert.equal(doc.installed.length, 6);

    // Simulate user modifying one OmniTask-managed file; update backs it up and uninstall preserves it
    const agyReadme = path.join(home, ".gemini", "config", "plugins", "omnitask", "README.md");
    fs.writeFileSync(agyReadme, "# User customized README\n");

    const upd = update({ scope: "global", home, workspace });
    assert.equal(upd.updated.length, 6);
    const agyUpd = upd.updated.find((u) => u.platform === "antigravity");
    assert.equal(agyUpd.backedUp.length, 1);

    // Uninstall removes OmniTask cleanly and leaves user settings intact
    const un = uninstall({ scope: "global", home, workspace });
    assert.equal(un.results.length, 6);

    const ocAfter = JSON.parse(fs.readFileSync(path.join(home, ".config", "opencode", "opencode.json"), "utf8"));
    assert.equal(ocAfter.model, "custom/model");
    assert.ok(ocAfter.instructions.includes("EXISTING.md"));
    assert.ok(ocAfter.mcp.other);
    assert.equal(ocAfter.mcp["omnitask-mcp"], undefined);

    const codexAfter = fs.readFileSync(path.join(home, ".codex", "AGENTS.md"), "utf8");
    assert.ok(codexAfter.includes("# Existing User Codex Instructions"));
    assert.ok(!codexAfter.includes("<!-- BEGIN OMNITASK -->"));

    const claudeAfter = JSON.parse(fs.readFileSync(path.join(home, ".claude.json"), "utf8"));
    assert.equal(claudeAfter.theme, "dark");
    assert.ok(claudeAfter.mcpServers.userTool);
    assert.equal(claudeAfter.mcpServers["omnitask-mcp"], undefined);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test("workspace install + initProject works cleanly for all 6 platforms", () => {
  const { base, home, workspace } = makeTempEnv();
  try {
    fs.writeFileSync(path.join(workspace, "package.json"), JSON.stringify({ name: "ws-app", scripts: { test: "node -v" } }));
    const res = install({ platform: "all", scope: "workspace", home, workspace, initProject: true });
    assert.equal(res.results.length, 6);
    assert.ok(fs.existsSync(path.join(workspace, ".agents", "plugins", "omnitask", "plugin.json")));
    assert.ok(fs.existsSync(path.join(workspace, ".opencode", "commands", "omnitask", "plan.md")));
    assert.ok(fs.existsSync(path.join(workspace, ".claude", "plugins", "omnitask", ".claude-plugin", "plugin.json")));
    assert.ok(fs.existsSync(path.join(workspace, ".codex", "plugins", "omnitask", ".codex-plugin", "plugin.json")));
    assert.ok(fs.existsSync(path.join(workspace, ".cursor", "rules", "omnitask.mdc")));
    assert.ok(fs.existsSync(path.join(workspace, ".github", "prompts", "omnitask-plan.prompt.md")));
    assert.ok(fs.existsSync(path.join(workspace, ".omnitask", "config.yaml")));

    // CLI doctor JSON works against isolated workspace
    const out = execFileSync(
      "node",
      [path.resolve("bin/omnitask.js"), "doctor", "--scope", "workspace", "--home", home, "--workspace", workspace, "--json"],
      { encoding: "utf8" },
    );
    const parsed = JSON.parse(out);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.installed.length, 6);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});
