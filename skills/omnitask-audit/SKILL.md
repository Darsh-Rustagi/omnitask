---
name: omnitask-audit
description: "Conduct a comprehensive, evidence-backed, read-only audit covering architecture, security, performance, reliability, correctness, dependencies, API/DB design, testing, config, and tech debt. Use for /omnitask/audit or requests to audit a codebase."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: audit
  omnitask_command: /omnitask/audit
  omnitask_mode: read-only
  version: 1.0.0
---

# OmniTask: Audit (`/omnitask/audit`)

> **Execution Mode:** `read-only` | **Mutates Files:** `false`

## When to Activate

- User asks to audit a repository, service, module, security posture, or production readiness.
- User invokes /omnitask/audit.

## Expected Inputs

- Repository or target directory scope.
- Optional focus categories (e.g., security, performance, reliability).

## Audit Categories

- Architecture
- Security
- Performance
- Scalability
- Reliability
- Correctness
- Code quality
- Maintainability
- Dependencies
- Database design
- API design
- Testing
- Configuration
- Infrastructure
- Technical debt

## Procedure

1. Inspect repository structure, manifests, entry points, configs, tests, and deployment files (strictly read-only).
2. Evaluate each applicable audit category systematically using direct file and config evidence.
3. Check trust boundaries, authn/authz, injection vectors, path traversal, hardcoded secrets (redacted), and dependency risks.
4. Inspect hot paths, database queries, error handling, retry/timeout behavior, API consistency, and test gaps.
5. Record every finding with Title, Severity (Critical/High/Medium/Low/Info), Description, Evidence, Affected Files & Locations, Potential Impact, Reproduction Steps (where possible), and Recommended Remediation.
6. Prioritize findings by actual exploitability/impact rather than theoretical severity.
7. State explicitly what was inspected, what checks ran, and what could not be verified dynamically.
8. Generate a structured audit report (inline or in .omnitask/reports/) without modifying source files.

## Expected Outputs

- Prioritized audit report with structured, evidence-backed findings.
- Summary of risk distribution and recommended remediation sequence.
- List of inspection limits and unverified areas.

## Completion Criteria

- [ ] Every finding contains Title, Severity, Description, Evidence, Affected Locations, Potential Impact, and Recommended Remediation.
- [ ] No fabricated vulnerabilities or unverified claims.
- [ ] Source files remain unmodified unless remediation was explicitly authorized.

## Error Handling

- If dynamic tools (scanners, test runners) are unavailable, note the gap honestly and proceed with static inspection.
- Never print raw secret values; redact them and reference only file and line.

## Quality & Safety Requirements

- High signal-to-noise: avoid noisy style nitpicks disguised as security/reliability findings.
- Separate confirmed issues from defense-in-depth recommendations.

## Approval Gates

- Ask for explicit approval before: Applying any remediation edits discovered during the audit (unless already authorized)

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-security-auditor`
- `omnitask-performance-analyst`
- `omnitask-architect`
- `omnitask-independent-reviewer`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `collect_project_context`
- `generate_audit_report`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
