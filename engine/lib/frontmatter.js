import { parseYaml, stringifyYaml } from "./yaml.js";

export function parseFrontmatter(markdown) {
  const normalized = String(markdown ?? "").replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { frontmatter: {}, body: normalized };
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    return { frontmatter: {}, body: normalized };
  }
  const rawYaml = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5);
  return { frontmatter: parseYaml(rawYaml), body };
}

export function buildFrontmatter(meta, body) {
  const yaml = stringifyYaml(meta).trim();
  return `---\n${yaml}\n---\n\n${body.trimStart()}`;
}

/**
 * Validates a SKILL.md string against the open agentskills.io specification.
 */
export function validateSkillMarkdown(markdown, expectedDirName = null) {
  const errors = [];
  const { frontmatter, body } = parseFrontmatter(markdown);

  if (!frontmatter || Object.keys(frontmatter).length === 0) {
    errors.push("Missing YAML frontmatter block");
    return { valid: false, errors, frontmatter, body };
  }

  const name = frontmatter.name;
  if (typeof name !== "string" || name.length === 0) {
    errors.push("Missing required frontmatter field: name");
  } else {
    if (name.length > 64) errors.push(`name exceeds 64 chars (${name.length})`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
      errors.push(`name "${name}" must be lowercase kebab-case [a-z0-9-] with no leading/trailing hyphens`);
    }
    if (expectedDirName && name !== expectedDirName) {
      errors.push(`name "${name}" does not match directory name "${expectedDirName}"`);
    }
  }

  const description = frontmatter.description;
  if (typeof description !== "string" || description.trim().length === 0) {
    errors.push("Missing required frontmatter field: description");
  } else if (description.length > 1024) {
    errors.push(`description exceeds 1024 chars (${description.length})`);
  }

  if (frontmatter.compatibility !== undefined) {
    if (typeof frontmatter.compatibility !== "string" || frontmatter.compatibility.length > 500) {
      errors.push("compatibility must be a string <= 500 chars");
    }
  }

  if (frontmatter.metadata !== undefined) {
    if (!frontmatter.metadata || typeof frontmatter.metadata !== "object" || Array.isArray(frontmatter.metadata)) {
      errors.push("metadata must be a key-value mapping");
    }
  }

  if (!body || body.trim().length < 20) {
    errors.push("SKILL.md body is empty or too short");
  }

  return { valid: errors.length === 0, errors, frontmatter, body };
}
