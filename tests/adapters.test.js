import test from "node:test";
import assert from "node:assert/strict";
import { buildAllAdapters, SUPPORTED_PLATFORMS } from "../adapters/index.js";
import { validateSkillMarkdown, parseFrontmatter } from "../engine/index.js";

test("all 6 platform adapters build cleanly from universal core", () => {
  const adapters = buildAllAdapters();
  assert.deepEqual(
    adapters.map((a) => a.platform),
    SUPPORTED_PLATFORMS,
  );

  for (const adapter of adapters) {
    assert.ok(adapter.files.length >= 16, `${adapter.platform} missing files`);
    const skills = adapter.files.filter((f) => f.relPath.endsWith("/SKILL.md"));
    assert.equal(skills.length, 14, `${adapter.platform} must include all 14 skills`);
    for (const s of skills) {
      const dirName = s.relPath.split("/").slice(-2, -1)[0];
      const v = validateSkillMarkdown(s.content, dirName);
      assert.equal(v.valid, true, `${adapter.platform} ${s.relPath}: ${v.errors.join(", ")}`);
    }
  }
});

test("antigravity adapter follows native plugin.json rules strictly", () => {
  const agy = buildAllAdapters().find((a) => a.platform === "antigravity");
  const manifest = JSON.parse(agy.files.find((f) => f.relPath === "plugin.json").content);
  const allowedKeys = new Set([
    "name",
    "displayName",
    "version",
    "description",
    "logo",
    "author",
    "homepage",
    "repository",
    "suggestedPrompts",
    "disabled",
  ]);
  for (const k of Object.keys(manifest)) {
    assert.equal(allowedKeys.has(k), true, `Unexpected plugin.json key: ${k}`);
  }
  assert.equal(manifest.suggestedPrompts.length, 3);
  assert.ok(agy.files.some((f) => f.relPath === "hooks.json"));
  assert.ok(agy.files.some((f) => f.relPath === "mcp_config.json"));
  const rulesFile = agy.files.find((f) => f.relPath === "rules/AGENTS.md");
  assert.ok(Buffer.byteLength(rulesFile.content, "utf8") < 24000);
});

test("opencode adapter exposes native /omnitask/<workflow> nested commands", () => {
  const oc = buildAllAdapters().find((a) => a.platform === "opencode");
  const cmds = oc.files.filter((f) => f.relPath.startsWith("commands/omnitask/"));
  assert.equal(cmds.length, 14);
  for (const c of cmds) {
    const { frontmatter } = parseFrontmatter(c.content);
    assert.ok(frontmatter.description);
    assert.ok(frontmatter.agent);
  }
  const sec = oc.files.find((f) => f.relPath === "agents/omnitask-security-auditor.md");
  assert.ok(sec.content.includes("effect: deny"));
  assert.equal(oc.configPatch.mcp["omnitask-mcp"].type, "local");
  assert.ok(Array.isArray(oc.configPatch.mcp["omnitask-mcp"].command));
});

test("claude-code adapter includes valid plugin manifest, hooks, and deploy guard", () => {
  const cc = buildAllAdapters().find((a) => a.platform === "claude-code");
  const manifest = JSON.parse(cc.files.find((f) => f.relPath === ".claude-plugin/plugin.json").content);
  assert.equal(manifest.name, "omnitask");
  const deploySkill = cc.files.find((f) => f.relPath === "skills/omnitask-deploy/SKILL.md");
  assert.ok(deploySkill.content.includes("disable-model-invocation: true"));
  assert.ok(cc.files.some((f) => f.relPath === "hooks/hooks.json"));
  assert.ok(cc.files.some((f) => f.relPath === ".mcp.json"));
});

test("codex, cursor, and vscode adapters emit native config formats", () => {
  const all = buildAllAdapters();
  const codex = all.find((a) => a.platform === "codex");
  const codexManifest = JSON.parse(codex.files.find((f) => f.relPath === ".codex-plugin/plugin.json").content);
  assert.equal(codexManifest.skills, "./skills/");
  assert.equal(codexManifest.mcpServers, "./.mcp.json");
  assert.ok(codex.tomlBlock.includes("[mcp_servers.omnitask_mcp]"));

  const cursor = all.find((a) => a.platform === "cursor");
  assert.ok(cursor.files.some((f) => f.relPath === "rules/omnitask.mdc"));
  assert.equal(cursor.files.filter((f) => f.relPath.startsWith("commands/omnitask-")).length, 14);

  const vscode = all.find((a) => a.platform === "vscode");
  assert.equal(vscode.files.filter((f) => f.relPath.startsWith(".github/prompts/omnitask-")).length, 14);
  assert.equal(vscode.files.filter((f) => f.relPath.startsWith(".github/agents/omnitask")).length, 9);
  assert.ok(vscode.files.some((f) => f.relPath === ".mcp.json"));
});
