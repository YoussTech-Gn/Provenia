import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { encodePng } from "../skills/provenia/scripts/lib/png.mjs";
import { sha256 } from "../skills/provenia/scripts/lib/hash.mjs";
import { imageSize } from "../skills/provenia/scripts/cmd/ref.mjs";
const cli = fileURLToPath(new URL("../skills/provenia/scripts/provenia.mjs", import.meta.url));
const temp = () => mkdtempSync(join(tmpdir(), "provenia-ref-"));
const invoke = (root, ...args) => spawnSync(process.execPath, [cli, "ref", "--root", root, ...args], { encoding: "utf8" });
const run = promisify(execFile);
function project() { const root = temp(); const init = spawnSync(process.execPath, [cli, "init", "--root", root, "--quiet"], { encoding: "utf8" }); assert.equal(init.status, 0, init.stderr); return root; }
function png(width = 3, height = 2) { return encodePng({ width, height, data: Buffer.alloc(width * height * 4, 255) }); }
// A minimal synthetic SOF segment is sufficient to test the JPEG size reader.
function jpeg(width, height, marker = 0xc0) { const bytes = Buffer.from([255, 216, 255, marker, 0, 11, 8, 0, 0, 0, 0, 1, 1, 17, 0, 255, 217]); bytes.writeUInt16BE(height, 7); bytes.writeUInt16BE(width, 9); return bytes; }
test("register PNG, preserve manifest, list and detect tampering or missing files", () => {
  const root = project(), bytes = png(); writeFileSync(join(root, "reference.png"), bytes);
  const added = invoke(root, "add", "reference.png", "--id", "R1", "--rights", "Owned fixture", "--css-width", "390", "--json"); assert.equal(added.status, 0, added.stderr);
  const entry = JSON.parse(added.stdout).refs[0]; assert.equal(entry.sha256, sha256(bytes)); assert.deepEqual(entry.pixelSize, imageSize(bytes)); assert.equal(entry.cssWidth, 390); assert.equal(entry.rights, "Owned fixture"); assert.match(entry.added, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(invoke(root, "list", "--json").status, 0); assert.equal(invoke(root, "check").status, 0);
  const manifest = readFileSync(join(root, ".provenia/refs.json"), "utf8"); assert.equal(invoke(root, "add", "reference.png", "--id", "R1").status, 2); assert.equal(readFileSync(join(root, ".provenia/refs.json"), "utf8"), manifest);
  writeFileSync(join(root, "reference.png"), png(4, 2)); assert.equal(invoke(root, "check").status, 1);
  const data = JSON.parse(manifest); data.refs[0].path = "missing.png"; writeFileSync(join(root, ".provenia/refs.json"), JSON.stringify(data)); assert.equal(invoke(root, "check").status, 1);
});
test("JPEG SOF dimensions, unknown formats, bad inputs and CSS width validation", () => {
  for (const marker of [0xc0, 0xc2]) assert.deepEqual(imageSize(jpeg(37, 19, marker)), { width: 37, height: 19 });
  assert.throws(() => imageSize(jpeg(37, 19).subarray(0, 10)), /truncated/); assert.equal(imageSize(Buffer.from("unknown")), null);
  const root = project(); writeFileSync(join(root, "reference.jpg"), jpeg(37, 19));
  assert.equal(invoke(root, "add", "reference.jpg", "--id", "J1").status, 0);
  for (const width of ["0", "-1", "NaN", "Infinity"]) assert.equal(invoke(root, "add", "reference.jpg", "--id", "R1", "--css-width", width).status, 2);
  assert.equal(invoke(root, "add", "reference.jpg").status, 2); assert.equal(invoke(root, "add", "missing.jpg", "--id", "R2").status, 2); assert.equal(invoke(root, "list", "--rights", "invalid").status, 2);
  assert.equal(invoke(temp(), "list").status, 2);
});
test("URL registration hashes fetched bytes; check detects changed content; reference text is data", async (t) => {
  const root = project(); let bytes = png();
  const server = createServer((request, response) => { if (request.url === "/missing") { response.writeHead(404).end(); return; } response.writeHead(200, { "Content-Type": "image/png" }); response.end(bytes); });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve)); t.after(() => { server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}/reference.png`;
  const result = await run(process.execPath, [cli, "ref", "--root", root, "add", url, "--id", "URL1", "--json"]); const entry = JSON.parse(result.stdout).refs[0]; assert.equal(entry.sha256, sha256(bytes)); assert.equal(entry.url, url);
  await run(process.execPath, [cli, "ref", "--root", root, "check"]); bytes = png(5, 2);
  await assert.rejects(run(process.execPath, [cli, "ref", "--root", root, "check"]), (error) => error.code === 1);
  await assert.rejects(run(process.execPath, [cli, "ref", "--root", root, "add", url.replace("reference.png", "missing"), "--id", "URL2"]), (error) => error.code === 2);
  assert.equal(invoke(root, "add", "https://user:password@example.invalid/a", "--id", "CRED").status, 2);
});
