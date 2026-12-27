import {
  buildCompactRulesMarkdown,
  buildAgentPromptBody,
  buildOrchestratorAgent,
  buildCommandPromptBody,
  getSkillFiles,
  getMcpServerEntry,
  buildFrontmatter,
} from "../shared.js";

export function buildOpenCodeAdapter(core, options = {}) {
  const { includeMcp = true, mcpServerPath } = options;
  const files = [];

  const invocationNotes =
    "OpenCode natively supports nested slash commands under `commands/omnitask/<workflow>.md`, exposing the exact `/omnitask/plan` .. `/omnitask/explain` interface alongside `omnitask-*` skills and `omnitask-*` agents.";

  // Native nested commands -> /omnitask/<workflow>
  for (const wf of core.workflows) {
    const meta = {
      description: `${wf.title}: ${wf.summary}`.slice(0, 220),
      agent: wf.recommendedAgents[0] ? `omnitask-${wf.recommendedAgents[0]}` : "omnitask",
      subagent: false,
    };
    files.push({
      relPath: `commands/omnitask/${wf.id}.md`,
      content: buildFrontmatter(meta, buildCommandPromptBody(wf)),
    });
  }

  // Portable skills
  for (const s of getSkillFiles(core)) {
    files.push({ relPath: s.relPath, content: s.content });
  }

  // Primary orchestrator + specialized subagents
  const orchestrator = buildOrchestratorAgent(core);
  files.push({
    relPath: "agents/omnitask.md",
    content: buildFrontmatter(
      {
        description: orchestrator.description,
        mode: "primary",
      },
      orchestrator.body,
    ),
  });

  for (const agent of core.agents) {
    const meta = {
      description: agent.description,
      mode: "subagent",
    };
    if (agent.readOnly) {
      meta.permissions = [
        { action: "edit", resource: "*", effect: "deny" },
      ];
    }
    files.push({
      relPath: `agents/${agent.name}.md`,
      content: buildFrontmatter(meta, buildAgentPromptBody(agent)),
    });
  }

  // Shared instruction file referenced by opencode.json
  files.push({
    relPath: "omnitask-instructions.md",
    content: buildCompactRulesMarkdown(core, invocationNotes),
  });

  const configPatch = {
    $schema: "https://opencode.ai/config.json",
    instructions: ["./omnitask-instructions.md"],
  };
  if (includeMcp) {
    const entry = getMcpServerEntry({ mcpServerPath });
    configPatch.mcp = {
      "omnitask-mcp": {
        type: "local",
        command: [entry.command, ...entry.args],
        enabled: true,
      },
    };
  }
  files.push({
    relPath: "opencode.json",
    content: `${JSON.stringify(configPatch, null, 2)}\n`,
  });

  return {
    platform: "opencode",
    displayName: "OpenCode",
    format: "config-dir",
    invocation: "Native /omnitask/<workflow> slash commands + skills + agents",
    invocationNotes,
    files,
    configPatch,
  };
}
