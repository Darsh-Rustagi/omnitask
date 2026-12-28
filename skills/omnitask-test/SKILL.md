---
name: omnitask-test
description: "Discover existing test frameworks, identify coverage gaps, write high-signal unit/integration/E2E tests, run them, investigate failures, and report real results and coverage. Use for /omnitask/test or requests to add or run tests."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: test
  omnitask_command: /omnitask/test
  omnitask_mode: mutating
  version: 1.0.0
---

# OmniTask: Test (`/omnitask/test`)

> **Execution Mode:** `mutating` | **Mutates Files:** `true`

## When to Activate

- User asks to generate tests, increase coverage, run test suites, or verify edge cases.
- User invokes /omnitask/test.

## Expected Inputs

- Target modules, changed files, or entire repository.
- Optional test type focus (unit, integration, e2e) and coverage targets.

## Procedure

1. Discover existing test frameworks, scripts, fixtures, helpers, and CI test commands.
2. Inspect existing test suites to understand conventions and identify missing coverage (edge cases, error paths, boundaries).
3. Design focused, deterministic, isolated tests for missing or newly changed behavior.
4. Implement unit, integration, and E2E tests (where supported) without weakening production code.
5. Execute the relevant test suites and capture exact commands, exit codes, pass/fail counts, and coverage if measurable.
6. Investigate any test failures to distinguish real bugs from faulty test assumptions.
7. Report exact results, coverage numbers (only if actually measured), and remaining untested gaps.

## Expected Outputs

- Added or updated test files matching repository conventions.
- Actual test execution results with exact counts and exit codes.
- Measured coverage summary (when supported by tooling) and noted gaps.

## Completion Criteria

- [ ] Test suites were actually executed (or exact blocker reported honestly).
- [ ] New tests cover happy paths, boundary conditions, and failure scenarios.
- [ ] No skipped or weakened tests hiding real failures.

## Error Handling

- If tests fail due to a real bug in source code, report the defect clearly (do not hide it) and only fix source code if authorized.
- If an environment limitation blocks E2E tests (e.g., missing browser/DB), mark them BLOCKED/NOT TESTED and explain why.

## Quality & Safety Requirements

- Never claim tests passed if they were not executed.
- Prefer deterministic assertions over arbitrary sleeps or external network dependencies.

## Approval Gates

- Ask for explicit approval before: Running tests that mutate external databases, live services, or production resources

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-test-engineer`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `run_project_checks`
- `verify_task_completion`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
