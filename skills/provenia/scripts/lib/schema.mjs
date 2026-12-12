// Minimal JSON Schema (2020-12 subset) validator, no dependencies. Supported keywords:
// $ref (local "#/$defs/..."), type, enum, const, required, properties, additionalProperties (boolean
// or schema), items, minItems, minLength, maxLength, pattern, minimum, maximum, anyOf, format "date",
// "date-time". Schemas in assets/schemas/ must stay inside this subset (tests enforce it).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SKILL_DIR } from "./envelope.mjs";

export const SUPPORTED = new Set(["$schema", "$id", "$defs", "$ref", "title", "description", "type", "enum", "const", "required", "properties",
  "additionalProperties", "items", "minItems", "minLength", "maxLength", "pattern", "minimum", "maximum", "anyOf", "format", "default"]);

export function loadSchema(name) {
  return JSON.parse(readFileSync(join(SKILL_DIR, "assets/schemas", `${name}.schema.json`), "utf8"));
}

const typeOf = (v) => v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v;
const typeOk = (v, t) => (Array.isArray(t) ? t : [t]).some((x) => x === typeOf(v) || (x === "number" && typeof v === "number"));

export function validate(value, schema, root = schema, path = "$", errors = []) {
  if (schema.$ref) {
    const target = schema.$ref.replace(/^#\//, "").split("/").reduce((o, k) => o?.[k], root);
    if (!target) { errors.push(`${path}: unresolved $ref ${schema.$ref}`); return errors; }
    return validate(value, target, root, path, errors);
  }
  if (schema.anyOf) {
    if (!schema.anyOf.some((s) => validate(value, s, root, path, []).length === 0)) errors.push(`${path}: matches none of anyOf`);
  }
  if (schema.type && !typeOk(value, schema.type)) { errors.push(`${path}: expected ${schema.type}, got ${typeOf(value)}`); return errors; }
  if (schema.enum && !schema.enum.some((e) => e === value)) errors.push(`${path}: ${JSON.stringify(value)} not in ${JSON.stringify(schema.enum)}`);
  if ("const" in schema && schema.const !== value) errors.push(`${path}: must equal ${JSON.stringify(schema.const)}`);
  if (typeof value === "string") {
    if (schema.minLength != null && value.length < schema.minLength) errors.push(`${path}: shorter than ${schema.minLength}`);
    if (schema.maxLength != null && value.length > schema.maxLength) errors.push(`${path}: longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) errors.push(`${path}: does not match ${schema.pattern}`);
    if (schema.format === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) errors.push(`${path}: not a date`);
    if (schema.format === "date-time" && Number.isNaN(Date.parse(value))) errors.push(`${path}: not a date-time`);
  }
  if (typeof value === "number") {
    if (schema.minimum != null && value < schema.minimum) errors.push(`${path}: below ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) errors.push(`${path}: above ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) errors.push(`${path}: fewer than ${schema.minItems} items`);
    if (schema.items) value.forEach((v, i) => validate(v, schema.items, root, `${path}[${i}]`, errors));
  }
  if (typeOf(value) === "object") {
    for (const k of schema.required ?? []) if (!(k in value)) errors.push(`${path}: missing ${k}`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties?.[k]) validate(v, schema.properties[k], root, `${path}.${k}`, errors);
      else if (schema.additionalProperties === false) errors.push(`${path}: unexpected property ${k}`);
      else if (typeof schema.additionalProperties === "object") validate(v, schema.additionalProperties, root, `${path}.${k}`, errors);
    }
  }
  return errors;
}

// Keywords used anywhere in a schema that this validator does not support.
export function unsupportedKeywords(schema, found = new Set()) {
  if (Array.isArray(schema)) { schema.forEach((s) => unsupportedKeywords(s, found)); return found; }
  if (!schema || typeof schema !== "object") return found;
  for (const [k, v] of Object.entries(schema)) {
    if (!SUPPORTED.has(k)) found.add(k);
    if (k === "properties" || k === "$defs") Object.values(v).forEach((s) => unsupportedKeywords(s, found));
    else if (["items", "additionalProperties"].includes(k) && typeof v === "object") unsupportedKeywords(v, found);
    else if (k === "anyOf") unsupportedKeywords(v, found);
  }
  return found;
}
