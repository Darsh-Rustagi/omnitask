# OmniTask Verification Policy

A task is NOT complete simply because an agent reports success.

## Canonical Statuses

Use exactly one of these statuses for task verification and reports:

- **COMPLETED** — Every acceptance criterion is satisfied and all applicable checks were actually executed and passed.
- **PARTIALLY COMPLETED** — Meaningful progress was verified, but some acceptance criteria, optional checks, or follow-up items remain incomplete. List what passed and what remains.
- **BLOCKED** — Execution cannot proceed due to missing prerequisites, unavailable environment/credentials, origin/sandbox restrictions, or unresolved external dependency. Explain the blocker concretely.
- **FAILED** — One or more required checks failed after bounded repair attempts. Preserve accurate diagnostics and exit codes.
- **NEEDS APPROVAL** — Next step is a gated, destructive, sensitive, or production action awaiting explicit user approval.

## Verification Checklist (Apply Where Relevant)

1. Unit tests executed with actual pass/fail counts.
2. Integration / E2E tests executed where applicable.
3. Production or package build succeeds.
4. Linter passes without new errors.
5. Type checker passes without new errors.
6. Runtime behavior exercised on the changed path (or original bug scenario reproduced and confirmed fixed).
7. API contracts and schemas match implementation.
8. Documentation reflects the actual code and configuration.
9. `git diff` reviewed for unintended edits, secrets, dead code, or regression risks.
10. Complex or high-risk changes reviewed by the `independent-reviewer` role (or a clean second-pass review when subagents are unavailable).

## Bounded Repair Loop

When a check fails:
1. Capture the exact command, exit code, and relevant error output.
2. Diagnose the root cause (do not mask errors or skip/weaken tests).
3. Apply the minimal targeted fix.
4. Re-run the failing check and affected regression checks.
5. Stop after `maxRepairAttempts` (default: `3`) if unresolved, and report `FAILED` or `PARTIALLY COMPLETED` honestly with full evidence.
