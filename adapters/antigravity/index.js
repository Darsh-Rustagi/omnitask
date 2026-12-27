import {
  buildCompactRulesMarkdown,
  buildAgentPromptBody,
  buildOrchestratorAgent,
  buildSafetyHookScript,
  getSkillFiles,
  getMcpServerEntry,
  buildFrontmatter,
} from "../shared.js";

const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <rect x="14" y="14" width="100" height="100" rx="22" fill="#18181b" stroke="#6366f1" stroke-width="6"/>
  <circle cx="64" cy="64" r="26" fill="none" stroke="#a5b4fc" stroke-width="8"/>
  <path d="M64 26v14M64 88v14M26 64h14M88 64h14" stroke="#6366f1" stroke-width="8" stroke-linecap="round"/>
</svg>
`;

export function buildAntigravityAdapter(core, options = {}) {
  const { includeMcp = true, mcpServerPath } = options;
  const files = [];

  const manifest = {
    name: "omnitask",
    displayName: "OmniTask",
    version: core.version,
    description: "Universal AI software engineering framework with 14 workflows, 8 specialized subagents, safety hooks, and optional deterministic MCP tools.",
    logo: "assets/logo.svg",
    author: { name: "OmniTask Contributors" },
    homepage: "https://github.com/Darsh-Rustagi/omnitask",
    repository: { type: "git", url: "https://github.com/Darsh-Rustagi/omnitask.git" },
    suggestedPrompts: [
      "OmniTask, audit this repository for security, reliability, and performance issues",
      "OmniTask, plan a new feature with milestones and acceptance criteria",
      "OmniTask, compare the implementation with the documentation and report discrepancies",
    ],
  };

  files.push({ relPath: "plugin.json", content: `${JSON.stringify(manifest, null, 2)}\n` });
  files.push({ relPath: "assets/logo.svg", content: LOGO_SVG });
  files.push({
    relPath: "README.md",
    content: "# OmniTask Plugin for Google Antigravity\n\nProvides 14 universal workflows as skills (`omnitask-*`), 8 specialized subagents, safety hooks, always-on orchestrator rules, and the optional `omnitask-mcp` server.\n\nInvoke with natural language (e.g., \"OmniTask, audit this repository\") or by referencing any `omnitask-<workflow>` skill.\n",
  });

  const invocationNotes =
    "Antigravity loads OmniTask as a native plugin bundling skills (`omnitask-plan` .. `omnitask-explain`), subagents, rules, hooks, and MCP. Natural-language requests route automatically through `rules/AGENTS.md` and progressive skill disclosure; `/omnitask/<workflow>` nested slash commands are NOT natively supported by Antigravity and are mapped to `omnitask-<workflow>` skills.";

  files.push({
    relPath: "rules/AGENTS.md",
    content: buildCompactRulesMarkdown(core, invocationNotes),
  });

  for (const s of getSkillFiles(core)) {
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
    files.push({
      relPath: `agents/${agent.name}.md`,
      content: buildFrontmatter(
        {
          name: agent.name,
          description: agent.description,
        },
        buildAgentPromptBody(agent),
      ),
    });
  }

  files.push({
    relPath: "hooks/safety-gate.mjs",
    content: buildSafetyHookScript("antigravity"),
    executable: true,
  });

  // Native Antigravity plugins MUST place hooks.json at the plugin root.
  const hooksJson = {
    "omnitask-safety-gate": {
      PreToolUse: [
        {
          matcher: "run_command",
          hooks: [
            {
              type: "command",
              command: "node ./hooks/safety-gate.mjs",
              timeout: 10,
            },
          ],
        },
      ],
    },
  };
  files.push({ relPath: "hooks.json", content: `${JSON.stringify(hooksJson, null, 2)}\n` });

  if (includeMcp) {
    const entry = getMcpServerEntry({ mcpServerPath });
    files.push({
      relPath: "mcp_config.json",
      content: `${JSON.stringify({ mcpServers: { "omnitask-mcp": entry } }, null, 2)}\n`,
    });
  }

  return {
    platform: "antigravity",
    displayName: "Google Antigravity",
    format: "native-plugin",
    invocation: "Natural language + skills (omnitask-plan .. omnitask-explain)",
    invocationNotes,
    files,
  };
}
