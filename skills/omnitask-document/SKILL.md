---
name: omnitask-document
description: "Generate or update README, API, architecture, developer, database, setup, configuration, deployment, changelog, and code documentation strictly grounded in actual implementation. Use for /omnitask/document."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: document
  omnitask_command: /omnitask/document
  omnitask_mode: mutating
  version: 1.0.0
---

# OmniTask: Document (`/omnitask/document`)

> **Execution Mode:** `mutating` | **Mutates Files:** `true`

## When to Activate

- User asks to write, update, or generate READMEs, API docs, architecture guides, setup instructions, changelogs, or code docs.
- User invokes /omnitask/document.

## Expected Inputs

- Target documentation type(s) and scope.
- Repository path and existing docs.

## Procedure

1. Inspect actual source code, CLI entrypoints, routes/schemas, configs, environment variables, migrations, and scripts.
2. Check existing documentation files to preserve voice, structure, and valid user-authored content.
3. Verify every command, flag, endpoint, config option, and env var directly against source before writing.
4. Draft or update clear, concise documentation (README, API, architecture, setup, config reference, deployment, changelog, or inline docs).
5. Add copy-pasteable examples using realistic non-secret placeholders.
6. Verify internal links, relative paths, and referenced commands exist in the repository.

## Expected Outputs

- Created or updated documentation files reflecting the actual implementation.
- Summary of changes and any gaps or unverified claims flagged.

## Completion Criteria

- [ ] Every documented command, flag, API contract, env var, and path matches actual repository files.
- [ ] No placeholder secrets or fabricated feature claims.
- [ ] Existing user documentation was preserved where valid.

## Error Handling

- If code and existing docs contradict each other, do not silently overwrite the docs — switch to sync analysis and request authorization.

## Quality & Safety Requirements

- Prefer crisp tables, concrete examples, and accurate cross-links over filler prose.
- Document known limitations honestly.

## Approval Gates

- Ask for explicit approval before: Overwriting substantial existing user-authored documentation with conflicting content

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-documentation-engineer`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `compare_documentation`
- `inspect_api_contracts`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
