import {
  buildCompactRulesMarkdown,
  getSkillFiles,
  getMcpServerEntry,
} from "../shared.js";

export function buildCodexAdapter(core, options = {}) {
  const { includeMcp = true, mcpServerPath } = options;
  const files = [];

  const manifest = {
    name: "omnitask",
    version: core.version,
    description: "Universal AI software engineering framework with 14 portable workflows and optional deterministic MCP tools.",
    skills: "./skills/",
    ...(includeMcp ? { mcpServers: "./.mcp.json" } : {}),
  };

  files.push({
    relPath: ".codex-plugin/plugin.json",
    content: `${JSON.stringify(manifest, null, 2)}\n`,
  });

  const invocationNotes =
    "OpenAI Codex loads OmniTask workflows from `skills/omnitask-*/SKILL.md` (auto-discovered or invoked via `$omnitask-<workflow>`) and always-on instructions from `AGENTS.md`. Codex does not natively define custom `/omnitask/<workflow>` slash commands or custom subagent markdown files like Claude/OpenCode; roles are executed sequentially via the orchestrator instructions.";

  files.push({
    relPath: "AGENTS.md",
    content: buildCompactRulesMarkdown(core, invocationNotes),
  });

  for (const s of getSkillFiles(core)) {
    files.push({ relPath: s.relPath, content: s.content });
  }

  if (includeMcp) {
    const entry = getMcpServerEntry({ mcpServerPath });
    files.push({
      relPath: ".mcp.json",
      content: `${JSON.stringify({ mcpServers: { "omnitask-mcp": entry } }, null, 2)}\n`,
    });
  }

  const entry = getMcpServerEntry({ mcpServerPath });
  const tomlArgs = entry.args.map((a) => JSON.stringify(a)).join(", ");
  const tomlBlock = includeMcp
    ? `[mcp_servers.omnitask_mcp]\ncommand = ${JSON.stringify(entry.command)}\nargs = [${tomlArgs}]\n`
    : "";

  return {
    platform: "codex",
    displayName: "OpenAI Codex",
    format: "native-plugin",
    invocation: "Skills ($omnitask-<workflow>) + AGENTS.md natural language",
    invocationNotes,
    files,
    tomlBlock,
  };
}
