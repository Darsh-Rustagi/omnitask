import { loadCore } from "../engine/core-loader.js";
import { buildAntigravityAdapter } from "./antigravity/index.js";
import { buildOpenCodeAdapter } from "./opencode/index.js";
import { buildClaudeCodeAdapter } from "./claude-code/index.js";
import { buildCodexAdapter } from "./codex/index.js";
import { buildCursorAdapter } from "./cursor/index.js";
import { buildVsCodeAdapter } from "./vscode/index.js";

export const ADAPTER_BUILDERS = {
  antigravity: buildAntigravityAdapter,
  opencode: buildOpenCodeAdapter,
  "claude-code": buildClaudeCodeAdapter,
  codex: buildCodexAdapter,
  cursor: buildCursorAdapter,
  vscode: buildVsCodeAdapter,
};

export const SUPPORTED_PLATFORMS = Object.keys(ADAPTER_BUILDERS);

export function normalizePlatformName(name) {
  const n = String(name ?? "").toLowerCase().trim();
  const aliases = {
    claude: "claude-code",
    "claude-code": "claude-code",
    agy: "antigravity",
    antigravity: "antigravity",
    opencode: "opencode",
    codex: "codex",
    cursor: "cursor",
    vscode: "vscode",
    copilot: "vscode",
    "github-copilot": "vscode",
  };
  return aliases[n] ?? null;
}

export function buildAdapter(platform, options = {}) {
  const normalized = normalizePlatformName(platform);
  if (!normalized || !ADAPTER_BUILDERS[normalized]) {
    throw new Error(`Unsupported platform "${platform}". Supported: ${SUPPORTED_PLATFORMS.join(", ")}`);
  }
  const core = options.core ?? loadCore();
  return ADAPTER_BUILDERS[normalized](core, options);
}

export function buildAllAdapters(options = {}) {
  const core = options.core ?? loadCore();
  return SUPPORTED_PLATFORMS.map((p) => ADAPTER_BUILDERS[p](core, options));
}
