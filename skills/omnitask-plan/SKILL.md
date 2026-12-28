---
name: omnitask-plan
description: Analyze requirements and repository architecture to produce a dependency-ordered implementation plan with risks and measurable acceptance criteria. Read-only unless file creation is requested. Use for /omnitask/plan or requests to plan a new app or feature.
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: plan
  omnitask_command: /omnitask/plan
  omnitask_mode: read-only
  version: 1.0.0
---

# OmniTask: Plan (`/omnitask/plan`)

> **Execution Mode:** `read-only` | **Mutates Files:** `false`

## When to Activate

- User asks to plan a new application, feature, migration, or refactor before coding.
- User invokes /omnitask/plan or asks for an implementation plan with milestones.

## Expected Inputs

- Requirements, goals, constraints, and non-goals.
- Target repository path and optional .omnitask/ context files.

## Procedure

1. Clarify requirements, constraints, scope boundaries, and unknowns; state explicit assumptions if details are missing.
2. Inspect the repository layout, manifests, entry points, existing architecture, conventions, and git status.
3. Identify relevant existing modules, shared utilities, and technology choices to reuse.
4. Evaluate implementation alternatives with clear trade-offs (complexity, maintainability, performance, risk).
5. Identify internal and external dependencies, breaking changes, risks, and edge cases.
6. Break work into small, ordered, actionable tasks with explicit dependencies and priority order.
7. Define concrete, measurable acceptance criteria and a verification strategy for every milestone.
8. Present the plan inline (or save to .omnitask/plans/plan-<id>.md if requested or persistent state is active) without modifying source files.

## Expected Outputs

- Architecture context summary grounded in repository files.
- Evaluated alternatives with recommended approach and rationale.
- Ordered task breakdown with dependencies, priorities, risks, and measurable acceptance criteria.
- Validation and rollout checklist.

## Completion Criteria

- [ ] Every major requirement maps to at least one ordered task and acceptance criterion.
- [ ] Dependencies, risks, and edge cases are documented with repository evidence.
- [ ] No source files were modified.

## Error Handling

- If requirements are ambiguous on high-impact decisions, ask targeted clarifying questions before locking the plan.
- If the repository is empty or inaccessible, document exact assumptions and propose a greenfield baseline.

## Quality & Safety Requirements

- Cite actual file paths and modules rather than generic templates.
- Avoid over-engineering; prefer the smallest architecture that satisfies requirements.
- Keep planning strictly read-only unless the user explicitly asks to write plan files.

## Approval Gates

- Ask for explicit approval before: Creating or overwriting plan files outside .omnitask/plans/ when not requested

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-architect`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `collect_project_context`
- `create_execution_plan`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
