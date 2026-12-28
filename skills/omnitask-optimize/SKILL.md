---
name: omnitask-optimize
description: "Measure performance baselines, identify real bottlenecks (CPU, algorithmic complexity, memory, DB queries, I/O, network), implement targeted improvements, and verify with before/after benchmarks. Use for /omnitask/optimize."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: optimize
  omnitask_command: /omnitask/optimize
  omnitask_mode: mutating
  version: 1.0.0
---

# OmniTask: Optimize (`/omnitask/optimize`)

> **Execution Mode:** `mutating` | **Mutates Files:** `true`

## When to Activate

- User asks to speed up code, reduce memory/bundle size, fix slow queries, or eliminate bottlenecks.
- User invokes /omnitask/optimize.

## Expected Inputs

- Target code path, slow operation, resource metric, or benchmark command.
- Correctness constraints and target budget.

## Procedure

1. Define the exact metric to optimize (latency, throughput, memory, query count, bundle size) and correctness invariants.
2. Measure and record a reproducible baseline before editing code.
3. Analyze algorithmic complexity, memory allocations, DB queries/indexes, I/O batching, caching, and network overhead.
4. Prioritize the highest-impact bottleneck rather than micro-optimizing cold paths.
5. Implement a targeted, maintainable optimization without sacrificing correctness or security.
6. Run correctness/regression tests and re-run the same benchmark to capture after measurements.
7. Report exact before/after numbers, trade-offs, and keep changes only if measurably beneficial.

## Expected Outputs

- Bottleneck diagnosis backed by measurements or complexity analysis.
- Targeted optimization patch.
- Before/after benchmark comparison and regression test results.

## Completion Criteria

- [ ] Before and after measurements are reported honestly (or lack of benchmark environment noted explicitly).
- [ ] All regression tests still pass.
- [ ] No unsupported performance claims or fabricated percentages.

## Error Handling

- If a benchmark cannot be executed in the current environment, restrict changes to clear algorithmic/I/O fixes and explicitly state performance was not dynamically benchmarked.

## Quality & Safety Requirements

- Measure first; optimize the dominant bottleneck.
- Never cache stale sensitive data across tenant/user boundaries.

## Approval Gates

- Ask for explicit approval before: Running load tests against production or shared external services
- Ask for explicit approval before: Trading off correctness, durability, or security for speed

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-performance-analyst`
- `omnitask-builder`
- `omnitask-test-engineer`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `run_project_checks`
- `verify_task_completion`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
