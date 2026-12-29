# Changelog

All notable changes to OmniTask are documented in this file.

## [1.0.0] - 2026-12-29

### Added
- Universal core (`core/`) with orchestrator, 14 canonical workflows, 8 specialized subagents, safety/mode/verification policies, JSON Schemas, and Markdown templates.
- 14 generated `agentskills.io`-compliant portable skills (`skills/omnitask-*/SKILL.md`).
- Zero-dependency deterministic execution engine (`engine/`): YAML/JSONC utilities, schema validation, repository inspection, doc/env/script sync checker, OpenAPI route contract checker, `.omnitask/` persistent memory & cross-platform drift-safe resumption, approval gates, bounded check runner, and report generators.
- Optional stdio JSON-RPC 2.0 MCP server (`mcp-server/`) exposing 8 deterministic tools.
- 6 native platform adapters (`antigravity`, `opencode`, `claude-code`, `codex`, `cursor`, `vscode`).
- Native `PreToolUse` safety gate hooks for Google Antigravity and Claude Code.
- Non-destructive global and workspace CLI installer (`bin/omnitask.js`) with platform detection, SHA-256 manifests, managed Markdown/TOML blocks, JSON/JSONC merging, backup on user edits, `update`, `uninstall`, and `doctor`.
- Isolated fixture repository and 25 automated tests (`node:test`) covering core, engine, MCP server, all adapters, installer lifecycle, safety hooks, and native CLI validators.
- Distribution documentation, examples, and GitHub Actions CI workflow.
