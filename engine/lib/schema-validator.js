/**
 * Lightweight JSON Schema validator covering the subset used by OmniTask schemas:
 * type, const, enum, required, properties, additionalProperties, items,
 * minLength, maxLength, minimum, maximum, minItems, pattern.
 */

export function validateSchema(data, schema, pointer = "$") {
  const errors = [];

  if (!schema || typeof schema !== "object") return { valid: true, errors };

  if (schema.const !== undefined && data !== schema.const) {
    errors.push(`${pointer}: expected const ${JSON.stringify(schema.const)}, got ${JSON.stringify(data)}`);
    return { valid: false, errors };
  }

  if (schema.enum && !schema.enum.includes(data)) {
    errors.push(`${pointer}: expected one of ${JSON.stringify(schema.enum)}, got ${JSON.stringify(data)}`);
    return { valid: false, errors };
  }

  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const matches = types.some((t) => {
      if (t === "null") return data === null;
      if (t === "array") return Array.isArray(data);
      if (t === "object") return data !== null && typeof data === "object" && !Array.isArray(data);
      if (t === "integer") return typeof data === "number" && Number.isInteger(data);
      if (t === "number") return typeof data === "number" && !Number.isNaN(data);
      return typeof data === t;
    });
    if (!matches) {
      errors.push(`${pointer}: expected type ${types.join("|")}, got ${data === null ? "null" : Array.isArray(data) ? "array" : typeof data}`);
      return { valid: false, errors };
    }
  }

  if (typeof data === "string") {
    if (schema.minLength !== undefined && data.length < schema.minLength) {
      errors.push(`${pointer}: string length ${data.length} < minLength ${schema.minLength}`);
    }
    if (schema.maxLength !== undefined && data.length > schema.maxLength) {
      errors.push(`${pointer}: string length ${data.length} > maxLength ${schema.maxLength}`);
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(data)) {
      errors.push(`${pointer}: string ${JSON.stringify(data)} does not match pattern ${schema.pattern}`);
    }
  }

  if (typeof data === "number") {
    if (schema.minimum !== undefined && data < schema.minimum) {
      errors.push(`${pointer}: number ${data} < minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && data > schema.maximum) {
      errors.push(`${pointer}: number ${data} > maximum ${schema.maximum}`);
    }
  }

  if (Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push(`${pointer}: array length ${data.length} < minItems ${schema.minItems}`);
    }
    if (schema.items) {
      data.forEach((item, index) => {
        const res = validateSchema(item, schema.items, `${pointer}[${index}]`);
        errors.push(...res.errors);
      });
    }
  }

  if (data !== null && typeof data === "object" && !Array.isArray(data)) {
    if (Array.isArray(schema.required)) {
      for (const req of schema.required) {
        if (!(req in data) || data[req] === undefined) {
          errors.push(`${pointer}: missing required property "${req}"`);
        }
      }
    }
    const props = schema.properties ?? {};
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) continue;
      if (key in props) {
        const res = validateSchema(value, props[key], `${pointer}.${key}`);
        errors.push(...res.errors);
      } else if (schema.additionalProperties === false) {
        errors.push(`${pointer}: unexpected property "${key}"`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
