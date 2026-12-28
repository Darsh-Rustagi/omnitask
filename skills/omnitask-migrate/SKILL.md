---
name: omnitask-migrate
description: "Plan, implement, validate, and verify framework, runtime, dependency, API, or database migrations with breaking-change analysis, compatibility strategy, and tested rollback procedures. Use for /omnitask/migrate."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: migrate
  omnitask_command: /omnitask/migrate
  omnitask_mode: mutating
  version: 1.0.0
---

# OmniTask: Migrate (`/omnitask/migrate`)

> **Execution Mode:** `mutating` | **Mutates Files:** `true`

## When to Activate

- User asks to upgrade a framework/runtime, migrate databases or schemas, replace a library, or transition API versions.
- User invokes /omnitask/migrate.

## Expected Inputs

- Source system/version and target system/version.
- Compatibility, downtime, and rollback requirements.

## Procedure

1. Inspect the existing system, versions, dependencies, configs, schemas, and test suite.
2. Identify every breaking change, deprecation, data transformation, and compatibility boundary.
3. Design a staged migration strategy (prefer expand-and-contract for schemas/APIs) with an explicit rollback plan.
4. Create migration steps, scripts, or codemods with safety checks and idempotency where feasible.
5. Execute the migration on code/local fixtures and validate data integrity and tests.
6. Test rollback steps on an isolated copy/fixture (never production data without approval).
7. Document remaining cutover steps, verification checks, and rollback instructions.

## Expected Outputs

- Breaking-change matrix and staged migration plan.
- Migration scripts/code updates and validation results.
- Tested rollback procedure (or explicit blocker if untestable locally).

## Completion Criteria

- [ ] Breaking changes and compatibility risks are explicitly mapped.
- [ ] Post-migration checks/tests were executed and reported honestly.
- [ ] Rollback procedure is documented and tested where possible.

## Error Handling

- Never execute irreversible data migrations without explicit user approval and backup verification.
- Stop and report NEEDS APPROVAL before any live database or production cutover.

## Quality & Safety Requirements

- Prefer reversible, idempotent, zero-downtime migration patterns.
- Verify both forward migration and rollback assumptions.

## Approval Gates

- Ask for explicit approval before: Running destructive or irreversible database migrations against real data
- Ask for explicit approval before: Executing production cutovers or dropping legacy columns/tables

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
