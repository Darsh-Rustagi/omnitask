#!/usr/bin/env node
/**
 * OmniTask Stdio MCP Server (JSON-RPC 2.0, zero external dependencies).
 * Supports newline-delimited JSON messages per MCP stdio transport (2025-03-26).
 */
import readline from "node:readline";
import { getPackageVersion } from "../engine/core-loader.js";
import { MCP_TOOLS, callMcpTool } from "./tools.js";

const SUPPORTED_PROTOCOL_VERSION = "2025-03-26";

function send(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

function handleMessage(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return;
  }
  const { id, method, params } = msg;

  // Notifications have no id and expect no response.
  if (id === undefined || id === null) {
    return;
  }

  try {
    switch (method) {
      case "initialize": {
        send({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: params?.protocolVersion ?? SUPPORTED_PROTOCOL_VERSION,
            capabilities: {
              tools: { listChanged: false },
            },
            serverInfo: {
              name: "omnitask-mcp",
              version: getPackageVersion(),
            },
          },
        });
        return;
      }
      case "ping": {
        send({ jsonrpc: "2.0", id, result: {} });
        return;
      }
      case "tools/list": {
        send({
          jsonrpc: "2.0",
          id,
          result: {
            tools: MCP_TOOLS.map(({ name, description, inputSchema }) => ({
              name,
              description,
              inputSchema,
            })),
          },
        });
        return;
      }
      case "tools/call": {
        const toolName = params?.name;
        const toolArgs = params?.arguments ?? {};
        try {
          const data = callMcpTool(toolName, toolArgs);
          send({
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
              isError: false,
            },
          });
        } catch (err) {
          send({
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: `Error: ${err.message}` }],
              isError: true,
            },
          });
        }
        return;
      }
      default: {
        send({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Method not found: ${method}` },
        });
      }
    }
  } catch (err) {
    send({
      jsonrpc: "2.0",
      id,
      error: { code: -32603, message: err.message || "Internal error" },
    });
  }
}

export function startServer() {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed);
      handleMessage(parsed);
    } catch (err) {
      send({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: `Parse error: ${err.message}` },
      });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
