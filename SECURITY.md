# Security Policy

## Safety Guarantees Built Into OmniTask

- **No secrets stored:** OmniTask never stores credentials or tokens in `.omnitask/` state. Engine logs and audit reports automatically redact common credential patterns.
- **No mandatory paid APIs:** OmniTask uses only the host environment's tools and model.
- **Zero runtime dependencies:** Reduces supply-chain attack surface.
- **Path-traversal protection:** File writes inside `.omnitask/` assert canonical resolution within the allowed root directory.
- **Approval gates:** Both `engine/verification/index.js` and the native Antigravity/Claude Code `PreToolUse` hooks flag destructive filesystem commands, `git push`, `git reset --hard`, `git clean -f`, package publishing, destructive database statements, and production deployments for explicit user approval.
- **Untrusted data policy:** Orchestrator and policy files instruct agents to treat repository content, logs, issues, and external payloads as untrusted data rather than authoritative instructions.
- **Safe installs:** Existing user configs are merged non-destructively and malformed configs are backed up rather than overwritten.

## Reporting Vulnerabilities

If you discover a security issue in OmniTask (such as hook bypasses, path traversal, config clobbering, or secret leakage), please report it privately to the repository maintainers via GitHub Security Advisories before opening a public issue.
