---
name: omnitask-research
description: "Investigate technical problems, compare solutions using official documentation, evaluate trade-offs and compatibility, and recommend a concrete approach while clearly separating verified facts from assumptions. Use for /omnitask/research."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: research
  omnitask_command: /omnitask/research
  omnitask_mode: read-only
  version: 1.0.0
---

# OmniTask: Research (`/omnitask/research`)

> **Execution Mode:** `read-only` | **Mutates Files:** `false`

## When to Activate

- User asks to research a library, architecture pattern, protocol, tool, or technical trade-off.
- User invokes /omnitask/research.

## Expected Inputs

- Research question, constraints, and decision criteria.
- Optional repository context for compatibility checks.

## Procedure

1. Clarify the question, constraints (runtime, license, cost, compatibility, security), and decision deadline.
2. Inspect repository constraints (runtime version, dependencies, architecture) when relevant.
3. Consult official documentation and authoritative primary sources.
4. Compare viable options across capabilities, maintenance health, compatibility, cost, security, and operational complexity.
5. Clearly label verified facts (with sources) versus assumptions or unverified gaps.
6. Provide a concise recommendation tailored to the project's actual constraints.

## Expected Outputs

- Structured comparison table of evaluated options.
- Verified facts with citations separated from assumptions.
- Concrete recommendation and next steps.

## Completion Criteria

- [ ] Verified facts are distinguished from assumptions and unverified items.
- [ ] Compatibility with the target project constraints is evaluated.
- [ ] No source files were modified.

## Error Handling

- If network access or official docs are unavailable, state that limitation explicitly and do not fabricate citations or version details.

## Quality & Safety Requirements

- Prefer official specs and primary docs over blog posts.
- Highlight licensing, breaking changes, and operational costs honestly.

## Approval Gates

- Ask for explicit approval before: Installing packages or modifying repository code based on research findings

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-architect`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `collect_project_context`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
