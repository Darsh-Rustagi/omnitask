/**
 * Minimal, dependency-free YAML parser and serializer for OmniTask configs
 * and frontmatter. Supports mappings, sequences (block & inline), scalars
 * (strings, numbers, booleans, null), comments, quoted strings, and simple
 * block scalars (`|` and `>`).
 */

function stripInlineComment(raw) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const prev = i > 0 ? raw[i - 1] : "";
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== "\\") inDouble = !inDouble;
    else if (ch === "#" && !inSingle && !inDouble && (i === 0 || /\s/.test(prev))) {
      return raw.slice(0, i).trimEnd();
    }
  }
  return raw;
}

function parseScalar(raw) {
  const s = raw.trim();
  if (s === "" || s === "null" || s === "~") return null;
  if (s === "true") return true;
  if (s === "false") return false;
  if (s === "[]") return [];
  if (s === "{}") return {};

  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    try {
      return JSON.parse(s);
    } catch {
      return s.slice(1, -1);
    }
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (s.startsWith("[") && s.endsWith("]")) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    const items = [];
    let current = "";
    let inSingle = false;
    let inDouble = false;
    for (let i = 0; i < inner.length; i += 1) {
      const ch = inner[i];
      const prev = i > 0 ? inner[i - 1] : "";
      if (ch === "'" && !inDouble) inSingle = !inSingle;
      else if (ch === '"' && !inSingle && prev !== "\\") inDouble = !inDouble;
      if (ch === "," && !inSingle && !inDouble) {
        items.push(parseScalar(current));
        current = "";
      } else {
        current += ch;
      }
    }
    if (current.trim().length > 0) items.push(parseScalar(current));
    return items;
  }
  if (/^-?\d+$/.test(s)) return Number.parseInt(s, 10);
  if (/^-?\d+\.\d+$/.test(s)) return Number.parseFloat(s);
  return s;
}

function countIndent(line) {
  let n = 0;
  while (n < line.length && line[n] === " ") n += 1;
  return n;
}

function splitKeyValue(trimmed) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    const prev = i > 0 ? trimmed[i - 1] : "";
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== "\\") inDouble = !inDouble;
    else if (ch === ":" && !inSingle && !inDouble) {
      const next = trimmed[i + 1];
      if (next === undefined || next === " " || next === "\t") {
        let key = trimmed.slice(0, i).trim();
        if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
          key = key.slice(1, -1);
        }
        return { key, value: trimmed.slice(i + 1).trim() };
      }
    }
  }
  return null;
}

export function parseYaml(input) {
  const lines = String(input ?? "").replace(/\r\n/g, "\n").split("\n");
  let idx = 0;

  function nextContentLine() {
    while (idx < lines.length) {
      const stripped = stripInlineComment(lines[idx]);
      if (stripped.trim() === "" || stripped.trim() === "---") {
        idx += 1;
        continue;
      }
      return { indent: countIndent(stripped), text: stripped.trim(), raw: lines[idx] };
    }
    return null;
  }

  function parseBlock(minIndent) {
    const peek = nextContentLine();
    if (!peek || peek.indent < minIndent) return null;
    if (peek.text.startsWith("- ") || peek.text === "-") {
      return parseSequence(peek.indent);
    }
    return parseMapping(peek.indent);
  }

  function parseBlockScalar(parentIndent, folded) {
    const buf = [];
    let scalarIndent = null;
    while (idx < lines.length) {
      const raw = lines[idx];
      if (raw.trim() === "") {
        buf.push("");
        idx += 1;
        continue;
      }
      const ind = countIndent(raw);
      if (ind <= parentIndent) break;
      if (scalarIndent === null) scalarIndent = ind;
      buf.push(raw.slice(scalarIndent));
      idx += 1;
    }
    while (buf.length > 0 && buf[buf.length - 1] === "") buf.pop();
    if (folded) {
      return buf
        .map((line, i) => {
          if (line === "") return "\n";
          if (i > 0 && buf[i - 1] !== "") return ` ${line}`;
          return line;
        })
        .join("")
        .replace(/\n+/g, "\n")
        .trim();
    }
    return buf.join("\n");
  }

  function parseSequence(seqIndent) {
    const arr = [];
    while (idx < lines.length) {
      const peek = nextContentLine();
      if (!peek || peek.indent < seqIndent) break;
      if (peek.indent > seqIndent) break;
      if (!(peek.text.startsWith("- ") || peek.text === "-")) break;

      const rest = peek.text === "-" ? "" : peek.text.slice(2).trim();
      idx += 1;

      if (rest === "" || rest === "|" || rest === ">-" || rest === "|-" || rest === ">") {
        if (rest.startsWith("|") || rest.startsWith(">")) {
          arr.push(parseBlockScalar(seqIndent, rest.startsWith(">")));
        } else {
          arr.push(parseBlock(seqIndent + 1));
        }
      } else {
        const kv = splitKeyValue(rest);
        if (kv) {
          const obj = {};
          if (kv.value === "") {
            obj[kv.key] = parseBlock(seqIndent + 1);
          } else {
            obj[kv.key] = parseScalar(kv.value);
          }
          const sub = nextContentLine();
          if (sub && sub.indent > seqIndent) {
            const extra = parseMapping(sub.indent);
            if (extra && typeof extra === "object" && !Array.isArray(extra)) {
              Object.assign(obj, extra);
            }
          }
          arr.push(obj);
        } else {
          arr.push(parseScalar(rest));
        }
      }
    }
    return arr;
  }

  function parseMapping(mapIndent) {
    const obj = {};
    while (idx < lines.length) {
      const peek = nextContentLine();
      if (!peek || peek.indent < mapIndent) break;
      if (peek.indent > mapIndent) break;
      if (peek.text.startsWith("- ")) break;

      const kv = splitKeyValue(peek.text);
      if (!kv) {
        idx += 1;
        continue;
      }
      idx += 1;

      if (kv.value === "|" || kv.value === "|-" || kv.value === ">" || kv.value === ">-") {
        obj[kv.key] = parseBlockScalar(mapIndent, kv.value.startsWith(">"));
      } else if (kv.value === "") {
        const sub = nextContentLine();
        if (sub && (sub.indent > mapIndent || (sub.indent === mapIndent && (sub.text.startsWith("- ") || sub.text === "-")))) {
          obj[kv.key] = parseBlock(sub.indent);
        } else {
          obj[kv.key] = null;
        }
      } else {
        obj[kv.key] = parseScalar(kv.value);
      }
    }
    return obj;
  }

  const result = parseBlock(0);
  return result === null ? {} : result;
}

function formatScalar(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  const str = String(value);
  if (
    str === "" ||
    /^(true|false|null|~|-?\d+(\.\d+)?)$/i.test(str) ||
    /[:#\[\]{},&*!|>'"%@`\n]/.test(str) ||
    str.startsWith(" ") ||
    str.endsWith(" ")
  ) {
    return JSON.stringify(str);
  }
  return str;
}

export function stringifyYaml(data, indent = 0) {
  const pad = " ".repeat(indent);
  if (data === null || data === undefined) return `${pad}null`;
  if (typeof data !== "object") return `${pad}${formatScalar(data)}`;

  if (Array.isArray(data)) {
    if (data.length === 0) return `${pad}[]`;
    return data
      .map((item) => {
        if (item !== null && typeof item === "object" && !Array.isArray(item)) {
          const entries = Object.entries(item);
          if (entries.length === 0) return `${pad}- {}`;
          const [firstKey, firstVal] = entries[0];
          const firstLine =
            firstVal !== null && typeof firstVal === "object"
              ? `${pad}- ${firstKey}:\n${stringifyYaml(firstVal, indent + 4)}`
              : `${pad}- ${firstKey}: ${formatScalar(firstVal)}`;
          const rest = entries
            .slice(1)
            .map(([k, v]) =>
              v !== null && typeof v === "object"
                ? `${pad}  ${k}:\n${stringifyYaml(v, indent + 4)}`
                : `${pad}  ${k}: ${formatScalar(v)}`,
            );
          return [firstLine, ...rest].join("\n");
        }
        return `${pad}- ${formatScalar(item)}`;
      })
      .join("\n");
  }

  const entries = Object.entries(data).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return `${pad}{}`;
  return entries
    .map(([key, value]) => {
      const safeKey = /^[A-Za-z0-9_.-]+$/.test(key) ? key : JSON.stringify(key);
      if (value !== null && typeof value === "object") {
        if ((Array.isArray(value) && value.length === 0) || (!Array.isArray(value) && Object.keys(value).length === 0)) {
          return `${pad}${safeKey}: ${Array.isArray(value) ? "[]" : "{}"}`;
        }
        return `${pad}${safeKey}:\n${stringifyYaml(value, indent + 2)}`;
      }
      return `${pad}${safeKey}: ${formatScalar(value)}`;
    })
    .join("\n");
}
