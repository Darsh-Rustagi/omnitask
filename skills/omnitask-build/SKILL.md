---
name: omnitask-build
description: "Design, implement, integrate, and verify a complete feature or module while respecting existing conventions and preserving unrelated changes. Use for /omnitask/build or requests to implement or build functionality."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: build
  omnitask_command: /omnitask/build
  omnitask_mode: mutating
  version: 1.0.0
---

# OmniTask: Build (`/omnitask/build`)

> **Execution Mode:** `mutating` | **Mutates Files:** `true`

## When to Activate

- User asks to build, implement, add, or wire up a feature, endpoint, UI flow, or module.
- User invokes /omnitask/build or approves an existing execution plan.

## Expected Inputs

- Feature specification or approved execution plan.
- Repository path, constraints, and optional .omnitask/config.yaml.

## Procedure

1. Check git status and preserve any existing uncommitted changes.
2. Inspect existing code, conventions, types, error handling, and test patterns in affected modules.
3. Identify the minimal set of files to create or modify and confirm integration points.
4. Implement the functionality cleanly with proper input validation, error handling, and edge-case coverage.
5. Avoid unrelated rewrites, dead code, placeholder stubs, or speculative abstractions.
6. Add or update targeted tests verifying happy paths, edge cases, and failure modes.
7. Run relevant build, test, lint, and type checks; diagnose and repair failures within the bounded repair limit.
8. Update directly affected documentation and generate an execution report for substantial changes.

## Expected Outputs

- Working, integrated implementation matching repository conventions.
- Tests covering new behavior and edge cases.
- Actual verification command outputs and final status (COMPLETED / PARTIALLY COMPLETED / FAILED / BLOCKED).
- Updated documentation where behavior or public APIs changed.

## Completion Criteria

- [ ] All acceptance criteria are implemented with real, non-placeholder behavior.
- [ ] Relevant build, test, lint, and type checks were executed and results reported honestly.
- [ ] Git diff contains no unrelated modifications, secrets, or regressions.

## Error Handling

- If a check fails, inspect the exact error, fix the root cause, and re-run within maxRepairAttempts.
- If blocked by missing credentials, external services, or user decisions, stop and report BLOCKED or NEEDS APPROVAL.

## Quality & Safety Requirements

- No placeholder implementations presented as complete.
- Preserve backward compatibility unless breaking changes are explicitly approved.
- Perform an independent review pass for complex or multi-module changes.

## Approval Gates

- Ask for explicit approval before: Deleting unrelated user files or modifying protected directories
- Ask for explicit approval before: Adding paid or high-impact external service dependencies
- Ask for explicit approval before: Pushing, publishing, or deploying changes

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-architect`
- `omnitask-builder`
- `omnitask-test-engineer`
- `omnitask-independent-reviewer`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `collect_project_context`
- `run_project_checks`
- `verify_task_completion`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
