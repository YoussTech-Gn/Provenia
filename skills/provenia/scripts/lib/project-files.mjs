// Static project inspection: never imports or evaluates project configuration.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

export function text(path) {
  try { return readFileSync(path, "utf8"); }
  catch (error) { if (["ENOENT", "ENOTDIR"].includes(error.code)) return ""; throw error; }
}
export function json(path) { const value = text(path); return value ? JSON.parse(value) : null; }
export function files(root, prefix = "") {
  const result = [];
  for (const entry of readdirSync(join(root, prefix), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, "en"))) {
    if (["node_modules", ".git", ".provenia", ".next", "dist", "build", ".expo"].includes(entry.name) || entry.isSymbolicLink()) continue;
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) result.push(...files(root, path));
    else if (entry.isFile()) result.push(path);
  }
  return result;
}
export function projectRoots(root) {
  const roots = [root];
  for (const folder of ["apps", "packages"]) {
    const parent = join(root, folder);
    if (!existsSync(parent)) continue;
    for (const entry of readdirSync(parent, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, "en"))) {
      if (entry.isDirectory() && !entry.isSymbolicLink() && existsSync(join(parent, entry.name, "package.json"))) roots.push(join(parent, entry.name));
    }
  }
  return roots;
}
export const slashRelative = (root, path) => relative(root, path).replaceAll("\\", "/");
