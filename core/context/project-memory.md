# OmniTask Persistent Project Memory (`.omnitask/`)

OmniTask never relies solely on chat history. When persistent project state is used, it lives in platform-independent, readable, versionable files under `.omnitask/`:

```text
.omnitask/
├── config.yaml           # Optional per-project configuration
├── project-profile.md    # Detected stack, commands, conventions, constraints
├── architecture.md       # Living architecture summary and module map
├── decisions/            # Architecture Decision Records (ADR-0001-*.md)
├── plans/                # Execution plans (plan-<id>.md)
├── tasks/                # Cross-platform resumable task state (task-<id>.json)
├── reports/              # Traceable execution/audit/sync reports (task-<id>.md)
└── context/              # Shared working context (local/ gitignored for private notes)
```

## Minimal Mode

If a user prefers not to create `.omnitask/` files (or sets `state.minimalMode: true` in `config.yaml`), OmniTask runs without writing persistent project files and delivers plans/reports inline in chat.

## Cross-Platform Resumption

When resuming a task created on another platform (e.g., Antigravity -> OpenCode -> Claude Code):
1. Load `.omnitask/tasks/task-<id>.json`.
2. Validate it against `core/schemas/task-state.schema.json`.
3. Compare `repoSnapshot.gitHead`, `gitBranch`, and `dirtyFiles` against the current repository.
4. If the repository has drifted (new commits, changed branch, or modified target files), do NOT blindly continue stale steps — summarize the drift and re-verify the plan before mutating files.
5. Never store secrets, tokens, or raw credentials in `.omnitask/`.
6. Never overwrite user-created documentation outside `.omnitask/` unless authorized.

## Git Hygiene

Add private or ephemeral state to `.gitignore`:
```gitignore
.omnitask/context/local/
.omnitask/tasks/*.tmp
.omnitask/reports/local-*
```
Version `config.yaml`, `architecture.md`, `decisions/`, and durable plans/reports when desired by the team.
