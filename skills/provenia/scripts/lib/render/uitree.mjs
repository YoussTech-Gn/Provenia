// Parse the subset of XML emitted by uiautomator. No DTD or external entities.
const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function decode(value) {
  return value.replace(/&([^;]+);|&/g, (_, ref) => {
    if (Object.hasOwn(entities, ref)) return entities[ref];
    if (/^#(?:x[\da-f]+|\d+)$/i.test(ref ?? "")) {
      const code = ref[1].toLowerCase() === "x" ? Number.parseInt(ref.slice(2), 16) : Number(ref.slice(1));
      if (code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff)) return String.fromCodePoint(code);
    }
    throw new Error("invalid XML entity");
  });
}

export function parseBounds(value) {
  const match = /^\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]$/.exec(value ?? "");
  if (!match) return null;
  const rect = match.slice(1).map(Number);
  return rect.every(Number.isSafeInteger) && rect[0] <= rect[2] && rect[1] <= rect[3] ? rect : null;
}

export function parseUiTree(xml) {
  const nodes = [], stack = [];
  const tokens = /\s+|<!--[\s\S]*?-->|<\?xml\s+[^?]*\?>|<(\/?)(hierarchy|node)((?:[^<>"']|"[^"]*"|'[^']*')*)>/gy;
  const attribute = /\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gy;
  let root = false, at = 0;
  while (at < xml.length) {
    tokens.lastIndex = at;
    const token = tokens.exec(xml);
    if (!token) throw new Error("invalid UI hierarchy XML");
    at = tokens.lastIndex;
    const [, closing, name, fields] = token;
    if (!name) continue;
    if (closing) {
      if (fields.trim() || stack.pop()?.name !== name) throw new Error("unbalanced UI hierarchy");
      continue;
    }
    if (name === "hierarchy") {
      if (root || stack.length) throw new Error("unexpected UI hierarchy root");
      root = true;
    } else if (!stack.length) {
      throw new Error("UI node outside the hierarchy");
    }
    const selfClosing = /\/\s*$/.test(fields);
    const raw = selfClosing ? fields.replace(/\/\s*$/, "") : fields;
    const values = Object.create(null);
    attribute.lastIndex = 0;
    while (raw.slice(attribute.lastIndex).trim()) {
      const field = attribute.exec(raw);
      if (!field || Object.hasOwn(values, field[1])) throw new Error("invalid UI hierarchy attribute");
      values[field[1]] = decode(field[2] ?? field[3]);
    }
    let index = null;
    if (name === "node") {
      const bounds = parseBounds(values.bounds);
      if (!bounds || !["true", "false"].includes(values.clickable)) throw new Error("invalid UI node bounds or clickable flag");
      index = nodes.length;
      nodes.push({ bounds, resourceId: values["resource-id"] ?? "", contentDesc: values["content-desc"] ?? "",
        text: values.text ?? "", clickable: values.clickable === "true", focusable: values.focusable === "true" ? true : values.focusable === "false" ? false : undefined,
        package: values.package ?? "", parent: stack.at(-1).index });
    }
    if (!selfClosing) stack.push({ name, index });
  }
  if (!root || stack.length || !nodes.length) throw new Error("incomplete UI hierarchy");
  return nodes;
}
