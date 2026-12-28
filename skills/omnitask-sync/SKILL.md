---
name: omnitask-sync
description: "Detect inconsistencies between code, docs, API specs, DB schemas, env vars, config/deployment files, tests, and architecture decisions. Produces a discrepancy report, source-of-truth recommendation, and reconciliation plan without silently overwriting conflicts. Use for /omnitask/sync."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: sync
  omnitask_command: /omnitask/sync
  omnitask_mode: read-only
  version: 1.0.0
---

# OmniTask: Sync (`/omnitask/sync`)

> **Execution Mode:** `read-only` | **Mutates Files:** `false`

## When to Activate

- User asks to compare code with documentation, specs, schemas, env vars, or configs and synchronize them.
- User invokes /omnitask/sync.

## Expected Inputs

- Repository path (and optional additional accessible repositories).
- Optional comparison targets (docs, OpenAPI/specs, DB schemas, env examples, tests, ADRs).

## Procedure

1. Inventory code entrypoints, routes/APIs, env var references, config schemas, DB models/migrations, tests, deployment manifests, ADRs, and documentation files.
2. Compare code vs documentation (commands, flags, modules, behavior, setup steps).
3. Compare API implementations vs OpenAPI/API specifications.
4. Compare database schemas/migrations vs application models and types.
5. Compare environment variables used in code vs .env.example and configuration docs.
6. Compare configuration/deployment files vs documented infrastructure and runtime requirements.
7. Compare test assertions/names vs actual implementation and ADRs vs current architecture.
8. Produce a structured discrepancy report classifying each conflict, citing both sides with exact file paths, recommending a source of truth, and providing an ordered reconciliation plan.
9. Do NOT automatically overwrite conflicting files until authorized by the user.

## Expected Outputs

- Discrepancy report listing every verified mismatch with exact file/line references.
- Recommended source of truth per conflict with rationale.
- Actionable reconciliation plan (and applied edits only if explicitly authorized).

## Completion Criteria

- [ ] All relevant synchronization surfaces were inspected and mismatches cited with evidence.
- [ ] Every conflict includes a recommended source of truth and reconciliation action.
- [ ] No conflicting file was silently overwritten.

## Error Handling

- If a secondary repository or external spec is inaccessible, state the limitation explicitly rather than guessing.

## Quality & Safety Requirements

- Distinguish true contradictions from harmless wording differences.
- Prioritize runtime/contract mismatches (env vars, APIs, DB schemas, setup commands) over minor prose drift.

## Approval Gates

- Ask for explicit approval before: Applying reconciliation edits that overwrite conflicting documentation, specs, or code

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-documentation-engineer`
- `omnitask-architect`
- `omnitask-independent-reviewer`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `compare_documentation`
- `inspect_api_contracts`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
