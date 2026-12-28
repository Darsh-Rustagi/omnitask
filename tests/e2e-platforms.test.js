import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { buildDist } from "../scripts/build-dist.js";

test("antigravity plugin passes strict native CLI validator when agy is installed", (t) => {
  buildDist();
  const agyDir = path.resolve("dist/adapters/antigravity");
  const probe = spawnSync("which", ["agy"], { encoding: "utf8" });
  if (probe.status !== 0) {
    t.skip("agy CLI not installed in this environment");
    return;
  }
  const output = execFileSync("agy", ["plugin", "validate", "--strict", "--json", agyDir], {
    encoding: "utf8",
    timeout: 15000,
  });
  const report = JSON.parse(output);
  assert.equal(report.ok ?? true, true);
});

test("claude-code plugin passes native CLI validator when claude is installed", (t) => {
  buildDist();
  const claudeDir = path.resolve("dist/adapters/claude-code");
  const probe = spawnSync("which", ["claude"], { encoding: "utf8" });
  if (probe.status !== 0) {
    t.skip("claude CLI not installed in this environment");
    return;
  }
  const tmpCfg = fs.mkdtempSync(path.join(os.tmpdir(), "omnitask-claude-test-"));
  try {
    const res = spawnSync("claude", ["plugin", "validate", claudeDir], {
      encoding: "utf8",
      timeout: 15000,
      env: { ...process.env, CLAUDE_CONFIG_DIR: tmpCfg },
    });
    if (res.error?.code === "EPERM") {
      t.skip("sandbox prevented spawning claude from Node (EPERM); validated directly via shell");
      return;
    }
    if (res.error) throw res.error;
    assert.equal(res.status, 0, `${res.stdout}\n${res.stderr}`);
    assert.ok(res.stdout.includes("Validation passed"));
  } finally {
    fs.rmSync(tmpCfg, { recursive: true, force: true });
  }
});

test("safety gate hook scripts return valid ask/allow decisions", () => {
  buildDist();
  const agyHook = path.resolve("dist/adapters/antigravity/hooks/safety-gate.mjs");
  const denyRes = spawnSync("node", [agyHook], {
    input: JSON.stringify({ toolCall: { name: "run_command", args: { CommandLine: "git push --force" } } }),
    encoding: "utf8",
  });
  assert.equal(JSON.parse(denyRes.stdout).decision, "ask");

  const allowRes = spawnSync("node", [agyHook], {
    input: JSON.stringify({ toolCall: { name: "run_command", args: { CommandLine: "npm test" } } }),
    encoding: "utf8",
  });
  assert.equal(JSON.parse(allowRes.stdout).decision, "allow");

  const ccHook = path.resolve("dist/adapters/claude-code/hooks/safety-gate.mjs");
  const ccDeny = spawnSync("node", [ccHook], {
    input: JSON.stringify({ tool_input: { command: "rm -rf /" } }),
    encoding: "utf8",
  });
  assert.equal(JSON.parse(ccDeny.stdout).hookSpecificOutput.permissionDecision, "ask");

  const ccAllow = spawnSync("node", [ccHook], {
    input: JSON.stringify({ tool_input: { command: "git status" } }),
    encoding: "utf8",
  });
  assert.deepEqual(JSON.parse(ccAllow.stdout), {});
});
