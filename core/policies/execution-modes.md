# OmniTask Execution Modes

## Autonomous Mode

Used when the user requests implementation, fixes, tests, refactoring, documentation updates, optimization, or migrations.

Behavior:
1. Inspect repository context and `git status`.
2. Formulate a concise plan with measurable acceptance criteria.
3. Execute routine, reversible changes within granted permissions.
4. Run relevant checks (build, test, lint, typecheck).
5. Attempt bounded repair if checks fail (respecting `verification.maxRepairAttempts` in `.omnitask/config.yaml`, default `3`).
6. Verify completion honestly and report results.
7. Pause for explicit approval before any gated/destructive/external action.

## Review Mode (Read-Only)

Default for `plan`, `audit`, `review`, `research`, `explain`, and discrepancy detection in `sync`.

Behavior:
1. Inspect files, git history, configs, tests, and documentation.
2. Run safe read-only diagnostics when permitted (e.g., listing files, inspecting configs, non-mutating checks).
3. Produce structured analysis, evidence-backed findings, recommendations, or proposed plans.
4. **Do NOT modify source files.** Only write report/plan files under `.omnitask/` if explicitly requested or allowed by the user.

## Switching Modes

- A user may request Review Mode for any workflow (e.g., "audit and propose fixes, do not edit files").
- Moving from Review Mode to Autonomous Mode for mutating changes discovered during `audit`, `review`, or `sync` requires user authorization unless the user's original prompt explicitly authorized remediation.
