# Installation Guide

## Prerequisites

- **Node.js `>= 20.0.0`** (zero external runtime dependencies)
- Git (optional, recommended for drift detection and pre-edit safety checks)
- At least one supported AI coding environment

> **Note:** Until OmniTask is published to the npm registry, run commands using `node ./bin/omnitask.js` (or link locally with `npm link` to expose `omnitask` on your `PATH`). Once published, use `npx omnitask`.

## Local Setup

```bash
git clone https://github.com/Darsh-Rustagi/omnitask.git
cd omnitask
npm run build
npm test
```

Optional global binary link:

```bash
npm link
omnitask doctor
```

## Installing Adapters

### Preview First (Dry Run)

```bash
node ./bin/omnitask.js install --platform all --dry-run
```

### Auto-Detect Installed Platforms

```bash
node ./bin/omnitask.js install
```

### Specific Platforms

```bash
node ./bin/omnitask.js install --platform antigravity
node ./bin/omnitask.js install --platform opencode
node ./bin/omnitask.js install --platform claude-code
node ./bin/omnitask.js install --platform codex
node ./bin/omnitask.js install --platform cursor
node ./bin/omnitask.js install --platform vscode
node ./bin/omnitask.js install --platform all
```

### Global vs Workspace Scope

- **Global (default):** Installs into user-level directories (`~/.gemini/config/plugins/omnitask`, `~/.config/opencode`, `~/.claude`, `~/.codex`, `~/.cursor`, `~/.copilot`).
- **Workspace (`--scope workspace`):** Installs inside the target repository (`.agents/plugins/omnitask`, `.opencode`, `.claude/plugins/omnitask`, `.codex/plugins/omnitask`, `.cursor`, `.github` + `.mcp.json`).

```bash
node ./bin/omnitask.js install --platform all --scope workspace --workspace /path/to/repo --init-project
```

### Installing Without MCP

If you prefer not to register the optional `omnitask-mcp` stdio server:

```bash
node ./bin/omnitask.js install --platform all --no-mcp
```

## Diagnostics (`doctor`)

```bash
node ./bin/omnitask.js doctor
node ./bin/omnitask.js doctor --scope workspace --workspace /path/to/repo
node ./bin/omnitask.js doctor --json
```

`doctor` checks Node version, universal core schema validity, MCP server presence, detected platform CLIs/directories, and file integrity for every recorded installation.

## Updating

```bash
node ./bin/omnitask.js update
node ./bin/omnitask.js update --scope workspace --workspace /path/to/repo
```

OmniTask tracks SHA-256 hashes of every file it writes in `~/.omnitask/install-manifests/` (or `<workspace>/.omnitask/install-manifests/`). If you customized an OmniTask-managed file, `update` creates a timestamped `.omnitask-backup-*` copy before refreshing it.

## Uninstalling

```bash
node ./bin/omnitask.js uninstall
node ./bin/omnitask.js uninstall --platform opencode
node ./bin/omnitask.js uninstall --scope workspace --workspace /path/to/repo
```

Uninstall removes only OmniTask-owned files (preserving user-modified files unless `--force` is passed) and cleanly strips OmniTask managed blocks (`<!-- BEGIN OMNITASK -->` / `# BEGIN OMNITASK`) and `omnitask-mcp` JSON entries while preserving all other user configuration.

## Troubleshooting

| Symptom | Cause / Fix |
| :--- | :--- |
| `Refusing to overwrite malformed JSON config` | Existing JSON/JSONC config has a syntax error. OmniTask created a backup and stopped safely; fix the syntax error and re-run. |
| `omnitask-mcp` tools missing | Confirm `node --version` is `>= 20` and run `node ./bin/omnitask.js doctor`. Restart or reload MCP servers in the host platform. |
| OpenCode/Claude/Codex path mismatch | Pass `--home <dir>` only when testing in isolation. Otherwise ensure standard XDG/home env vars are set. |
| Antigravity plugin not visible yet | Check `~/.gemini/config/plugins/omnitask/plugin.json` exists, run `agy plugin list`, or refresh the Plugins UI. |
