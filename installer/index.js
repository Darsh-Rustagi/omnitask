import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { buildAdapter, SUPPORTED_PLATFORMS, normalizePlatformName } from "../adapters/index.js";
import { loadCore, getPackageVersion } from "../engine/core-loader.js";
import { initProjectMemory } from "../engine/task-state/index.js";
import { exists, readTextSafe, writeFileAtomic, sha256, backupFile } from "../engine/lib/fs-safe.js";
import {
  getPlatformTargets,
  upsertMarkdownBlock,
  removeMarkdownBlock,
  upsertTomlBlock,
  removeTomlBlock,
  mergeJsonConfig,
  unmergeJsonConfig,
} from "./paths.js";
import { loadManifest, saveManifest, deleteManifest, listManifests } from "./manifest.js";

function whichBinary(name) {
  try {
    return execFileSync("which", [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 3000 }).trim();
  } catch {
    return null;
  }
}

export function detectPlatforms(options = {}) {
  const home = options.home || os.homedir();
  const checks = [
    { id: "antigravity", binary: "agy", configDir: path.join(home, ".gemini", "config") },
    { id: "opencode", binary: "opencode", configDir: path.join(home, ".config", "opencode") },
    { id: "claude-code", binary: "claude", configDir: path.join(home, ".claude") },
    { id: "codex", binary: "codex", configDir: path.join(home, ".codex") },
    { id: "cursor", binary: "cursor", configDir: path.join(home, ".cursor") },
    { id: "vscode", binary: "code", configDir: path.join(home, ".vscode") },
  ];

  return checks.map((c) => {
    const binPath = whichBinary(c.binary);
    const hasConfigDir = exists(c.configDir);
    return {
      platform: c.id,
      binary: c.binary,
      binaryPath: binPath,
      configDir: c.configDir,
      configDirExists: hasConfigDir,
      detected: Boolean(binPath || hasConfigDir),
    };
  });
}

function writeManagedFile(filePath, content, previousHashes, record, options = {}) {
  const { dryRun = false, executable = false } = options;
  const hash = sha256(content);
  let backedUp = false;

  if (!dryRun) {
    if (exists(filePath)) {
      const existingHash = sha256(readTextSafe(filePath));
      if (existingHash !== hash) {
        const prevHash = previousHashes[filePath];
        // Back up if the user modified a previously installed file or if we don't own it.
        if (prevHash && existingHash !== prevHash) {
          backupFile(filePath);
          backedUp = true;
        }
      }
    }
    writeFileAtomic(filePath, content, executable ? { mode: 0o755 } : undefined);
  }
  record.files[filePath] = hash;
  if (backedUp) record.backedUp.push(filePath);
}

function resolveRequestedPlatforms(platformArg, options = {}) {
  if (!platformArg || platformArg === "auto") {
    const detected = detectPlatforms(options).filter((p) => p.detected).map((p) => p.platform);
    return detected.length > 0 ? detected : ["antigravity"];
  }
  if (platformArg === "all") {
    return [...SUPPORTED_PLATFORMS];
  }
  const list = String(platformArg)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const resolved = [];
  for (const item of list) {
    const norm = normalizePlatformName(item);
    if (!norm) {
      throw new Error(`Unsupported platform "${item}". Supported: ${SUPPORTED_PLATFORMS.join(", ")}, all, auto`);
    }
    if (!resolved.includes(norm)) resolved.push(norm);
  }
  return resolved;
}

export function installPlatform(platform, options = {}) {
  const scope = options.scope || "global";
  const dryRun = Boolean(options.dryRun);
  const includeMcp = options.includeMcp !== false;
  const core = options.core ?? loadCore();
  const mcpServerPath = options.mcpServerPath || path.join(core.root, "mcp-server", "index.js");
  const targets = getPlatformTargets(platform, { home: options.home, workspace: options.workspace, scope });
  const adapter = buildAdapter(platform, { core, includeMcp, mcpServerPath });
  const prev = loadManifest(platform, scope, options);
  const previousHashes = prev?.files ?? {};

  const record = {
    platform,
    scope,
    version: getPackageVersion(),
    installedAt: new Date().toISOString(),
    rootDir: targets.rootDir,
    files: {},
    managedBlocks: [],
    mergedConfigs: [],
    backedUp: [],
    invocation: adapter.invocation,
    invocationNotes: adapter.invocationNotes,
  };

  const fileOpts = { dryRun };

  if (targets.mode === "bundle") {
    for (const f of adapter.files) {
      writeManagedFile(path.join(targets.rootDir, f.relPath), f.content, previousHashes, record, {
        ...fileOpts,
        executable: f.executable,
      });
    }
  } else if (targets.mode === "claude-standalone") {
    for (const f of adapter.files) {
      if (f.relPath.startsWith("skills/") || f.relPath.startsWith("agents/") || f.relPath.startsWith("hooks/")) {
        writeManagedFile(path.join(targets.rootDir, f.relPath), f.content, previousHashes, record, {
          ...fileOpts,
          executable: f.executable,
        });
      }
    }
    const claudeMd = path.join(targets.rootDir, "CLAUDE.md");
    const claudeContent = adapter.files.find((f) => f.relPath === "CLAUDE.md")?.content;
    if (claudeContent) {
      if (!dryRun) upsertMarkdownBlock(claudeMd, claudeContent);
      record.managedBlocks.push({ filePath: claudeMd, kind: "markdown" });
    }
    if (includeMcp && targets.mcpFile) {
      if (!dryRun) {
        mergeJsonConfig(targets.mcpFile, (cfg) => {
          cfg.mcpServers = cfg.mcpServers ?? {};
          cfg.mcpServers["omnitask-mcp"] = { command: "node", args: [mcpServerPath] };
          return cfg;
        });
      }
      record.mergedConfigs.push({ filePath: targets.mcpFile, kind: "mcpServers" });
    }
  } else if (targets.mode === "opencode") {
    for (const f of adapter.files) {
      if (f.relPath === "opencode.json") continue;
      writeManagedFile(path.join(targets.rootDir, f.relPath), f.content, previousHashes, record, fileOpts);
    }
    if (targets.configFile) {
      const instructionRef = path.join(targets.rootDir, "omnitask-instructions.md");
      if (!dryRun) {
        mergeJsonConfig(targets.configFile, (cfg) => {
          cfg.$schema = cfg.$schema ?? "https://opencode.ai/config.json";
          const list = Array.isArray(cfg.instructions) ? cfg.instructions : [];
          if (!list.includes(instructionRef)) list.push(instructionRef);
          cfg.instructions = list;
          if (includeMcp) {
            cfg.mcp = cfg.mcp ?? {};
            cfg.mcp["omnitask-mcp"] = {
              type: "local",
              command: ["node", mcpServerPath],
              enabled: true,
            };
          }
          return cfg;
        });
      }
      record.mergedConfigs.push({ filePath: targets.configFile, kind: "opencode", instructionRef });
    }
  } else if (targets.mode === "codex") {
    for (const f of adapter.files) {
      writeManagedFile(path.join(targets.rootDir, f.relPath), f.content, previousHashes, record, fileOpts);
    }
    if (targets.skillsRoot) {
      for (const f of adapter.files) {
        if (f.relPath.startsWith("skills/")) {
          writeManagedFile(
            path.join(targets.skillsRoot, f.relPath.slice("skills/".length)),
            f.content,
            previousHashes,
            record,
            fileOpts,
          );
        }
      }
    }
    const agentsContent = adapter.files.find((f) => f.relPath === "AGENTS.md")?.content;
    if (agentsContent && targets.agentsFile) {
      if (!dryRun) upsertMarkdownBlock(targets.agentsFile, agentsContent);
      record.managedBlocks.push({ filePath: targets.agentsFile, kind: "markdown" });
    }
    if (includeMcp && adapter.tomlBlock && targets.tomlFile) {
      if (!dryRun) upsertTomlBlock(targets.tomlFile, adapter.tomlBlock);
      record.managedBlocks.push({ filePath: targets.tomlFile, kind: "toml" });
    }
  } else if (targets.mode === "cursor") {
    for (const f of adapter.files) {
      if (f.relPath === "mcp.json") continue;
      writeManagedFile(path.join(targets.rootDir, f.relPath), f.content, previousHashes, record, fileOpts);
    }
    if (includeMcp && targets.mcpFile) {
      if (!dryRun) {
        mergeJsonConfig(targets.mcpFile, (cfg) => {
          cfg.mcpServers = cfg.mcpServers ?? {};
          cfg.mcpServers["omnitask-mcp"] = { command: "node", args: [mcpServerPath] };
          return cfg;
        });
      }
      record.mergedConfigs.push({ filePath: targets.mcpFile, kind: "mcpServers" });
    }
  } else if (targets.mode === "vscode" || targets.mode === "vscode-global") {
    for (const f of adapter.files) {
      if (f.relPath === ".mcp.json") continue;
      if (f.relPath === ".github/copilot-instructions.md" && targets.mode === "vscode") {
        if (!dryRun) upsertMarkdownBlock(targets.instructionsFile, f.content);
        record.managedBlocks.push({ filePath: targets.instructionsFile, kind: "markdown" });
        continue;
      }
      const rel = targets.mode === "vscode-global" ? f.relPath.replace(/^\.github\//, "") : f.relPath;
      writeManagedFile(path.join(targets.rootDir, rel), f.content, previousHashes, record, fileOpts);
    }
    if (includeMcp && targets.mcpFile) {
      if (!dryRun) {
        mergeJsonConfig(targets.mcpFile, (cfg) => {
          cfg.mcpServers = cfg.mcpServers ?? {};
          cfg.mcpServers["omnitask-mcp"] = { type: "stdio", command: "node", args: [mcpServerPath] };
          return cfg;
        });
      }
      record.mergedConfigs.push({ filePath: targets.mcpFile, kind: "mcpServers" });
    }
  }

  let manifestPath = null;
  if (!dryRun) {
    manifestPath = saveManifest(record, options);
  }

  return {
    ...record,
    fileCount: Object.keys(record.files).length,
    manifestPath,
    dryRun,
  };
}

export function install(options = {}) {
  const platforms = resolveRequestedPlatforms(options.platform, options);
  const results = platforms.map((p) => installPlatform(p, options));
  let projectInit = null;
  if (options.initProject && options.workspace && !options.dryRun) {
    projectInit = initProjectMemory(options.workspace);
  }
  return { platforms, results, projectInit };
}

export function update(options = {}) {
  const scope = options.scope || "global";
  const manifests = listManifests(scope, options);
  const platforms = options.platform
    ? resolveRequestedPlatforms(options.platform, options)
    : manifests.map((m) => m.platform);

  if (platforms.length === 0) {
    return { updated: [], message: `No existing ${scope} OmniTask installations found.` };
  }
  const results = platforms.map((p) => installPlatform(p, { ...options, scope }));
  return { updated: results };
}

function pruneEmptyDirs(dirPath, stopAt) {
  let current = dirPath;
  const resolvedStop = path.resolve(stopAt);
  while (current !== resolvedStop && current.startsWith(resolvedStop + path.sep)) {
    try {
      const entries = fs.readdirSync(current);
      if (entries.length === 0) {
        fs.rmdirSync(current);
        current = path.dirname(current);
      } else {
        break;
      }
    } catch {
      break;
    }
  }
}

export function uninstallPlatform(platform, options = {}) {
  const scope = options.scope || "global";
  const dryRun = Boolean(options.dryRun);
  const manifest = loadManifest(platform, scope, options);
  if (!manifest) {
    return { platform, scope, removed: [], preserved: [], found: false };
  }

  const removed = [];
  const preserved = [];

  for (const [filePath, recordedHash] of Object.entries(manifest.files ?? {})) {
    if (!exists(filePath)) continue;
    const currentHash = sha256(readTextSafe(filePath));
    if (currentHash !== recordedHash && !options.force) {
      preserved.push({ filePath, reason: "Modified after installation" });
      continue;
    }
    if (!dryRun) {
      fs.unlinkSync(filePath);
      pruneEmptyDirs(path.dirname(filePath), path.dirname(manifest.rootDir));
    }
    removed.push(filePath);
  }

  for (const block of manifest.managedBlocks ?? []) {
    if (dryRun) continue;
    const res = block.kind === "toml" ? removeTomlBlock(block.filePath) : removeMarkdownBlock(block.filePath);
    if (res.action === "emptied" && exists(block.filePath)) {
      fs.unlinkSync(block.filePath);
    }
  }

  for (const mc of manifest.mergedConfigs ?? []) {
    if (dryRun) continue;
    if (mc.kind === "mcpServers") {
      unmergeJsonConfig(mc.filePath, (cfg) => {
        if (cfg.mcpServers && typeof cfg.mcpServers === "object") {
          delete cfg.mcpServers["omnitask-mcp"];
        }
        return cfg;
      });
    } else if (mc.kind === "opencode") {
      unmergeJsonConfig(mc.filePath, (cfg) => {
        if (Array.isArray(cfg.instructions) && mc.instructionRef) {
          cfg.instructions = cfg.instructions.filter((i) => i !== mc.instructionRef);
        }
        if (cfg.mcp && typeof cfg.mcp === "object") {
          delete cfg.mcp["omnitask-mcp"];
        }
        return cfg;
      });
    }
  }

  if (!dryRun) {
    deleteManifest(platform, scope, options);
  }

  return { platform, scope, found: true, removed, preserved, dryRun };
}

export function uninstall(options = {}) {
  const scope = options.scope || "global";
  const platforms = options.platform
    ? resolveRequestedPlatforms(options.platform, options)
    : listManifests(scope, options).map((m) => m.platform);
  return {
    platforms,
    results: platforms.map((p) => uninstallPlatform(p, { ...options, scope })),
  };
}

export function doctor(options = {}) {
  const scope = options.scope || "global";
  const checks = [];
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  checks.push({
    name: "node-version",
    ok: nodeMajor >= 20,
    detail: `Node ${process.versions.node} (requires >=20.0.0)`,
  });

  let coreOk = true;
  let coreDetail = "";
  try {
    const core = loadCore();
    coreDetail = `v${core.version}: ${core.workflows.length} workflows, ${core.agents.length} agents, ${core.skills.length} skills`;
  } catch (err) {
    coreOk = false;
    coreDetail = err.message;
  }
  checks.push({ name: "universal-core", ok: coreOk, detail: coreDetail });

  const core = coreOk ? loadCore() : null;
  const mcpPath = core ? path.join(core.root, "mcp-server", "index.js") : "";
  checks.push({
    name: "mcp-server",
    ok: Boolean(mcpPath && exists(mcpPath)),
    detail: mcpPath || "Core unavailable",
  });

  const detected = detectPlatforms(options);
  const manifests = listManifests(scope, options);
  const installed = manifests.map((m) => {
    const total = Object.keys(m.files ?? {}).length;
    const missing = Object.keys(m.files ?? {}).filter((f) => !exists(f));
    return {
      platform: m.platform,
      scope: m.scope,
      version: m.version,
      filesTotal: total,
      filesMissing: missing.length,
      healthy: missing.length === 0,
      invocation: m.invocation,
    };
  });

  return {
    ok: checks.every((c) => c.ok) && installed.every((i) => i.healthy),
    checks,
    detectedPlatforms: detected,
    installed,
  };
}
