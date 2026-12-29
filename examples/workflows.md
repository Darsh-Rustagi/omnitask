# OmniTask Workflow Examples

## Single-Workflow Requests

- **Plan:** `"OmniTask, plan a multi-tenant webhook delivery service with retries and dead-letter handling."`
  - OpenCode: `/omnitask/plan multi-tenant webhook delivery service`
  - Cursor / VS Code: `/omnitask-plan multi-tenant webhook delivery service`
  - Codex: `$omnitask-plan multi-tenant webhook delivery service`
- **Audit (read-only):** `"OmniTask, audit this repository for security, reliability, and performance issues."`
- **Debug:** `"OmniTask, find the root cause of the intermittent 500 error on POST /orders and fix it with a regression test."`
- **Sync (read-only first):** `"OmniTask, compare the implementation, env vars, and OpenAPI spec with README.md and produce a reconciliation plan."`
- **Explain:** `"OmniTask, explain how authentication middleware executes from request entry to controller."`

## Combined-Workflow Requests

Request:
> "Audit this codebase, fix critical security and performance issues, add tests and update documentation."

Expected OmniTask orchestration sequence:
`INSPECT -> AUDIT -> PRIORITIZE -> PLAN -> BUILD -> TEST -> REVIEW -> DOCUMENT -> REPORT`

## Cross-Platform Resumption

1. Start work in **Antigravity**: creates `.omnitask/tasks/task-<id>.json` with `platform: "antigravity"`, git branch/HEAD snapshot, and step statuses.
2. Switch to **OpenCode** or **Claude Code** in the same repository.
3. Run:
   ```bash
   node ./bin/omnitask.js resume <id> .
   ```
4. If the branch/HEAD matches, resume cleanly from the first pending/in_progress step. If the repo drifted, OmniTask flags `NEEDS REVALIDATION` before modifying files.
