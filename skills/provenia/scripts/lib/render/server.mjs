import { createServer } from "node:http";
import { createReadStream, readFileSync } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { resolve, relative, isAbsolute, sep, extname, join } from "node:path";
import { UsageError } from "../args.mjs";
import { sha256 } from "../hash.mjs";

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff": "font/woff", ".woff2": "font/woff2" };
const inside = (root, path) => { const rel = relative(root, path); return !isAbsolute(rel) && rel !== ".." && !rel.startsWith(`..${sep}`); };

export async function serveLocal(target, rootOption) {
  const absolute = resolve(target);
  let info;
  try { info = await stat(absolute); } catch { throw new UsageError(`target does not exist: ${target}`); }
  const root = await realpath(resolve(rootOption ?? (info.isDirectory() ? absolute : resolve(absolute, ".."))));
  if (!(await stat(root)).isDirectory()) throw new UsageError("--root must be a directory");
  if (!inside(root, await realpath(absolute))) throw new UsageError("target must be inside --root");
  const inputs = new Map();
  const handler = async (req, res) => {
    try {
      if (!["GET", "HEAD"].includes(req.method)) { res.writeHead(405).end(); return; }
      const raw = req.url.split(/[?#]/)[0];
      const pathname = decodeURIComponent(raw);
      let path = resolve(root, `.${pathname}`);
      if (!inside(root, path) || pathname.includes("\0") || pathname.includes("\\")) { res.writeHead(403).end(); return; }
      path = await realpath(path);
      if (!inside(root, path)) { res.writeHead(403).end(); return; }
      let file = await stat(path);
      if (file.isDirectory()) { path = await realpath(join(path, "index.html")); file = await stat(path); }
      if (!inside(root, path) || !file.isFile()) { res.writeHead(403).end(); return; }
      inputs.set(path, { path: relative(root, path).split(sep).join("/"), sha256: sha256(readFileSync(path)) });
      res.writeHead(200, { "Content-Type": types[extname(path)] ?? "application/octet-stream", "Content-Length": file.size, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
      if (req.method === "HEAD") res.end();
      else { const stream = createReadStream(path); stream.on("error", () => res.destroy()); stream.pipe(res); }
    } catch (error) { res.writeHead(error instanceof URIError ? 400 : 404).end(); }
  };
  let server;
  let port;
  for (let candidate = 5400; candidate <= 5499; candidate++) {
    const current = createServer((req, res) => { handler(req, res).catch(() => res.destroy()); });
    try {
      await new Promise((resolve, reject) => { current.once("error", reject); current.listen(candidate, "127.0.0.1", resolve); });
      server = current; port = candidate; break;
    } catch (error) { current.close(); if (!["EADDRINUSE", "EACCES"].includes(error.code)) throw error; }
  }
  if (!server) throw new Error("no free static-server port in 5400–5499");
  const path = relative(root, absolute).split(sep).map(encodeURIComponent).join("/");
  return { url: `http://127.0.0.1:${port}/${path}${info.isDirectory() && path ? "/" : ""}`, root, inputs,
    close: () => new Promise((resolve, reject) => { server.closeAllConnections(); server.close((error) => error ? reject(error) : resolve()); }) };
}
