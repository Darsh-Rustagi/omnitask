# OmniTask

**Build once. Adapt everywhere.**

OmniTask is a universal, zero-dependency AI software engineering framework that installs into multiple AI coding environments from a single canonical core.

It provides **14 canonical workflows**, **8 specialized subagents**, **14 portable `agentskills.io` skills**, **persistent cross-platform project memory (`.omnitask/`)**, a **deterministic verification & reporting engine**, an **optional stdio MCP server**, and a **safe, non-destructive CLI installer** for:

1. **Google Antigravity** (native plugin + rules + skills + agents + hooks + MCP)
2. **OpenCode** (native `/omnitask/<workflow>` commands + skills + agents + config merge)
3. **Claude Code** (native plugin + skills + agents + hooks + MCP)
4. **OpenAI Codex** (native plugin + skills + `AGENTS.md` + `config.toml` MCP block)
5. **Cursor** (`.cursor/rules/omnitask.mdc` + commands + skills + agents + MCP)
6. **VS Code / GitHub Copilot** (`.github/copilot-instructions.md` + prompt files + agents + skills + `.mcp.json`)

## Why OmniTask?

- **One product, one core:** Workflow logic lives strictly in `core/` (`core/workflows/*.json`, `core/agents/*.json`, `core/policies/*.md`, `core/templates/*`). Skills and all 6 platform adapters are generated from it.
- **Provider-neutral:** Uses the model and tools supplied by your host coding environment. No paid API keys required.
- **Zero runtime dependencies:** Pure Node.js ES modules (`>= 20.0.0`) with built-in YAML/JSONC handling, schema validation, atomic writes, and secret redaction.
- **Honest verification:** Reports real check outputs using canonical statuses (`COMPLETED`, `PARTIALLY COMPLETED`, `BLOCKED`, `FAILED`, `NEEDS APPROVAL`).
- **Safe by default:** Non-destructive config merging, SHA-256 install manifests, automatic backup of modified files, and approval gates for destructive, remote, publish, or production actions.

## Unified Workflow Interface

| Workflow | Canonical Intent | Mode | Skill Name |
| :--- | :--- | :--- | :--- |
| Plan | `/omnitask/plan` | `read-only` | `omnitask-plan` |
| Build | `/omnitask/build` | `mutating` | `omnitask-build` |
| Audit | `/omnitask/audit` | `read-only` | `omnitask-audit` |
| Test | `/omnitask/test` | `mutating` | `omnitask-test` |
| Debug | `/omnitask/debug` | `mutating` | `omnitask-debug` |
| Document | `/omnitask/document` | `mutating` | `omnitask-document` |
| Sync | `/omnitask/sync` | `read-only` | `omnitask-sync` |
| Refactor | `/omnitask/refactor` | `mutating` | `omnitask-refactor` |
| Review | `/omnitask/review` | `read-only` | `omnitask-review` |
| Research | `/omnitask/research` | `read-only` | `omnitask-research` |
| Optimize | `/omnitask/optimize` | `mutating` | `omnitask-optimize` |
| Migrate | `/omnitask/migrate` | `mutating` | `omnitask-migrate` |
| Deploy | `/omnitask/deploy` | `gated` | `omnitask-deploy` |
| Explain | `/omnitask/explain` | `read-only` | `omnitask-explain` |

> Slash-command syntax varies by platform (for example, OpenCode supports nested `/omnitask/plan` natively, whereas Cursor and VS Code use `/omnitask-plan` and Codex/Antigravity use skills + natural language).

Natural language works everywhere:

- *"OmniTask, audit this repository."*
- *"OmniTask, plan and build a distributed rate limiter."*
- *"OmniTask, find the root cause of this error and fix it."*
- *"OmniTask, compare the implementation with the documentation and synchronize them."*

## Quick Start

Run directly with `npx` (or install globally with `npm install -g omnitask`):

```bash
# Auto-detect installed platforms and install globally
npx omnitask install

# Install a specific platform
npx omnitask install --platform antigravity
npx omnitask install --platform opencode
npx omnitask install --platform claude-code
npx omnitask install --platform codex
npx omnitask install --platform cursor
npx omnitask install --platform vscode

# Install all supported adapters
npx omnitask install --platform all

# Workspace installation + initialize .omnitask/ memory
npx omnitask install --platform all --scope workspace --init-project

# Diagnostics, update, and uninstall
npx omnitask doctor
npx omnitask update
npx omnitask uninstall
```

From a local clone of this repository, replace `npx omnitask` with `node ./bin/omnitask.js`.

## Execution Engine & MCP Commands

```bash
npx omnitask inspect .          # Detect stack, scripts, git state, specs, tests
npx omnitask init .             # Initialize .omnitask/ project memory
npx omnitask sync . --write     # Code vs docs / env / scripts discrepancy report
npx omnitask api-check .        # Source HTTP routes vs OpenAPI JSON specs
npx omnitask verify .           # Run bounded project checks with safety gates
npx omnitask tasks .            # List saved cross-platform tasks
npx omnitask resume <id> .      # Validate git drift before resuming a task
npx omnitask mcp                # Start stdio MCP server (8 deterministic tools)
```

## Development & Verification

```bash
npm run build       # Regenerate portable SKILL.md files + dist/adapters/*
npm run validate    # Schema, skill, adapter, and native CLI validator checks
npm test            # Run full automated test suite (node:test)
```

## Documentation

- [INSTALLATION.md](./INSTALLATION.md) — Global/workspace setup, updates, uninstall, troubleshooting
- [SECURITY.md](./SECURITY.md) — Safety policy, approval gates, secret redaction, reporting
- [CONTRIBUTING.md](./CONTRIBUTING.md) — Adding workflows, agents, and new platform adapters
- [CHANGELOG.md](./CHANGELOG.md) — Release history
- [examples/workflows.md](./examples/workflows.md) — Example single & combined workflows
- [examples/omnitask.config.example.yaml](./examples/omnitask.config.example.yaml) — Configuration template

## License

[MIT](./LICENSE)
