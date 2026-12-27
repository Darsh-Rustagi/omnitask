import path from "node:path";
import os from "node:os";
import { exists, readTextSafe, writeFileAtomic, parseJsonc, backupFile } from "../engine/lib/fs-safe.js";

const MD_BEGIN = "<!-- BEGIN OMNITASK -->";
const MD_END = "<!-- END OMNITASK -->";
const TOML_BEGIN = "# BEGIN OMNITASK";
const TOML_END = "# END OMNITASK";

export function getPlatformTargets(platform, options = {}) {
  const home = options.home || os.homedir();
  const workspace = options.workspace || process.cwd();
  const scope = options.scope || "global";

  if (scope === "workspace") {
    switch (platform) {
      case "antigravity":
        return { rootDir: path.join(workspace, ".agents", "plugins", "omnitask"), mode: "bundle" };
      case "opencode":
        return {
          rootDir: path.join(workspace, ".opencode"),
          configFile: path.join(workspace, "opencode.json"),
          mode: "opencode",
        };
      case "claude-code":
        return { rootDir: path.join(workspace, ".claude", "plugins", "omnitask"), mode: "bundle" };
      case "codex":
        return {
          rootDir: path.join(workspace, ".codex", "plugins", "omnitask"),
          agentsFile: path.join(workspace, "AGENTS.md"),
          tomlFile: path.join(workspace, ".codex", "config.toml"),
          mode: "codex",
        };
      case "cursor":
        return {
          rootDir: path.join(workspace, ".cursor"),
          mcpFile: path.join(workspace, ".cursor", "mcp.json"),
          mode: "cursor",
        };
      case "vscode":
        return {
          rootDir: workspace,
          instructionsFile: path.join(workspace, ".github", "copilot-instructions.md"),
          mcpFile: path.join(workspace, ".mcp.json"),
          mode: "vscode",
        };
      default:
        throw new Error(`Unknown platform: ${platform}`);
    }
  }

  // Global scope
  switch (platform) {
    case "antigravity":
      return { rootDir: path.join(home, ".gemini", "config", "plugins", "omnitask"), mode: "bundle" };
    case "opencode":
      return {
        rootDir: path.join(home, ".config", "opencode"),
        configFile: path.join(home, ".config", "opencode", "opencode.json"),
        mode: "opencode",
      };
    case "claude-code":
      return {
        rootDir: path.join(home, ".claude"),
        mcpFile: path.join(home, ".claude.json"),
        mode: "claude-standalone",
      };
    case "codex":
      return {
        rootDir: path.join(home, ".codex", "plugins", "omnitask"),
        skillsRoot: path.join(home, ".codex", "skills"),
        agentsFile: path.join(home, ".codex", "AGENTS.md"),
        tomlFile: path.join(home, ".codex", "config.toml"),
        mode: "codex",
      };
    case "cursor":
      return {
        rootDir: path.join(home, ".cursor"),
        mcpFile: path.join(home, ".cursor", "mcp.json"),
        mode: "cursor",
      };
    case "vscode":
      return {
        rootDir: path.join(home, ".copilot"),
        mcpFile: path.join(home, ".copilot", "mcp-config.json"),
        mode: "vscode-global",
      };
    default:
      throw new Error(`Unknown platform: ${platform}`);
  }
}

export function upsertManagedBlock(filePath, content, beginMarker, endMarker) {
  const block = `${beginMarker}\n${content.trim()}\n${endMarker}`;
  if (!exists(filePath)) {
    writeFileAtomic(filePath, `${block}\n`);
    return { action: "created", filePath };
  }
  const existing = readTextSafe(filePath);
  const startIdx = existing.indexOf(beginMarker);
  const endIdx = existing.indexOf(endMarker);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const updated =
      existing.slice(0, startIdx) +
      block +
      existing.slice(endIdx + endMarker.length);
    writeFileAtomic(filePath, updated.endsWith("\n") ? updated : `${updated}\n`);
    return { action: "updated-block", filePath };
  }
  const sep = existing.endsWith("\n\n") ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
  writeFileAtomic(filePath, `${existing}${sep}${block}\n`);
  return { action: "appended-block", filePath };
}

export function removeManagedBlock(filePath, beginMarker, endMarker) {
  if (!exists(filePath)) return { action: "missing", filePath };
  const existing = readTextSafe(filePath);
  const startIdx = existing.indexOf(beginMarker);
  const endIdx = existing.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return { action: "not-found", filePath };
  }
  const before = existing.slice(0, startIdx).trimEnd();
  const after = existing.slice(endIdx + endMarker.length).trimStart();
  const combined = [before, after].filter(Boolean).join("\n\n");
  if (!combined) {
    return { action: "emptied", filePath };
  }
  writeFileAtomic(filePath, `${combined}\n`);
  return { action: "removed-block", filePath };
}

export function upsertMarkdownBlock(filePath, content) {
  return upsertManagedBlock(filePath, content, MD_BEGIN, MD_END);
}

export function removeMarkdownBlock(filePath) {
  return removeManagedBlock(filePath, MD_BEGIN, MD_END);
}

export function upsertTomlBlock(filePath, content) {
  return upsertManagedBlock(filePath, content, TOML_BEGIN, TOML_END);
}

export function removeTomlBlock(filePath) {
  return removeManagedBlock(filePath, TOML_BEGIN, TOML_END);
}

export function mergeJsonConfig(filePath, patchFn) {
  let current = {};
  let existed = false;
  if (exists(filePath)) {
    existed = true;
    const raw = readTextSafe(filePath);
    try {
      current = parseJsonc(raw);
      if (!current || typeof current !== "object" || Array.isArray(current)) {
        throw new Error("Root JSON value is not an object");
      }
    } catch (err) {
      backupFile(filePath);
      throw new Error(`Refusing to overwrite malformed JSON config at ${filePath} (backup created): ${err.message}`);
    }
  }
  const next = patchFn(structuredClone(current));
  writeFileAtomic(filePath, `${JSON.stringify(next, null, 2)}\n`);
  return { action: existed ? "merged" : "created", filePath };
}

export function unmergeJsonConfig(filePath, unpatchFn) {
  if (!exists(filePath)) return { action: "missing", filePath };
  const raw = readTextSafe(filePath);
  let current;
  try {
    current = parseJsonc(raw);
  } catch {
    return { action: "skipped-malformed", filePath };
  }
  const next = unpatchFn(structuredClone(current));
  writeFileAtomic(filePath, `${JSON.stringify(next, null, 2)}\n`);
  return { action: "unmerged", filePath };
}
