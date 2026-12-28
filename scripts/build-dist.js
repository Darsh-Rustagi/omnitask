#!/usr/bin/env node
/**
 * Builds pre-rendered adapter bundles into dist/adapters/<platform>/
 * for static inspection, CLI validator checks, and reproducible packaging.
 */
import fs from "node:fs";
import path from "node:path";
import { buildAllAdapters } from "../adapters/index.js";
import { OMNITASK_ROOT } from "../engine/core-loader.js";
import { writeFileAtomic } from "../engine/lib/fs-safe.js";

export function buildDist(rootDir = OMNITASK_ROOT) {
  const distRoot = path.join(rootDir, "dist", "adapters");
  if (fs.existsSync(distRoot)) {
    fs.rmSync(distRoot, { recursive: true, force: true });
  }
  const adapters = buildAllAdapters();
  const summary = [];
  for (const adapter of adapters) {
    const outDir = path.join(distRoot, adapter.platform);
    for (const file of adapter.files) {
      writeFileAtomic(path.join(outDir, file.relPath), file.content, file.executable ? { mode: 0o755 } : undefined);
    }
    summary.push({ platform: adapter.platform, outDir, files: adapter.files.length });
  }
  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const summary = buildDist();
  for (const s of summary) {
    console.log(`Built ${s.platform}: ${s.files} file(s) -> ${path.relative(OMNITASK_ROOT, s.outDir)}`);
  }
}
