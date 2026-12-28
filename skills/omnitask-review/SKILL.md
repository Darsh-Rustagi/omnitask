---
name: omnitask-review
description: "Perform an independent, read-only code or pull-request review focused on logic errors, correctness, edge cases, security, performance, API compatibility, maintainability, regression risks, and test quality. Use for /omnitask/review."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: review
  omnitask_command: /omnitask/review
  omnitask_mode: read-only
  version: 1.0.0
---

# OmniTask: Review (`/omnitask/review`)

> **Execution Mode:** `read-only` | **Mutates Files:** `false`

## When to Activate

- User asks to review a pull request, diff, commit, branch, or specific module.
- User invokes /omnitask/review.

## Expected Inputs

- Git diff, branch comparison, PR patch, or target files.
- Optional context or acceptance criteria.

## Procedure

1. Inspect the actual diff and surrounding callers/callees rather than isolated snippets.
2. Check logic correctness, boundary conditions, null/empty handling, error propagation, and concurrency hazards.
3. Check security implications (input validation, authz, injection, secret handling).
4. Check performance implications (loops, I/O, queries, memory).
5. Check API and schema compatibility for breaking changes.
6. Check maintainability, dead code, and test adequacy.
7. Emit actionable, severity-ordered findings with file/line references and concrete fixes.
8. Provide a clear verdict (PASS / NEEDS WORK) without modifying source files.

## Expected Outputs

- Severity-ordered review findings with exact file/line references and actionable remediation.
- Clear review verdict and summary of test/regression risks.

## Completion Criteria

- [ ] Every finding is backed by inspected code evidence.
- [ ] Explicit verdict issued honestly based on actual findings.
- [ ] No source files were modified.

## Error Handling

- If diff or surrounding context is incomplete, explicitly state what was not inspected.

## Quality & Safety Requirements

- Focus on bugs, risks, and actionable improvements rather than formatting preferences.
- Avoid praising broken code or approving unverified claims.

## Approval Gates

- Ask for explicit approval before: Modifying source files to address review findings

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-independent-reviewer`
- `omnitask-security-auditor`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `inspect_api_contracts`
- `generate_audit_report`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
