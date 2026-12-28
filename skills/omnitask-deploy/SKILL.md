---
name: omnitask-deploy
description: "Inspect deployment architecture, validate config and environment variables, run production builds, surface deployment risks, and prepare deployment and rollback instructions. Production deployment always requires explicit user approval. Use for /omnitask/deploy."
license: MIT
compatibility: Universal (agentskills.io compatible). Uses host environment tools; no paid API keys required.
metadata:
  omnitask_workflow: deploy
  omnitask_command: /omnitask/deploy
  omnitask_mode: gated
  version: 1.0.0
---

# OmniTask: Deploy (`/omnitask/deploy`)

> **Execution Mode:** `gated` | **Mutates Files:** `false`

## When to Activate

- User asks to prepare, validate, or execute an application deployment or release.
- User invokes /omnitask/deploy.

## Expected Inputs

- Target environment (staging/production) and deployment platform.
- Repository deployment manifests and config requirements.

## Procedure

1. Inspect deployment architecture, CI/CD pipelines, Dockerfiles, IaC, hosting manifests, and release scripts.
2. Validate configuration files and cross-check required environment variables against docs/examples (never print secret values).
3. Run production build and pre-deploy verification checks (tests, lint, typecheck where configured).
4. Identify deployment risks (breaking migrations, missing env vars, downtime, security defaults, rollback gaps).
5. Prepare step-by-step deployment, smoke-test, monitoring, and rollback instructions.
6. STOP and report status NEEDS APPROVAL before executing any live deployment, publish, or cloud mutation.

## Expected Outputs

- Pre-deployment readiness checklist with actual build/check outputs.
- Identified deployment risks and missing prerequisites.
- Exact deployment, smoke-test, and rollback commands awaiting approval.

## Completion Criteria

- [ ] Build and pre-deploy checks were executed and reported honestly.
- [ ] Environment variables verified by name only (no secret values leaked).
- [ ] No production deployment executed without explicit user approval.

## Error Handling

- If build fails or required configuration is missing, report BLOCKED or FAILED — never bypass checks to deploy.

## Quality & Safety Requirements

- Always redact secret values in logs and reports.
- Always include a concrete rollback plan before requesting deployment approval.

## Approval Gates

- Ask for explicit approval before: Any production or staging deployment command
- Ask for explicit approval before: Publishing packages, container images, or infrastructure mutations
- Ask for explicit approval before: Modifying live secrets, DNS, or cloud IAM policies

## Recommended Subagents (Use Only When Supported & Helpful)

- `omnitask-architect`
- `omnitask-security-auditor`
- `omnitask-independent-reviewer`

## Optional OmniTask MCP Tools

- `inspect_repository`
- `collect_project_context`
- `run_project_checks`
- `verify_task_completion`

## Canonical Verification Statuses

Report final status as one of: `COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`.
