import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export function sha256(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}

export function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function exists(filePath) {
  try {
    fs.accessSync(filePath);
    return true;
  } catch {
    return false;
  }
}

export function assertWithinRoot(rootDir, targetPath) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(targetPath);
  if (resolvedTarget !== resolvedRoot && !resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    throw new Error(`Path escapes allowed root directory: ${targetPath}`);
  }
  return resolvedTarget;
}

export function readTextSafe(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

export function readJsonSafe(filePath, fallback = null) {
  if (!exists(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

export function writeFileAtomic(filePath, content, options = {}) {
  const { mode } = options;
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, content, "utf8");
  if (mode !== undefined) {
    fs.chmodSync(tmpPath, mode);
  }
  fs.renameSync(tmpPath, filePath);
}

export function backupFile(filePath) {
  if (!exists(filePath)) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = `${filePath}.omnitask-backup-${stamp}`;
  fs.copyFileSync(filePath, backupPath);
  return backupPath;
}

export function stripJsonComments(text) {
  let result = "";
  let inString = false;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const next = text[i + 1];
    if (inString) {
      result += ch;
      if (ch === "\\" && next !== undefined) {
        result += next;
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inString = true;
      result += ch;
      i += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }
    result += ch;
    i += 1;
  }
  return result.replace(/,\s*([}\]])/g, "$1");
}

export function parseJsonc(text) {
  return JSON.parse(stripJsonComments(text));
}

export function slugify(text, maxLen = 48) {
  return String(text ?? "task")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen) || "task";
}

export function redactSecrets(text) {
  if (typeof text !== "string") return text;
  return text
    .replace(/(api[_-]?key|token|secret|password|authorization)\s*([:=])\s*['"]?([A-Za-z0-9_\-./+=]{8,})['"]?/gi, "$1$2[REDACTED]")
    .replace(/\b(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b/g, "[REDACTED]");
}
