# Contributing to OmniTask

## Principles

1. **Single source of truth:** Edit `core/workflows/*.json`, `core/agents/*.json`, `core/policies/*.md`, and `core/templates/*`. Never hand-edit generated `skills/omnitask-*/SKILL.md` or `dist/` files.
2. **Zero runtime dependencies:** Keep OmniTask runnable on stock Node.js `>= 20`.
3. **Honest claims:** Never mark a platform feature as supported or tested without real validation evidence.
4. **Tests required:** Every change to `core/`, `engine/`, `adapters/`, `mcp-server/`, or `installer/` must include tests passing under `npm test`.

## Adding or Updating a Workflow

1. Add or edit `core/workflows/<id>.json` (must validate against `core/schemas/workflow.schema.json`).
2. Run `npm run build` to regenerate `skills/omnitask-<id>/SKILL.md` and `dist/adapters/*`.
3. Run `npm run validate && npm test`.

## Adding a New Platform Adapter

1. Create `adapters/<platform>/index.js` consuming `core` and `adapters/shared.js`.
2. Register the adapter in `adapters/index.js`.
3. Add global and workspace target paths in `installer/paths.js` and install/uninstall handling in `installer/index.js`.
4. Add static tests in `tests/adapters.test.js` and update `COMPATIBILITY.md` honestly.
