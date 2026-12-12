// Positions, comment blanking, and small scanners shared by the lint tokenizers.
// blankComments keeps the string the same length and keeps newlines, so indexes still map to line/column.

export function locator(source) {
  const starts = [0];
  for (let i = 0; i < source.length; i++) if (source[i] === "\n") starts.push(i + 1);
  return (index) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return { line: lo + 1, column: index - starts[lo] + 1 };
  };
}

export function blankComments(source) {
  let out = "";
  let i = 0;
  while (i < source.length) {
    if (source[i] === "/" && source[i + 1] === "/") {
      out += "  ";
      i += 2;
      while (i < source.length && source[i] !== "\n") { out += " "; i++; }
      continue;
    }
    if (source[i] === "/" && source[i + 1] === "*") {
      out += "  ";
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
        out += source[i] === "\n" ? "\n" : " ";
        i++;
      }
      if (i < source.length) { out += "  "; i += 2; }
      continue;
    }
    const q = source[i];
    if (q === "'" || q === '"') {
      out += source[i++];
      while (i < source.length && source[i] !== q) {
        if (source[i] === "\\") {
          out += source[i++];
          if (i < source.length) out += source[i++];
          continue;
        }
        out += source[i++];
      }
      if (i < source.length) out += source[i++];
      continue;
    }
    out += source[i++];
  }
  return out;
}

export function kebab(prop) {
  return String(prop).replace(/([A-Z])/g, "-$1").replace(/^-/, "").toLowerCase();
}

export function skipWs(source, i) {
  while (i < source.length && /\s/.test(source[i])) i++;
  return i;
}

export function readString(source, i) {
  const q = source[i];
  let value = "";
  let j = i + 1;
  while (j < source.length && source[j] !== q) {
    if (source[j] === "\\") {
      j++;
      if (j < source.length) value += source[j++];
      continue;
    }
    value += source[j++];
  }
  return { value, end: j < source.length ? j + 1 : j };
}

export function splitClasses(text) {
  const out = [];
  let buf = "";
  let depth = 0;
  for (const c of String(text)) {
    if (c === "[" || c === "(") depth++;
    else if ((c === "]" || c === ")") && depth > 0) depth--;
    else if (/\s/.test(c) && depth === 0) {
      if (buf) out.push(buf);
      buf = "";
      continue;
    }
    buf += c;
  }
  if (buf) out.push(buf);
  return out;
}

export function hasArabic(text) {
  return /[\u0600-\u06FF]/.test(text ?? "");
}

export const MAGIC_PADDING = new Set([20, 24, 40, 44, 47, 50, 59]);

export function relPosix(root, file) {
  if (!root || file === root) return file;
  let rel = file;
  if (file.startsWith(root)) rel = file.slice(root.length).replace(/^[/\\]/, "");
  return rel.split("\\").join("/");
}
