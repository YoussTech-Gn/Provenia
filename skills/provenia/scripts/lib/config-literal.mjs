// Read a data literal from JS/TS without evaluating code. Unsupported syntax
// (calls, identifiers, spreads, template expressions) stays unknown.
export function configLiteral(source, name) {
  const match = new RegExp(`(?:\\b${name}|["']${name}["'])\\s*:\\s*`).exec(source);
  if (!match) return null;
  let at = match.index + match[0].length;
  function whitespace() {
    for (;;) {
      const start = at;
      while (/\s/.test(source[at] ?? "") && at < source.length) at++;
      if (source.slice(at, at + 2) === "//") { at = source.indexOf("\n", at); if (at < 0) at = source.length; }
      if (source.slice(at, at + 2) === "/*") { const end = source.indexOf("*/", at + 2); if (end < 0) throw new Error("unterminated comment"); at = end + 2; }
      if (start === at) return;
    }
  }
  function string() {
    const quote = source[at++]; let result = "";
    while (at < source.length) {
      const char = source[at++];
      if (char === quote) return result;
      if (char === "\\") {
        const escaped = source[at++];
        if (![quote, "\\", "n", "r", "t"].includes(escaped)) throw new Error("unsupported escape");
        result += ({ n: "\n", r: "\r", t: "\t" })[escaped] ?? escaped;
      } else result += char;
    }
    throw new Error("unterminated string");
  }
  function value(depth = 0) {
    if (depth > 20) throw new Error("literal nesting limit");
    whitespace(); const char = source[at];
    if (char === '"' || char === "'") return string();
    if (char === "[" || char === "{") {
      at++; const array = char === "[", end = array ? "]" : "}", result = array ? [] : Object.create(null);
      whitespace();
      while (source[at] !== end) {
        if (array) result.push(value(depth + 1));
        else {
          whitespace(); let key;
          if (source[at] === '"' || source[at] === "'") key = string();
          else { key = /^[A-Za-z_$][\w$]*/.exec(source.slice(at))?.[0]; if (key === undefined) throw new Error("unsupported key"); at += key.length; }
          whitespace(); if (source[at++] !== ":") throw new Error("expected colon"); result[key] = value(depth + 1);
        }
        whitespace(); if (source[at] === end) break;
        if (source[at++] !== ",") throw new Error("expected comma"); whitespace();
      }
      at++; return result;
    }
    const primitive = /^(true|false|null|-?\d+(?:\.\d+)?)(?![\w$.])/.exec(source.slice(at));
    if (!primitive) throw new Error("computed value");
    at += primitive[0].length; return JSON.parse(primitive[0]);
  }
  try { const result = value(); whitespace(); if (!/[,}\]]/.test(source[at] ?? "") && at !== source.length) return null; return result; }
  catch { return null; }
}
