import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { exists, readJsonSafe, readTextSafe, assertWithinRoot } from "../lib/fs-safe.js";

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  ".next",
  ".nuxt",
  "__pycache__",
  ".venv",
  "venv",
  "target",
  "vendor",
  ".omnitask",
  "coverage",
]);

function walkFiles(rootDir, maxFiles = 500, maxDepth = 5) {
  const files = [];
  const dirs = new Set();

  function walk(current, depth) {
    if (files.length >= maxFiles || depth > maxDepth) return;
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (files.length >= maxFiles) break;
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        const rel = path.relative(rootDir, path.join(current, entry.name));
        if (depth <= 2) dirs.add(rel);
        walk(path.join(current, entry.name), depth + 1);
      } else if (entry.isFile()) {
        files.push(path.relative(rootDir, path.join(current, entry.name)));
      }
    }
  }

  walk(rootDir, 0);
  return { files, dirs: [...dirs].sort(), truncated: files.length >= maxFiles };
}

export function getGitSnapshot(repoRoot) {
  if (!exists(path.join(repoRoot, ".git"))) {
    return { isGitRepo: false, gitHead: "", gitBranch: "", dirtyFiles: [] };
  }
  const runGit = (args) => {
    try {
      return execFileSync("git", args, { cwd: repoRoot, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5000 }).trim();
    } catch {
      return "";
    }
  };
  const statusRaw = runGit(["status", "--porcelain"]);
  const dirtyFiles = statusRaw
    ? statusRaw
        .split("\n")
        .map((line) => line.slice(3).trim())
        .filter(Boolean)
    : [];
  return {
    isGitRepo: true,
    gitHead: runGit(["rev-parse", "--short", "HEAD"]),
    gitBranch: runGit(["rev-parse", "--abbrev-ref", "HEAD"]),
    dirtyFiles,
  };
}

function detectPackageManager(repoRoot) {
  if (exists(path.join(repoRoot, "pnpm-lock.yaml"))) return "pnpm";
  if (exists(path.join(repoRoot, "yarn.lock"))) return "yarn";
  if (exists(path.join(repoRoot, "bun.lockb")) || exists(path.join(repoRoot, "bun.lock"))) return "bun";
  if (exists(path.join(repoRoot, "package-lock.json")) || exists(path.join(repoRoot, "package.json"))) return "npm";
  if (exists(path.join(repoRoot, "uv.lock"))) return "uv";
  if (exists(path.join(repoRoot, "poetry.lock"))) return "poetry";
  if (exists(path.join(repoRoot, "pyproject.toml")) || exists(path.join(repoRoot, "requirements.txt"))) return "pip";
  if (exists(path.join(repoRoot, "Cargo.toml"))) return "cargo";
  if (exists(path.join(repoRoot, "go.mod"))) return "go";
  return "";
}

function detectStackAndCommands(repoRoot, files) {
  const languages = new Set();
  const frameworks = new Set();
  const commands = { build: [], test: [], lint: [], typecheck: [] };
  const pm = detectPackageManager(repoRoot);

  const extMap = {
    ".js": "JavaScript",
    ".mjs": "JavaScript",
    ".cjs": "JavaScript",
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".jsx": "JavaScript",
    ".py": "Python",
    ".go": "Go",
    ".rs": "Rust",
    ".java": "Java",
    ".kt": "Kotlin",
    ".rb": "Ruby",
    ".php": "PHP",
    ".cs": "C#",
    ".swift": "Swift",
  };
  for (const f of files) {
    const ext = path.extname(f);
    if (extMap[ext]) languages.add(extMap[ext]);
  }

  const pkgPath = path.join(repoRoot, "package.json");
  if (exists(pkgPath)) {
    const pkg = readJsonSafe(pkgPath, {});
    const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    const fwChecks = [
      ["next", "Next.js"],
      ["react", "React"],
      ["vue", "Vue"],
      ["svelte", "Svelte"],
      ["express", "Express"],
      ["fastify", "Fastify"],
      ["@nestjs/core", "NestJS"],
      ["hono", "Hono"],
      ["vitest", "Vitest"],
      ["jest", "Jest"],
      ["playwright", "Playwright"],
    ];
    for (const [dep, label] of fwChecks) {
      if (dep in allDeps) frameworks.add(label);
    }
    const runner = pm === "npm" || !pm ? "npm run" : pm;
    const scripts = pkg.scripts ?? {};
    if (scripts.build) commands.build.push(`${runner} build`);
    if (scripts.test) commands.test.push(pm === "npm" || !pm ? "npm test" : `${pm} test`);
    if (scripts.lint) commands.lint.push(`${runner} lint`);
    if (scripts.typecheck) commands.typecheck.push(`${runner} typecheck`);
    else if (scripts["type-check"]) commands.typecheck.push(`${runner} type-check`);
    else if ("typescript" in allDeps && exists(path.join(repoRoot, "tsconfig.json"))) {
      commands.typecheck.push("npx tsc --noEmit");
    }
  }

  if (exists(path.join(repoRoot, "pyproject.toml")) || exists(path.join(repoRoot, "pytest.ini"))) {
    languages.add("Python");
    if (files.some((f) => f.includes("test") && f.endsWith(".py"))) {
      commands.test.push("pytest");
    }
  }
  if (exists(path.join(repoRoot, "go.mod"))) {
    languages.add("Go");
    commands.build.push("go build ./...");
    commands.test.push("go test ./...");
  }
  if (exists(path.join(repoRoot, "Cargo.toml"))) {
    languages.add("Rust");
    commands.build.push("cargo build");
    commands.test.push("cargo test");
  }

  return {
    languages: [...languages].sort(),
    frameworks: [...frameworks].sort(),
    packageManager: pm,
    commands,
  };
}

export function inspectRepository(repoRoot, options = {}) {
  const root = path.resolve(repoRoot);
  if (!exists(root)) {
    throw new Error(`Repository path does not exist: ${root}`);
  }
  const { maxFiles = 500, maxDepth = 5 } = options;
  const walked = walkFiles(root, maxFiles, maxDepth);
  const stack = detectStackAndCommands(root, walked.files);
  const git = getGitSnapshot(root);

  const docs = walked.files.filter((f) => /\.(md|mdx|rst)$/i.test(f));
  const tests = walked.files.filter((f) => /(^|\/)(tests?|__tests__|spec)(\/|$)|\.(test|spec)\.[a-z0-9]+$/i.test(f));
  const apiSpecs = walked.files.filter((f) => /(openapi|swagger)\.(json|ya?ml)$/i.test(f));
  const envTemplates = walked.files.filter((f) => /^\.env(\.example|\.sample|\.template)?$/i.test(path.basename(f)) && !/^\.env$/i.test(path.basename(f)));
  const ciConfigs = walked.files.filter((f) => f.startsWith(".github/workflows/") || f === ".gitlab-ci.yml" || f === "Dockerfile" || f === "docker-compose.yml");

  return {
    root,
    name: path.basename(root),
    hasOmnitaskDir: exists(path.join(root, ".omnitask")),
    fileCount: walked.files.length,
    truncated: walked.truncated,
    directories: walked.dirs,
    files: walked.files,
    stack,
    git,
    docs,
    tests,
    apiSpecs,
    envTemplates,
    ciConfigs,
  };
}

export function collectProjectContext(repoRoot) {
  const inspection = inspectRepository(repoRoot);
  const omnitaskDir = path.join(inspection.root, ".omnitask");
  const context = {
    inspection,
    omnitask: {
      initialized: inspection.hasOmnitaskDir,
      configPresent: exists(path.join(omnitaskDir, "config.yaml")),
      profilePresent: exists(path.join(omnitaskDir, "project-profile.md")),
      architecturePresent: exists(path.join(omnitaskDir, "architecture.md")),
      taskCount: 0,
      reportCount: 0,
      decisionCount: 0,
    },
    instructionFiles: [],
  };

  if (inspection.hasOmnitaskDir) {
    const countDir = (sub, ext) => {
      const p = path.join(omnitaskDir, sub);
      if (!exists(p)) return 0;
      return fs.readdirSync(p).filter((f) => f.endsWith(ext)).length;
    };
    context.omnitask.taskCount = countDir("tasks", ".json");
    context.omnitask.reportCount = countDir("reports", ".md");
    context.omnitask.decisionCount = countDir("decisions", ".md");
  }

  for (const candidate of ["AGENTS.md", "GEMINI.md", "CLAUDE.md", ".github/copilot-instructions.md", "README.md"]) {
    if (exists(path.join(inspection.root, candidate))) {
      context.instructionFiles.push(candidate);
    }
  }

  return context;
}

const CODE_EXTS = new Set([".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".py", ".go", ".rs"]);

/**
 * Deterministic comparison between code, env templates, package scripts, and documentation.
 */
export function compareDocumentation(repoRoot) {
  const inspection = inspectRepository(repoRoot, { maxFiles: 400 });
  const discrepancies = [];

  // 1. Compare process.env / os.environ usage against .env.example (or equivalent)
  const codeEnvVars = new Map();
  for (const rel of inspection.files) {
    if (!CODE_EXTS.has(path.extname(rel))) continue;
    if (/(^|\/)(tests?|__tests__|fixtures?)(\/|$)|\.(test|spec)\./i.test(rel)) continue;
    const full = assertWithinRoot(inspection.root, path.join(inspection.root, rel));
    let content;
    try {
      content = readTextSafe(full);
    } catch {
      continue;
    }
    const patterns = [
      /process\.env\.([A-Z][A-Z0-9_]{2,})/g,
      /process\.env\[['"]([A-Z][A-Z0-9_]{2,})['"]\]/g,
      /os\.(?:getenv|environ\.get)\(\s*['"]([A-Z][A-Z0-9_]{2,})['"]/g,
      /os\.Getenv\(\s*"([A-Z][A-Z0-9_]{2,})"/g,
    ];
    for (const re of patterns) {
      let match;
      while ((match = re.exec(content)) !== null) {
        const key = match[1];
        if (["NODE_ENV", "PATH", "HOME", "PWD", "CI"].includes(key)) continue;
        if (!codeEnvVars.has(key)) codeEnvVars.set(key, []);
        const list = codeEnvVars.get(key);
        if (!list.includes(rel)) list.push(rel);
      }
    }
  }

  const templateEnvVars = new Set();
  for (const envFile of inspection.envTemplates) {
    const content = readTextSafe(path.join(inspection.root, envFile));
    for (const line of content.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=/);
      if (m) templateEnvVars.add(m[1]);
    }
  }

  if (codeEnvVars.size > 0 && inspection.envTemplates.length === 0) {
    discrepancies.push({
      type: "env-template-missing",
      severity: "Medium",
      title: "Environment variables referenced in code without .env.example",
      codeRef: [...codeEnvVars.entries()].map(([k, f]) => `${k} (${f.join(", ")})`).join("; "),
      docRef: "No .env.example/.sample/.template file found",
      recommendedSourceOfTruth: "code",
      recommendation: "Add .env.example documenting all required variables with non-secret placeholders.",
    });
  } else {
    for (const [key, files] of codeEnvVars.entries()) {
      if (!templateEnvVars.has(key)) {
        discrepancies.push({
          type: "env-var-undocumented",
          severity: "Medium",
          title: `Environment variable ${key} used in code but missing from env template`,
          codeRef: files.join(", "),
          docRef: inspection.envTemplates.join(", "),
          recommendedSourceOfTruth: "code",
          recommendation: `Add ${key}=<placeholder> to ${inspection.envTemplates[0]} and document its purpose.`,
        });
      }
    }
    for (const key of templateEnvVars) {
      if (!codeEnvVars.has(key)) {
        discrepancies.push({
          type: "env-var-unused",
          severity: "Low",
          title: `Environment variable ${key} declared in env template but not referenced in scanned code`,
          codeRef: "No matching reference in scanned source files",
          docRef: inspection.envTemplates.join(", "),
          recommendedSourceOfTruth: "verify",
          recommendation: `Verify whether ${key} is consumed by runtime/infra outside scanned source or remove it from ${inspection.envTemplates[0]}.`,
        });
      }
    }
  }

  // 2. Compare npm run <script> commands mentioned in README.md against package.json scripts
  const readmePath = path.join(inspection.root, "README.md");
  const pkgPath = path.join(inspection.root, "package.json");
  if (exists(readmePath) && exists(pkgPath)) {
    const readme = readTextSafe(readmePath);
    const pkg = readJsonSafe(pkgPath, {});
    const scripts = pkg.scripts ?? {};
    const mentioned = new Set();
    const re = /\bnpm\s+run\s+([a-zA-Z0-9:_-]+)/g;
    let m;
    while ((m = re.exec(readme)) !== null) {
      mentioned.add(m[1]);
    }
    for (const name of mentioned) {
      if (!(name in scripts)) {
        discrepancies.push({
          type: "script-mismatch",
          severity: "High",
          title: `README references "npm run ${name}" which does not exist in package.json`,
          codeRef: "package.json (scripts)",
          docRef: "README.md",
          recommendedSourceOfTruth: "package.json",
          recommendation: `Update README.md or add the "${name}" script to package.json.`,
        });
      }
    }
  }

  return {
    root: inspection.root,
    scannedFiles: inspection.files.length,
    envTemplates: inspection.envTemplates,
    docs: inspection.docs,
    discrepancyCount: discrepancies.length,
    discrepancies,
  };
}

/**
 * Inspects HTTP route definitions in source code and compares them against
 * OpenAPI/Swagger JSON specs when present.
 */
export function inspectApiContracts(repoRoot) {
  const inspection = inspectRepository(repoRoot, { maxFiles: 400 });
  const codeRoutes = [];

  for (const rel of inspection.files) {
    if (!CODE_EXTS.has(path.extname(rel))) continue;
    if (/(^|\/)(tests?|__tests__|fixtures?)(\/|$)|\.(test|spec)\./i.test(rel)) continue;
    let content;
    try {
      content = readTextSafe(path.join(inspection.root, rel));
    } catch {
      continue;
    }
    const routeRegex = /\b(?:app|router|server)\.(get|post|put|patch|delete)\(\s*['"`](\/[^'"`]*)['"`]/g;
    let match;
    while ((match = routeRegex.exec(content)) !== null) {
      codeRoutes.push({ method: match[1].toUpperCase(), path: match[2], file: rel });
    }
  }

  const specRoutes = [];
  for (const specRel of inspection.apiSpecs) {
    if (!specRel.endsWith(".json")) continue;
    try {
      const spec = readJsonSafe(path.join(inspection.root, specRel), {});
      if (spec && spec.paths && typeof spec.paths === "object") {
        for (const [routePath, methods] of Object.entries(spec.paths)) {
          if (!methods || typeof methods !== "object") continue;
          for (const method of Object.keys(methods)) {
            if (["get", "post", "put", "patch", "delete", "head", "options"].includes(method.toLowerCase())) {
              specRoutes.push({ method: method.toUpperCase(), path: routePath, spec: specRel });
            }
          }
        }
      }
    } catch {
      // Malformed spec handled by mismatch report
    }
  }

  const normalize = (p) => p.replace(/:([A-Za-z0-9_]+)/g, "{$1}").replace(/\/+$/, "") || "/";
  const codeKeys = new Set(codeRoutes.map((r) => `${r.method} ${normalize(r.path)}`));
  const specKeys = new Set(specRoutes.map((r) => `${r.method} ${normalize(r.path)}`));

  const undocumentedRoutes = codeRoutes.filter((r) => !specKeys.has(`${r.method} ${normalize(r.path)}`));
  const unimplementedSpecRoutes = specRoutes.filter((r) => !codeKeys.has(`${r.method} ${normalize(r.path)}`));

  return {
    root: inspection.root,
    specs: inspection.apiSpecs,
    codeRoutes,
    specRoutes,
    undocumentedRoutes: specRoutes.length > 0 ? undocumentedRoutes : [],
    unimplementedSpecRoutes: specRoutes.length > 0 ? unimplementedSpecRoutes : [],
    inSync:
      specRoutes.length === 0 || (undocumentedRoutes.length === 0 && unimplementedSpecRoutes.length === 0),
  };
}
