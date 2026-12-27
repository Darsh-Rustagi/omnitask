import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { exists, readJsonSafe, writeFileAtomic } from "../engine/lib/fs-safe.js";

export function getManifestPath(platform, scope = "global", options = {}) {
  const base =
    scope === "workspace"
      ? path.join(options.workspace || process.cwd(), ".omnitask", "install-manifests")
      : path.join(options.home || os.homedir(), ".omnitask", "install-manifests");
  return path.join(base, `${platform}.json`);
}

export function loadManifest(platform, scope = "global", options = {}) {
  return readJsonSafe(getManifestPath(platform, scope, options), null);
}

export function saveManifest(manifest, options = {}) {
  const manifestPath = getManifestPath(manifest.platform, manifest.scope, options);
  writeFileAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return manifestPath;
}

export function deleteManifest(platform, scope = "global", options = {}) {
  const manifestPath = getManifestPath(platform, scope, options);
  if (exists(manifestPath)) {
    fs.unlinkSync(manifestPath);
    return true;
  }
  return false;
}

export function listManifests(scope = "global", options = {}) {
  const dir = path.dirname(getManifestPath("antigravity", scope, options));
  if (!exists(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => readJsonSafe(path.join(dir, f)))
    .filter(Boolean);
}
