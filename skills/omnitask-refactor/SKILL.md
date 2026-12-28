---
name: omnitask-refactor
description: "Reduce complexity and duplication while improving modularity, naming, and readability — strictly preserving intended behavior and verifying with regression tests. Use for /omnitask/refactor."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: refactor
  omnitask_command: /omnitask/refactor
  omnitask_mode: mutating
  version: 1.0.0
---

# OmniTask: Refactor (`/omnitask/refactor`)

> **Execution Mode:** `mutating` | **Mutates Files:** `true`

## When to Activate

- User asks to refactor, simplify, modularize, deduplicate, or clean up existing code without changing behavior.
- User invokes /omnitask/refactor.

## Expected Inputs

- Target files, modules, or architectural smells to improve.
- Constraints and public interfaces that must remain compatible.

## Procedure

1. Check git status and establish baseline behavior by running existing tests before editing.
2. Identify concrete complexity, duplication, coupling, naming, or readability issues.
3. Plan minimal, incremental structural improvements preserving external behavior.
4. Apply refactoring steps cleanly without mixing unrelated feature or bug-fix changes.
5. Run regression tests, build, lint, and type checks after refactoring.
6. Review the diff to verify behavior preservation and zero unintended contract changes.

## Expected Outputs

- Cleaner, more modular implementation with unchanged external behavior.
- Baseline and post-refactor test/check results.
- Summary of structural improvements made.

## Completion Criteria

- [ ] Intended external behavior and public contracts are preserved.
- [ ] Regression tests pass after the refactor (or gaps reported honestly).
- [ ] Diff is focused on structural improvement without unrelated behavior changes.

## Error Handling

- If no tests exist covering the target code, add characterization tests first (or notify the user before risky refactors).
- If a regression appears, isolate the offending step and restore intended behavior immediately.

## Quality & Safety Requirements

- Do not introduce speculative abstractions for single-use code.
- Keep changes incremental and easy to review.

## Approval Gates

- Ask for explicit approval before: Breaking public API signatures or changing persistent data schemas

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-architect`
- `omnitask-builder`
- `omnitask-independent-reviewer`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `run_project_checks`
- `verify_task_completion`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
