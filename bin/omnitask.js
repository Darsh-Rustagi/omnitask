#!/usr/bin/env node
import path from "node:path";
import { getPackageVersion } from "../engine/core-loader.js";
import { install, update, uninstall, doctor, detectPlatforms } from "../installer/index.js";
import {
  initProjectMemory,
  listTasks,
  checkResumability,
} from "../engine/task-state/index.js";
import { inspectRepository, compareDocumentation, inspectApiContracts } from "../engine/context/index.js";
import { runProjectChecks } from "../engine/verification/index.js";
import { generateSyncReport } from "../engine/reporting/index.js";
import { buildAllAdapters } from "../adapters/index.js";
import { startServer } from "../mcp-server/index.js";

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const eq = key.indexOf("=");
      if (eq !== -1) {
        flags[key.slice(0, eq)] = key.slice(eq + 1);
      } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
        flags[key] = argv[i + 1];
        i += 1;
      } else {
        flags[key] = true;
      }
    } else if (arg === "-h") {
      flags.help = true;
    } else if (arg === "-v") {
      flags.version = true;
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, flags };
}

function printHelp() {
  console.log(`OmniTask v${getPackageVersion()} — Universal AI Software Engineering Framework

Usage:
  omnitask install [options]      Install OmniTask adapters (auto-detected by default)
  omnitask update [options]       Refresh installed adapters cleanly
  omnitask uninstall [options]    Safely remove OmniTask-managed files and blocks
  omnitask doctor [options]       Check runtime, core integrity, platforms, and installs
  omnitask detect                 List detected AI coding platforms
  omnitask init [dir]             Initialize .omnitask/ persistent project memory
  omnitask inspect [dir]          Inspect repository stack, commands, and git snapshot
  omnitask sync [dir] [--write]   Compare code/docs/env templates/scripts (read-only by default)
  omnitask api-check [dir]        Compare source HTTP routes against OpenAPI JSON specs
  omnitask verify [dir]           Run bounded project verification checks
  omnitask tasks [dir]            List persistent tasks under .omnitask/tasks/
  omnitask resume <id> [dir]      Check cross-platform resumability for a saved task
  omnitask adapters               List supported platform adapters and invocation styles
  omnitask mcp                    Start the OmniTask stdio MCP server

Options:
  --platform <name|all|auto>  antigravity, opencode, claude-code, codex, cursor, vscode
  --scope <global|workspace>  Install scope (default: global)
  --home <dir>                Override home directory (useful for isolated testing)
  --workspace <dir>           Override workspace directory (default: cwd)
  --no-mcp                    Skip registering the optional omnitask-mcp server
  --init-project              Also initialize .omnitask/ inside the workspace
  --dry-run                   Preview changes without writing files
  --force                     Remove modified OmniTask-managed files on uninstall
  --json                      Output machine-readable JSON
  -h, --help                  Show this help
  -v, --version               Show version
`);
}

function out(data, asJson, formatter) {
  if (asJson) {
    console.log(JSON.stringify(data, null, 2));
  } else {
    formatter(data);
  }
}

function main() {
  const { positionals, flags } = parseArgs(process.argv.slice(2));
  const cmd = positionals[0];
  const asJson = Boolean(flags.json);

  if (flags.version) {
    console.log(getPackageVersion());
    return;
  }
  if (!cmd || flags.help || cmd === "help") {
    printHelp();
    return;
  }

  const commonOpts = {
    platform: flags.platform,
    scope: flags.scope || "global",
    home: flags.home,
    workspace: flags.workspace ? path.resolve(flags.workspace) : process.cwd(),
    includeMcp: flags["no-mcp"] ? false : true,
    dryRun: Boolean(flags["dry-run"]),
    force: Boolean(flags.force),
    initProject: Boolean(flags["init-project"]),
  };

  switch (cmd) {
    case "install": {
      const res = install(commonOpts);
      out(res, asJson, (r) => {
        for (const item of r.results) {
          console.log(
            `[${item.dryRun ? "DRY-RUN" : "INSTALLED"}] ${item.platform} (${item.scope}): ${item.fileCount} file(s) -> ${item.rootDir}`,
          );
          console.log(`  Invocation: ${item.invocation}`);
          if (item.backedUp.length > 0) {
            console.log(`  Backed up ${item.backedUp.length} user-modified file(s).`);
          }
        }
        if (r.projectInit) {
          console.log(`Initialized .omnitask/: ${r.projectInit.created.join(", ") || "already initialized"}`);
        }
      });
      break;
    }
    case "update": {
      const res = update(commonOpts);
      out(res, asJson, (r) => {
        if (r.message) console.log(r.message);
        for (const item of r.updated ?? []) {
          console.log(`[UPDATED] ${item.platform} (${item.scope}): ${item.fileCount} file(s)`);
        }
      });
      break;
    }
    case "uninstall": {
      const res = uninstall(commonOpts);
      out(res, asJson, (r) => {
        for (const item of r.results) {
          if (!item.found) {
            console.log(`[SKIP] ${item.platform} (${item.scope}): not installed`);
            continue;
          }
          console.log(
            `[${item.dryRun ? "DRY-RUN" : "REMOVED"}] ${item.platform} (${item.scope}): ${item.removed.length} file(s) removed, ${item.preserved.length} preserved`,
          );
        }
      });
      break;
    }
    case "detect": {
      const list = detectPlatforms(commonOpts);
      out(list, asJson, (items) => {
        for (const p of items) {
          console.log(`${p.detected ? "[FOUND]" : "[-----]"} ${p.platform.padEnd(13)} bin=${p.binaryPath || "not found"} config=${p.configDirExists ? "exists" : "missing"}`);
        }
      });
      break;
    }
    case "doctor": {
      const report = doctor(commonOpts);
      out(report, asJson, (r) => {
        console.log(`OmniTask Doctor (${r.ok ? "HEALTHY" : "ISSUES DETECTED"})`);
        for (const c of r.checks) {
          console.log(`  ${c.ok ? "[OK]" : "[FAIL]"} ${c.name}: ${c.detail}`);
        }
        console.log("Platforms detected:");
        for (const p of r.detectedPlatforms) {
          console.log(`  ${p.detected ? "[*]" : "[ ]"} ${p.platform} (${p.binaryPath || (p.configDirExists ? "config dir" : "not detected")})`);
        }
        console.log(`Installed (${commonOpts.scope}):`);
        if (r.installed.length === 0) {
          console.log("  (none)");
        } else {
          for (const i of r.installed) {
            console.log(`  ${i.healthy ? "[OK]" : "[WARN]"} ${i.platform} v${i.version} (${i.filesTotal - i.filesMissing}/${i.filesTotal} files present)`);
          }
        }
      });
      if (!report.ok) process.exitCode = 1;
      break;
    }
    case "init": {
      const dir = path.resolve(positionals[1] || process.cwd());
      const res = initProjectMemory(dir, { overwrite: Boolean(flags.force) });
      out(res, asJson, (r) => {
        console.log(`OmniTask memory initialized at ${r.omnitaskDir}`);
        if (r.created.length) console.log(`  Created: ${r.created.join(", ")}`);
        if (r.skipped.length) console.log(`  Skipped (existing): ${r.skipped.join(", ")}`);
      });
      break;
    }
    case "inspect": {
      const dir = path.resolve(positionals[1] || process.cwd());
      const res = inspectRepository(dir);
      out(res, asJson, (r) => {
        console.log(`Repository: ${r.name} (${r.fileCount} files${r.truncated ? ", truncated" : ""})`);
        console.log(`  Languages: ${r.stack.languages.join(", ") || "Unknown"}`);
        console.log(`  Frameworks: ${r.stack.frameworks.join(", ") || "None detected"}`);
        console.log(`  Package manager: ${r.stack.packageManager || "None detected"}`);
        console.log(`  Git: ${r.git.isGitRepo ? `${r.git.gitBranch} @ ${r.git.gitHead} (${r.git.dirtyFiles.length} dirty)` : "not a git repo"}`);
        console.log(`  Docs: ${r.docs.length}, Tests: ${r.tests.length}, API Specs: ${r.apiSpecs.length}`);
      });
      break;
    }
    case "sync": {
      const dir = path.resolve(positionals[1] || process.cwd());
      const syncRes = compareDocumentation(dir);
      const report = generateSyncReport(syncRes, { repoRoot: dir, write: Boolean(flags.write) });
      out({ ...syncRes, savedPath: report.savedPath }, asJson, () => {
        console.log(report.markdown);
        if (report.savedPath) console.log(`Saved report to ${report.savedPath}`);
      });
      break;
    }
    case "api-check": {
      const dir = path.resolve(positionals[1] || process.cwd());
      const res = inspectApiContracts(dir);
      out(res, asJson, (r) => {
        console.log(`API Contract Check: ${r.inSync ? "IN SYNC" : "DISCREPANCIES FOUND"}`);
        console.log(`  Specs: ${r.specs.join(", ") || "none"}`);
        console.log(`  Code routes: ${r.codeRoutes.length}, Spec routes: ${r.specRoutes.length}`);
        for (const u of r.undocumentedRoutes) console.log(`  [UNDOCUMENTED] ${u.method} ${u.path} (${u.file})`);
        for (const m of r.unimplementedSpecRoutes) console.log(`  [UNIMPLEMENTED] ${m.method} ${m.path} (${m.spec})`);
      });
      break;
    }
    case "verify": {
      const dir = path.resolve(positionals[1] || process.cwd());
      const res = runProjectChecks(dir);
      out(res, asJson, (r) => {
        console.log(`Verification Status: ${r.status} (${r.passedCount}/${r.total} passed)`);
        for (const c of r.checks) {
          console.log(`  [${c.skippedForApproval ? "NEEDS APPROVAL" : c.passed ? "PASS" : "FAIL"}] (${c.kind}) ${c.command} (${c.durationMs}ms)`);
        }
      });
      if (res.status !== "COMPLETED") process.exitCode = 1;
      break;
    }
    case "tasks": {
      const dir = path.resolve(positionals[1] || process.cwd());
      const tasks = listTasks(dir);
      out(tasks, asJson, (list) => {
        if (list.length === 0) {
          console.log("No tasks found in .omnitask/tasks/.");
          return;
        }
        for (const t of list) {
          console.log(`- ${t.id} [${t.status}] (${t.platform}) ${t.title}`);
        }
      });
      break;
    }
    case "resume": {
      const taskId = positionals[1];
      if (!taskId) throw new Error("Usage: omnitask resume <task-id> [dir]");
      const dir = path.resolve(positionals[2] || process.cwd());
      const res = checkResumability(dir, taskId);
      out(res, asJson, (r) => {
        console.log(`Task ${taskId}: ${r.resumable ? "SAFE TO RESUME" : "NEEDS REVALIDATION"}`);
        console.log(`  Origin platform: ${r.originPlatform || "unknown"}, Status: ${r.currentStatus || "unknown"}`);
        if (r.drift?.length) console.log(`  Drift: ${r.drift.join("; ")}`);
        console.log(`  Recommendation: ${r.recommendation || r.reason}`);
      });
      break;
    }
    case "adapters": {
      const adapters = buildAllAdapters();
      out(
        adapters.map((a) => ({
          platform: a.platform,
          displayName: a.displayName,
          format: a.format,
          invocation: a.invocation,
          fileCount: a.files.length,
        })),
        asJson,
        (list) => {
          for (const a of list) {
            console.log(`- ${a.platform.padEnd(12)} ${a.displayName} (${a.fileCount} files): ${a.invocation}`);
          }
        },
      );
      break;
    }
    case "mcp": {
      startServer();
      break;
    }
    default: {
      console.error(`Unknown command: ${cmd}\n`);
      printHelp();
      process.exitCode = 1;
    }
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
}
