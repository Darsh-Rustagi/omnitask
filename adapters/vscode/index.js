import {
  buildCompactRulesMarkdown,
  buildAgentPromptBody,
  buildOrchestratorAgent,
  buildCommandPromptBody,
  getSkillFiles,
  getMcpServerEntry,
  buildFrontmatter,
} from "../shared.js";

export function buildVsCodeAdapter(core, options = {}) {
  const { includeMcp = true, mcpServerPath } = options;
  const files = [];

  const invocationNotes =
    "VS Code / GitHub Copilot loads OmniTask via `.github/copilot-instructions.md`, `.github/prompts/omnitask-*.prompt.md` (`/omnitask-<workflow>`), `.github/agents/omnitask*.agent.md`, and `.github/skills/omnitask-*/SKILL.md`. MCP configuration is written to workspace `.mcp.json` using the `mcpServers` schema.";

  files.push({
    relPath: ".github/copilot-instructions.md",
    content: buildCompactRulesMarkdown(core, invocationNotes),
  });

  for (const s of getSkillFiles(core)) {
    files.push({ relPath: `.github/${s.relPath}`, content: s.content });
  }

  for (const wf of core.workflows) {
    files.push({
      relPath: `.github/prompts/omnitask-${wf.id}.prompt.md`,
      content: buildFrontmatter(
        {
          name: `omnitask-${wf.id}`,
          description: wf.summary.slice(0, 220),
          "argument-hint": `<${wf.id} request>`,
          agent: wf.mutatesFiles ? "agent" : "ask",
        },
        buildCommandPromptBody(wf),
      ),
    });
  }

  const orchestrator = buildOrchestratorAgent(core);
  files.push({
    relPath: ".github/agents/omnitask.agent.md",
    content: buildFrontmatter(
      {
        name: "OmniTask",
        description: orchestrator.description,
      },
      orchestrator.body,
    ),
  });

  for (const agent of core.agents) {
    files.push({
      relPath: `.github/agents/${agent.name}.agent.md`,
      content: buildFrontmatter(
        {
          name: agent.name,
          description: agent.description,
          tools: agent.readOnly ? ["search", "read"] : ["search", "read", "edit"],
        },
        buildAgentPromptBody(agent),
      ),
    });
  }

  if (includeMcp) {
    const entry = getMcpServerEntry({ mcpServerPath });
    files.push({
      relPath: ".mcp.json",
      content: `${JSON.stringify({ mcpServers: { "omnitask-mcp": { type: "stdio", ...entry } } }, null, 2)}\n`,
    });
  }

  return {
    platform: "vscode",
    displayName: "VS Code / GitHub Copilot",
    format: "github-copilot",
    invocation: "Prompt files (/omnitask-<workflow>) + custom agents + skills",
    invocationNotes,
    files,
  };
}
