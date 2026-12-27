import {
  buildCompactRulesMarkdown,
  buildAgentPromptBody,
  buildCommandPromptBody,
  getSkillFiles,
  getMcpServerEntry,
  buildFrontmatter,
} from "../shared.js";

export function buildCursorAdapter(core, options = {}) {
  const { includeMcp = true, mcpServerPath } = options;
  const files = [];

  const invocationNotes =
    "Cursor loads OmniTask via `.cursor/rules/omnitask.mdc` (alwaysApply), `.cursor/skills/omnitask-*/SKILL.md`, `.cursor/commands/omnitask-*.md` (`/omnitask-<workflow>`), and `.cursor/agents/omnitask-*.md`. Nested `/omnitask/<workflow>` slash namespaces are flattened to `/omnitask-<workflow>`.";

  files.push({
    relPath: "rules/omnitask.mdc",
    content: buildFrontmatter(
      {
        description: "OmniTask universal software engineering orchestrator and safety guardrails",
        alwaysApply: true,
      },
      buildCompactRulesMarkdown(core, invocationNotes),
    ),
  });

  for (const s of getSkillFiles(core)) {
    files.push({ relPath: s.relPath, content: s.content });
  }

  for (const wf of core.workflows) {
    files.push({
      relPath: `commands/omnitask-${wf.id}.md`,
      content: buildCommandPromptBody(wf),
    });
  }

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

  if (includeMcp) {
    const entry = getMcpServerEntry({ mcpServerPath });
    files.push({
      relPath: "mcp.json",
      content: `${JSON.stringify({ mcpServers: { "omnitask-mcp": entry } }, null, 2)}\n`,
    });
  }

  return {
    platform: "cursor",
    displayName: "Cursor",
    format: "cursor-dir",
    invocation: "Commands (/omnitask-<workflow>) + skills + rules",
    invocationNotes,
    files,
  };
}
