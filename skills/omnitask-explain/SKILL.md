---
name: omnitask-explain
description: "Explain repository architecture, execution paths, modules, functions, design decisions, and dependencies using direct code evidence and optional diagrams. Read-only. Use for /omnitask/explain."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: explain
  omnitask_command: /omnitask/explain
  omnitask_mode: read-only
  version: 1.0.0
---

# OmniTask: Explain (`/omnitask/explain`)

> **Execution Mode:** `read-only` | **Mutates Files:** `false`

## When to Activate

- User asks how a codebase, feature, module, function, or data flow works.
- User invokes /omnitask/explain.

## Expected Inputs

- Question, symbol, module, file path, or flow to explain.
- Desired depth (high-level overview vs line-by-line trace).

## Procedure

1. Inspect repository entry points, directory structure, configs, and relevant source files.
2. Trace actual execution paths, data transformations, state changes, and error paths.
3. Identify key internal and external dependencies and module boundaries.
4. Explain why notable design choices appear to exist, separating verified evidence from inference.
5. Include clear ASCII or Mermaid diagrams when they clarify non-trivial architecture or flow.
6. Answer directly using exact file paths and symbol names grounded in the repository.

## Expected Outputs

- Evidence-backed explanation tailored to the requested depth.
- Referenced file paths, symbols, and dependency map.
- Optional Mermaid/ASCII architecture or sequence diagram.

## Completion Criteria

- [ ] Every claim cites actual files, functions, or configuration inspected.
- [ ] Uncertain design intent is explicitly labeled as inference rather than fact.
- [ ] No source files were modified.

## Error Handling

- If referenced symbols or files do not exist, state that directly and point to the closest real matches.

## Quality & Safety Requirements

- Keep explanations concise, structured, and easy to scan.
- Avoid hand-waving; trace real code paths.

## Approval Gates

- Ask for explicit approval before: Creating or modifying repository files

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-architect`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `collect_project_context`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
