---
name: omnitask-debug
description: "Reproduce an issue, inspect logs and execution paths, isolate the true root cause, apply the minimal reliable fix, add a regression test, and verify by reproducing the original scenario. Use for /omnitask/debug or bug-fixing requests."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: debug
  omnitask_command: /omnitask/debug
  omnitask_mode: mutating
  version: 1.0.0
---

# OmniTask: Debug (`/omnitask/debug`)

> **Execution Mode:** `mutating` | **Mutates Files:** `true`

## When to Activate

- User reports an error, crash, exception, failing test, or unexpected behavior and wants it diagnosed and fixed.
- User invokes /omnitask/debug.

## Expected Inputs

- Bug report, error message, stack trace, failing test, or reproduction steps.
- Optional logs or recent changes.

## Procedure

1. Understand the reported issue, expected behavior, actual behavior, and environment.
2. Reproduce the failure deterministically before making any code edits.
3. Inspect logs, stack traces, recent diffs, and relevant configuration.
4. Trace the execution path from entry point to failure site to isolate the true root cause (distinct from symptoms).
5. Evaluate possible fixes and choose the minimal, reliable, maintainable correction.
6. Implement the fix without unrelated refactoring or disabling checks/validation.
7. Add a targeted regression test that fails without the fix and passes with it.
8. Reproduce the original scenario and run affected regression tests.
9. Verify the fix using actual execution output and report root cause, fix, and verification evidence.

## Expected Outputs

- Clear distinction between symptoms and root cause.
- Minimal reliable code fix.
- Regression test covering the original failure.
- Verified execution output proving the original scenario now succeeds.

## Completion Criteria

- [ ] Original scenario was reproduced (or exact inability explained) and re-run after the fix.
- [ ] Root cause is explained with file and line evidence.
- [ ] Regression test passes and no unrelated regressions were introduced.

## Error Handling

- If the issue cannot be reproduced locally, list hypotheses, instrumentation needed, and mark status PARTIALLY COMPLETED or BLOCKED.
- Never mask bugs by swallowing exceptions, adding blind retries, or relaxing assertions.

## Quality & Safety Requirements

- Never claim a bug is fixed without actually verifying the fix.
- Keep the patch minimal and focused strictly on the root cause.

## Approval Gates

- Ask for explicit approval before: Modifying production infrastructure, live data, or reverting unrelated commits

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-debugger`
- `omnitask-test-engineer`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `run_project_checks`
- `verify_task_completion`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
