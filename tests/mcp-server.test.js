import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawn } from "node:child_process";

const MCP_BIN = path.resolve("mcp-server/index.js");
const FIXTURE = path.resolve("tests/fixtures/sample-app");

function createMcpClient() {
  const proc = spawn("node", [MCP_BIN], { stdio: ["pipe", "pipe", "pipe"] });
  let buffer = "";
  const pending = new Map();

  proc.stdout.setEncoding("utf8");
  proc.stdout.on("data", (chunk) => {
    buffer += chunk;
    let idx;
    while ((idx = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    }
  });

  let nextId = 1;
  const request = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId;
      nextId += 1;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Timeout waiting for MCP response to ${method}`));
      }, 5000);
      pending.set(id, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      proc.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });

  const close = () => proc.kill();
  return { request, close };
}

test("stdio MCP server handles initialize, tools/list, and deterministic tool calls", async () => {
  const client = createMcpClient();
  try {
    const init = await client.request("initialize", { protocolVersion: "2025-03-26" });
    assert.equal(init.result.serverInfo.name, "omnitask-mcp");

    const ping = await client.request("ping");
    assert.deepEqual(ping.result, {});

    const list = await client.request("tools/list");
    const names = list.result.tools.map((t) => t.name).sort();
    assert.deepEqual(names, [
      "collect_project_context",
      "compare_documentation",
      "create_execution_plan",
      "generate_audit_report",
      "inspect_api_contracts",
      "inspect_repository",
      "run_project_checks",
      "verify_task_completion",
    ]);

    const inspectRes = await client.request("tools/call", {
      name: "inspect_repository",
      arguments: { repoRoot: FIXTURE },
    });
    assert.equal(inspectRes.result.isError, false);
    const parsedInspect = JSON.parse(inspectRes.result.content[0].text);
    assert.equal(parsedInspect.name, "sample-app");

    const syncRes = await client.request("tools/call", {
      name: "compare_documentation",
      arguments: { repoRoot: FIXTURE },
    });
    const parsedSync = JSON.parse(syncRes.result.content[0].text);
    assert.ok(parsedSync.discrepancyCount >= 3);

    const apiRes = await client.request("tools/call", {
      name: "inspect_api_contracts",
      arguments: { repoRoot: FIXTURE },
    });
    const parsedApi = JSON.parse(apiRes.result.content[0].text);
    assert.equal(parsedApi.inSync, false);

    // Invalid args return isError: true cleanly
    const badRes = await client.request("tools/call", {
      name: "inspect_repository",
      arguments: {},
    });
    assert.equal(badRes.result.isError, true);
  } finally {
    client.close();
  }
});
