import {
  buildCompactRulesMarkdown,
  buildAgentPromptBody,
  buildOrchestratorAgent,
  buildSafetyHookScript,
  getSkillFiles,
  getMcpServerEntry,
  buildFrontmatter,
} from "../shared.js";

export function buildClaudeCodeAdapter(core, options = {}) {
  const { includeMcp = true, mcpServerPath } = options;
  const files = [];

  const manifest = {
    name: "omnitask",
    version: core.version,
    description: "Universal AI software engineering framework with 14 workflows, 8 specialized subagents, safety hooks, and optional deterministic MCP tools.",
    author: { name: "OmniTask Contributors" },
    homepage: "https://github.com/Darsh-Rustagi/omnitask",
    repository: "https://github.com/Darsh-Rustagi/omnitask",
    license: "MIT",
  };
  files.push({
    relPath: ".claude-plugin/plugin.json",
    content: `${JSON.stringify(manifest, null, 2)}\n`,
  });

  const invocationNotes =
    "Claude Code exposes OmniTask workflows as skills (`omnitask-plan` .. `omnitask-explain`, invocable via `/omnitask:omnitask-plan` inside the plugin or `/omnitask-plan` standalone) and natural language. `omnitask-deploy` sets `disable-model-invocation: true` so deployments only run when explicitly invoked.";

  for (const s of getSkillFiles(core, { claudeDisableModelInvocation: true })) {
    files.push({ relPath: s.relPath, content: s.content });
  }

  const orchestrator = buildOrchestratorAgent(core);
  files.push({
    relPath: "agents/omnitask.md",
    content: buildFrontmatter(
      {
        name: orchestrator.name,
        description: orchestrator.description,
      },
      orchestrator.body,
    ),
  });

  for (const agent of core.agents) {
    const meta = {
      name: agent.name,
      description: agent.description,
    };
    if (agent.readOnly) {
      meta.disallowedTools = ["Edit", "Write"];
    }
    files.push({
      relPath: `agents/${agent.name}.md`,
      content: buildFrontmatter(meta, buildAgentPromptBody(agent)),
    });
  }

  files.push({
    relPath: "hooks/safety-gate.mjs",
    content: buildSafetyHookScript("claude-code"),
    executable: true,
  });

  const hooksJson = {
    hooks: {
      PreToolUse: [
        {
          matcher: "Bash",
          hooks: [
            {
              type: "command",
              command: "node ${CLAUDE_PLUGIN_ROOT}/hooks/safety-gate.mjs",
              timeout: 10,
            },
          ],
        },
      ],
    },
  };
  files.push({
    relPath: "hooks/hooks.json",
    content: `${JSON.stringify(hooksJson, null, 2)}\n`,
  });

  if (includeMcp) {
    const entry = getMcpServerEntry({ mcpServerPath });
    files.push({
      relPath: ".mcp.json",
      content: `${JSON.stringify({ mcpServers: { "omnitask-mcp": entry } }, null, 2)}\n`,
    });
  }

  files.push({
    relPath: "CLAUDE.md",
    content: buildCompactRulesMarkdown(core, invocationNotes),
  });

  return {
    platform: "claude-code",
    displayName: "Claude Code",
    format: "native-plugin",
    invocation: "Skills (/omnitask:omnitask-<workflow> or /omnitask-<workflow>) + natural language",
    invocationNotes,
    files,
  };
}
