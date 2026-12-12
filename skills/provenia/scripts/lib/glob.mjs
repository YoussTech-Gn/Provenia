// Minimal glob matching (no dependencies): "**" any depth, "*" within a segment, "?" one char,
// "{a,b}" alternatives. Paths use "/" separators and are relative to the root.
import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const SKIP = new Set(["node_modules", ".git", "dist", "build", ".next", ".expo", "coverage", ".provenia"]);

export function globToRegExp(glob) {
  let re = "", i = 0;
  while (i < glob.length) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      i += 2;
      if (glob[i] === "/") { re += "(?:.*/)?"; i++; } else re += ".*";
      continue;
    }
    if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else if (c === "{") {
      const end = glob.indexOf("}", i);
      re += `(?:${glob.slice(i + 1, end).split(",").map(escape).join("|")})`;
      i = end;
    } else re += escape(c);
    i++;
  }
  return new RegExp(`^${re}$`);
}
function escape(s) { return s.replace(/[.+^$()|[\]\\]/g, "\\$&"); }

export function listFiles(root, skip = SKIP) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (skip.has(name)) continue;
      const p = join(dir, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else out.push(relative(root, p).split(sep).join("/"));
    }
  };
  walk(root);
  return out.sort();
}

export function matchFiles(root, globs, options) {
  const res = globs.map(globToRegExp);
  return listFiles(root, options?.skip).filter((f) => res.some((r) => r.test(f)));
}
