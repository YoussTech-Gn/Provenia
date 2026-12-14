import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, writeFileSync, readFileSync, mkdirSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { resolveBackend, findChromium } from "../skills/provenia/scripts/lib/browser.mjs";
import { CDP } from "../skills/provenia/scripts/lib/cdp.mjs";
import { serveLocal } from "../skills/provenia/scripts/lib/render/server.mjs";
import { resolveWidths, MANDATORY_WIDTHS, stylesheetMedia } from "../skills/provenia/scripts/lib/render/widths.mjs";
import { layoutProbe, compareMirror } from "../skills/provenia/scripts/lib/render/probes.mjs";
import { CHECKS, RTL_CHECKS, deterministicBootstrap } from "../skills/provenia/scripts/cmd/render.mjs";
import { validate, loadSchema } from "../skills/provenia/scripts/lib/schema.mjs";
import { sha256 } from "../skills/provenia/scripts/lib/hash.mjs";
import { makeProjects } from "./fixtures/projects/make-projects.mjs";
import { runInNewContext } from "node:vm";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cli = join(repo, "skills/provenia/scripts/provenia.mjs");
const fixture = (name) => join(repo, "tests/fixtures/web", name);
const temporary = (t) => { const dir = mkdtempSync(join(tmpdir(), "provenia-render-test-")); t.after(() => rmSync(dir, { recursive: true, force: true })); return dir; };
const run = (target, dir, ...args) => spawnSync(process.execPath, [cli, "render", target, "--out", dir, "--json", ...args], { cwd: repo, encoding: "utf8", timeout: 120000 });

const rnWebLimit = "Web rendering of the same code; native checks NOT_TESTED";
test("rn-web labels the web fixture and leaves Android unverified under G19", (t) => {
  const dir = temporary(t);
  makeProjects(dir);
  const root = join(dir, "mobile-rnweb-only");
  rmSync(join(root, ".provenia/runs/w1/render-rnweb.json"));
  const exportDir = join(root, "dist");
  mkdirSync(exportDir);
  copyFileSync(join(fixture("render-rtl-good"), "index.html"), join(exportDir, "index.html"));
  const backend = resolveBackend("auto").backend;
  const args = [cli, "render", exportDir, "--target", "rn-web", "--root", root, "--backend", backend, "--json"];
  const render = spawnSync(process.execPath, args, { cwd: repo, encoding: "utf8", timeout: 120000 });
  assert.ok((backend === "none" ? [3] : [0, 1]).includes(render.status), render.stderr);
  const env = JSON.parse(render.stdout);
  assert.deepEqual(validate(env, loadSchema("envelope")), []);
  assert.equal(env.surface, "rn-web");
  assert.ok(env.limits.length && env.limits.every((limit) => limit.includes(rnWebLimit)));
  assert.ok(env.checks.length && env.checks.every(({ id }) => id.startsWith("render-")));
  if (backend !== "none") {
    assert.ok(env.checks.some(({ status }) => status === "PASS"));
    const blocking = env.checks.some(({ status, blocking }) => status === "FAIL" && blocking);
    assert.equal(render.status, blocking ? 1 : 0);
  }

  const gate = spawnSync(process.execPath, [cli, "gate", "--root", root], { encoding: "utf8" });
  assert.equal(gate.status, 10, gate.stderr);
  assert.match(gate.stdout, /android=UNVERIFIED_DRAFT/);
  const details = JSON.parse(readFileSync(join(root, ".provenia/gate.json"), "utf8"));
  assert.ok(details.rules.some(({ id, outcome, surface }) => id === "G19" && outcome === "fail" && surface === "android"));
});

test("rn-web accepts an Expo web server URL and preserves no-browser reporting", (t) => {
  const render = run("http://localhost:8081/", temporary(t), "--target", "rn-web", "--backend", "none");
  assert.equal(render.status, 3, render.stderr);
  const env = JSON.parse(render.stdout);
  assert.equal(env.surface, "rn-web");
  assert.ok(env.checks.every(({ status, reason }) => status === "SKIPPED" && reason === "no-browser"));
  assert.ok(env.limits.every((limit) => limit.includes(rnWebLimit)));
});

test("backend selection honors priority and explicit choices without launching", () => {
  const calls = [];
  const options = { playwright: () => { calls.push("playwright"); return { backend: "playwright" }; }, chromium: () => { calls.push("cdp"); return "/existing/browser"; } };
  assert.equal(resolveBackend("auto", options).backend, "playwright");
  assert.deepEqual(calls, ["playwright"]);
  calls.length = 0;
  assert.equal(resolveBackend("cdp", options).backend, "cdp");
  assert.deepEqual(calls, ["cdp"]);
  calls.length = 0;
  assert.equal(resolveBackend("none", options).backend, "none");
  assert.deepEqual(calls, []);
  assert.equal(resolveBackend("playwright", { ...options, playwright: () => null }).backend, "none");
  assert.equal(resolveBackend("auto", { playwright: () => null, chromium: () => null }).backend, "none");
  assert.throws(() => resolveBackend("unrecognized"), /invalid backend/);
});

test("CHROME_PATH takes precedence over platform locations", () => {
  assert.equal(findChromium({ env: { CHROME_PATH: process.execPath }, os: "linux" }), process.execPath);
});

test("CDP correlates responses, forwards events, times out and rejects on close", async () => {
  class Socket extends EventTarget {
    readyState = globalThis.WebSocket.OPEN;
    requests = [];
    send(text) { this.requests.push(JSON.parse(text)); }
    close() { this.readyState = globalThis.WebSocket.CLOSED; this.dispatchEvent(new Event("close")); }
    message(value) { this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(value) })); }
  }
  const socket = new Socket(), cdp = new CDP(socket, 50);
  const first = cdp.send("Page.enable"), second = cdp.send("Runtime.evaluate", { expression: "6 * 7" });
  socket.message({ id: socket.requests[1].id, result: { answer: 6 * 7 } });
  socket.message({ id: socket.requests[0].id, result: {} });
  assert.deepEqual(await first, {}); assert.deepEqual(await second, { answer: 6 * 7 });
  const loaded = cdp.waitFor("Page.loadEventFired");
  socket.message({ method: "Page.loadEventFired", params: { timestamp: 1 } });
  assert.deepEqual(await loaded, { timestamp: 1 });
  const failed = cdp.send("Page.navigate");
  socket.message({ id: socket.requests.at(-1).id, error: { message: "navigation rejected" } });
  await assert.rejects(failed, /navigation rejected/);
  await assert.rejects(cdp.send("Page.enable"), /timed out/);
  const pending = cdp.send("Page.enable"), waiting = cdp.waitFor("Page.loadEventFired");
  cdp.close();
  await assert.rejects(pending, /closed/); await assert.rejects(waiting, /closed/);
  assert.equal(cdp.pending.size, 0);
});

test("width resolution preserves mandatory widths, unit conversion, boundary pairs and cap", () => {
  const result = resolveWidths([600], ["(min-width: 40em)", "(max-width: 50rem)", "(min-width: 640px)"]);
  assert.deepEqual(result.widths, [...new Set([...MANDATORY_WIDTHS, 600, 40 * 16 - 1, 40 * 16, 50 * 16 - 1, 50 * 16])].sort((a, b) => a - b));
  assert.deepEqual(resolveWidths([], ["(min-width: 40em)"], "off").widths, MANDATORY_WIDTHS);
  assert.deepEqual(resolveWidths([], ["(max-width: 767.98px)"]).widths, [...new Set([...MANDATORY_WIDTHS, Math.ceil(767.98) - 1, Math.ceil(767.98)])].sort((a, b) => a - b));
  const capped = resolveWidths([], Array.from({ length: 20 }, (_, i) => `(min-width: ${500 + i * 10}px)`));
  assert.equal(capped.widths.length, 16);
  assert.ok(MANDATORY_WIDTHS.every((width) => capped.widths.includes(width)));
  assert.ok(capped.omitted.length > 0);
  assert.throws(() => resolveWidths("320,NaN"), /widths/);
  assert.throws(() => resolveWidths(Array.from({ length: 17 }, (_, i) => i + 1)), /cap/);
});

test("stylesheet probe recurses through groups and reports inaccessible sheets", () => {
  const document = { styleSheets: [{ cssRules: [{ media: { mediaText: "(min-width: 40em)" }, cssRules: [{ media: { mediaText: "(max-width: 800px)" } }] }] }, { href: "https://example.invalid/style.css", get cssRules() { throw new Error("security"); } }] };
  const result = runInNewContext(`(${stylesheetMedia})()`, { document });
  assert.deepEqual(JSON.parse(JSON.stringify(result)), { media: ["(min-width: 40em)", "(max-width: 800px)"], inaccessible: ["https://example.invalid/style.css"] });
});

test("static server serves modules, folders and HEAD while rejecting traversal", async (t) => {
  const root = temporary(t);
  mkdirSync(join(root, "nested"));
  writeFileSync(join(root, "nested/index.html"), "<p>static content</p>");
  writeFileSync(join(root, "module.mjs"), "export const answer = 6 * 7;\n");
  const local = await serveLocal(join(root, "nested"), root);
  t.after(() => local.close());
  assert.ok(Number(new URL(local.url).port) >= 5400 && Number(new URL(local.url).port) <= 5499);
  assert.equal(await (await fetch(local.url)).text(), "<p>static content</p>");
  const module = await fetch(new URL("/module.mjs", local.url));
  assert.match(module.headers.get("content-type"), /javascript/);
  assert.equal(await module.text(), "export const answer = 6 * 7;\n");
  assert.equal(await (await fetch(local.url, { method: "HEAD" })).text(), "");
  assert.equal((await fetch(new URL("/%2e%2e%2fsecret", local.url))).status, 403);
  assert.equal((await fetch(new URL("/%5csecret", local.url))).status, 403);
  assert.equal((await fetch(new URL("/%ZZ", local.url))).status, 400);
  assert.equal((await fetch(local.url, { method: "POST" })).status, 405);
  await assert.rejects(serveLocal(root, join(root, "nested")), /inside/);
});

test("static server chooses the next port when the first is busy", async (t) => {
  const root = temporary(t); writeFileSync(join(root, "index.html"), "content");
  const a = await serveLocal(root); t.after(() => a.close());
  const b = await serveLocal(root); t.after(() => b.close());
  assert.notEqual(new URL(a.url).port, new URL(b.url).port);
});

test("static server rejects a symlink escaping its root", async (t) => {
  const root = temporary(t), outside = temporary(t);
  writeFileSync(join(root, "index.html"), "content"); writeFileSync(join(outside, "secret.txt"), "outside");
  try { symlinkSync(outside, join(root, "escape"), process.platform === "win32" ? "junction" : "dir"); }
  catch (error) { if (["EPERM", "EACCES"].includes(error.code)) { t.skip("OS does not permit creating test symlinks"); return; } throw error; }
  const local = await serveLocal(root); t.after(() => local.close());
  assert.equal((await fetch(new URL("/escape/secret.txt", local.url))).status, 403);
});

test("backend none always writes a valid web envelope, every check skipped, exit 3", (t) => {
  const dir = temporary(t);
  const result = run(fixture("overflow-320"), dir, "--backend", "none", "--rtl", "on");
  assert.equal(result.status, 3, result.stderr);
  const env = JSON.parse(result.stdout);
  assert.deepEqual(validate(env, loadSchema("envelope")), []);
  assert.equal(env.surface, "web");
  assert.deepEqual(env.checks.map((c) => c.id), [...CHECKS, ...RTL_CHECKS]);
  assert.ok(env.checks.every((c) => c.status === "SKIPPED" && c.reason === "no-browser"));
  assert.deepEqual(JSON.parse(readFileSync(join(dir, "render.json"), "utf8")), env);
});

test("render rejects unknown targets and malformed flags as usage errors", (t) => {
  const dir = temporary(t);
  for (const args of [["--target", "unknown"], ["--compare-ref", "R1"], ["--widths", "0"], ["--height", "0"], ["--state", "bad=no-query-prefix"], ["--backend", "invalid"]]) {
    assert.equal(run(fixture("overflow-320"), dir, ...args).status, 2, args.join(" "));
  }
});

test("deterministic bootstrap fixes app-visible random and Date while preserving constructors", () => {
  const result = runInNewContext(`(${deterministicBootstrap})(); [Math.random(), Date.now(), new Date().toISOString(), new Date(0).getTime(), new Date() instanceof Date, Date.parse('2026-01-15T10:00:00Z')]`);
  assert.deepEqual(Array.from(result), [0.5, Date.parse("2026-01-15T10:00:00Z"), "2026-01-15T10:00:00.000Z", 0, true, Date.parse("2026-01-15T10:00:00Z")]);
});

// A tiny DOM supplies measurements; no browser or external DOM package is needed.
function fakePage({ overflow = false, clipped = false, variable = false, rtl = false, badArabic = false } = {}) {
  const defaults = { display: "block", visibility: "visible", opacity: "1", overflowX: "visible", overflowY: "visible", textOverflow: "clip", webkitLineClamp: "none", color: "rgb(0, 0, 0)", backgroundColor: "rgb(255, 255, 255)", backgroundImage: "none", filter: "none", backdropFilter: "none", mixBlendMode: "normal", textShadow: "none", fontFamily: "Arial", fontSize: "16px", fontWeight: "400", direction: rtl ? "rtl" : "ltr", textAlign: "start", letterSpacing: "normal", textTransform: "none", fontStyle: "normal", lineHeight: "27.2px", paddingRight: "0px", borderRightWidth: "0px" };
  const element = (tag, text, box, css = {}) => ({ nodeType: 1, tagName: tag, parentElement: null, childNodes: text ? [{ nodeType: 3, textContent: text }] : [], children: [], scrollWidth: box.width, clientWidth: box.width, scrollHeight: box.height, clientHeight: box.height, css: { ...defaults, ...css }, getBoundingClientRect: () => ({ ...box, right: box.x + box.width, bottom: box.y + box.height }), matches: () => false, closest: () => null, contains(other) { return this.children.some((c) => c === other || c.contains(other)); } });
  const html = element("HTML", "", { x: 0, y: 0, width: 320, height: 900 });
  const body = element("BODY", "", { x: 0, y: 0, width: 320, height: 900 });
  const p = element("P", rtl ? "فقرة عربية" : "Measured text", { x: 0, y: 20, width: overflow ? 352 : 320, height: 40 }, { ...(variable ? { backgroundImage: "linear-gradient(black,white)" } : {}), ...(clipped ? { overflowX: "hidden" } : {}), ...(badArabic ? { direction: "ltr", letterSpacing: "2px", fontStyle: "italic", lineHeight: "10px" } : {}) });
  html.children = [body]; body.parentElement = html; body.children = [p]; p.parentElement = body;
  if (overflow) html.scrollWidth = p.scrollWidth;
  if (clipped) p.scrollWidth = p.clientWidth + 10;
  const document = { documentElement: html, body, fonts: [], images: [], querySelectorAll: () => [html, body, p], createRange: () => ({ selectNodeContents() {}, getClientRects: () => [{ top: 20, right: 320 }] }) };
  return { document, getComputedStyle: (el) => el.css };
}

const probe = (options) => JSON.parse(JSON.stringify(runInNewContext(`(${layoutProbe})(${JSON.stringify({ rtl: options.rtl })})`, fakePage(options))));
test("layout probe runs without a browser: measured overflow, clipping and contrast", () => {
  assert.equal(probe({}).checks.find((c) => c.id === "render-overflow-x").status, "PASS");
  assert.equal(probe({ overflow: true }).checks.find((c) => c.id === "render-overflow-x").status, "FAIL");
  assert.equal(probe({ clipped: true }).checks.find((c) => c.id === "render-clipped-text").status, "FAIL");
  assert.equal(probe({ variable: true }).checks.find((c) => c.id === "render-contrast-text").reason, "variable-background");
  assert.equal(probe({}).checks.find((c) => c.id === "render-contrast-text").evidence.ratio, (1 + 0.05) / (0 + 0.05));
});

test("Arabic probe distinguishes good direction and typography from measured violations", () => {
  const good = probe({ rtl: true });
  assert.ok(good.checks.filter((c) => RTL_CHECKS.includes(c.id)).every((c) => c.status === "PASS"));
  const bad = probe({ rtl: true, badArabic: true });
  for (const id of ["render-rtl-sentinel", "render-rtl-ltr-leak", "render-arabic-typography"]) assert.equal(bad.checks.find((c) => c.id === id).status, "FAIL");
});

test("mirror comparison uses stable DOM paths and the specified geometric tolerance", () => {
  const width = 320;
  const baseline = { direction: "rtl", boxes: [{ path: "0/1", x: width - 16 - 48, width: 48 }] };
  assert.deepEqual(compareMirror({ baseline, flipped: { boxes: [{ path: "0/1", x: 16, width: 48 }] }, width }), []);
  assert.equal(compareMirror({ baseline, flipped: { boxes: [{ path: "0/1", x: 40, width: 48 }] }, width }).length, 1);
});

test("real browser: overflow at 320 only, PNG hashes and valid envelope", { timeout: 120000 }, (t) => {
  const backend = resolveBackend();
  if (backend.backend === "none") { t.skip("no-browser: Chrome/Chromium/Edge or existing Playwright browser required"); return; }
  const dir = temporary(t), result = run(fixture("overflow-320"), dir, "--deterministic");
  assert.equal(result.status, 1, result.stderr);
  const env = JSON.parse(result.stdout);
  assert.deepEqual(validate(env, loadSchema("envelope")), []);
  assert.deepEqual(env.checks.filter((c) => c.id === "render-overflow-x" && c.status === "FAIL").map((c) => c.evidence.width), [Math.min(...MANDATORY_WIDTHS)]);
  for (const measurement of env.measurements.filter((m) => m.kind === "screenshot")) {
    const bytes = readFileSync(join(dir, measurement.value.path));
    assert.equal(sha256(bytes), measurement.value.sha256);
    assert.equal(bytes.readUInt32BE(16), measurement.value.width);
    assert.equal(bytes.readUInt32BE(20), measurement.value.height);
  }
  assert.equal(env.measurements.length, env.run.widths.initial.length * 2);
});

test("real browser: good RTL passes all RTL checks, bad RTL fails leak and typography", { timeout: 120000 }, (t) => {
  if (resolveBackend().backend === "none") { t.skip("no-browser: rendered RTL verification requires Chromium"); return; }
  for (const name of ["render-rtl-bad", "render-rtl-good"]) {
    const dir = temporary(t), result = run(fixture(name), dir, "--rtl", "on", "--breakpoints", "off");
    assert.ok([0, 1].includes(result.status), result.stderr);
    const env = JSON.parse(result.stdout);
    if (name.endsWith("good")) assert.ok(env.checks.filter((c) => RTL_CHECKS.includes(c.id)).every((c) => c.status === "PASS"), JSON.stringify(env.checks.filter((c) => RTL_CHECKS.includes(c.id))));
    else for (const id of ["render-rtl-ltr-leak", "render-arabic-typography"]) assert.ok(env.checks.some((c) => c.id === id && c.status === "FAIL"));
  }
});

test("real browser: boot determinism, console, targets, focus, images, contrast and motion", { timeout: 120000 }, (t) => {
  if (resolveBackend().backend === "none") { t.skip("no-browser: full rendered probe regression requires Chromium"); return; }
  const root = temporary(t), out = temporary(t);
  writeFileSync(join(root, "index.html"), `<!doctype html><html lang="en"><meta charset="utf-8"><title>Probe regressions</title>
  <style>
  * {box-sizing:border-box} body {margin:24px;font:16px/1.6 Arial,sans-serif;background:#fff;color:#000}
  button {width:16px;height:16px;padding:0;border:0;background:#eee;color:#000;outline:none;box-shadow:none}
  button:focus {outline:none;box-shadow:none}
  #cover {position:absolute;inset:0;z-index:10;background:#fff;width:80px;height:60px;pointer-events:auto}
  #small {position:relative} #clipped {width:40px;height:20px;overflow:hidden;white-space:nowrap}
  #variable {background-image:linear-gradient(white,black)} #low {color:#eee}
  @font-face {font-family:ProveniaTestFace;src:url(broken.woff2)}
  #font {font-family:ProveniaTestFace,sans-serif}
  #moving {width:40px;height:40px;animation:travel 10s linear infinite}
  @keyframes travel {from {transform:translateX(0)} to {transform:translateX(80px)}}
  @media(min-width:600px) {body {padding:0}}
  </style>
  <div id="small"><button id="a" aria-label="First"></button><button id="b" aria-label="Second"></button><div id="cover"></div></div>
  <div id="clipped"><span>Measured clipped child text</span></div>
  <p id="variable">Variable background</p><p id="low">Low contrast</p>
  <p id="font">Font load failure</p>
  <img src="missing.png" alt="Image failure"><div id="moving"></div>
  <script>
  const fixed = Math.random() === 0.5 && Date.now() === Date.parse('2026-01-15T10:00:00Z');
  if (!fixed) console.error('boot clock or random was not fixed');
  console.error('fixture console error');
  setTimeout(() => { throw new Error('fixture uncaught exception'); }, 0);
  </script></html>`);
  writeFileSync(join(root, "broken.woff2"), Buffer.from("invalid font fixture", "utf8"));
  const result = run(root, out, "--deterministic", "--focus-walk", "2", "--state", "review=#review");
  assert.equal(result.status, 1, result.stderr);
  const env = JSON.parse(result.stdout);
  assert.ok(env.run.widths.initial.includes(600) && env.run.widths.initial.includes(600 - 1));
  assert.deepEqual(env.run.widths.review, env.run.widths.initial);
  assert.ok(env.measurements.some((m) => m.value.path.startsWith("shots/review/")));
  assert.equal(env.run.inputs.find((i) => i.path === "index.html").sha256, sha256(readFileSync(join(root, "index.html"))));
  for (const id of ["render-clipped-text", "render-target-wcag", "render-focus-visible", "render-focus-obscured", "render-broken-images", "render-contrast-text", "render-reduced-motion", "render-font-load-failed", "render-font-fallback"]) assert.ok(env.checks.some((c) => c.id === id && c.status === "FAIL"), id);
  assert.ok(env.checks.some((c) => c.id === "render-contrast-text" && c.reason === "variable-background"));
  const errors = env.checks.filter((c) => c.id === "render-console-errors").flatMap((c) => c.evidence.errors);
  assert.ok(errors.some((e) => e.text.includes("fixture console error")));
  assert.ok(errors.some((e) => e.text.includes("fixture uncaught exception")));
  assert.ok(!errors.some((e) => e.text.includes("boot clock or random was not fixed")));
  assert.ok(env.checks.filter((c) => c.certainty === "lead").every((c) => !c.blocking));
});

// P0-7: metric-compatible substitutes and pages without an author font are not font fallbacks.
test("P0-7: font aliases: Arimo/Liberation Sans satisfy Arial, a missing declared font still offends", async () => {
  const { fontOffenders, aliasesOf } = await import("../skills/provenia/scripts/lib/render/font-aliases.mjs");
  assert.ok(aliasesOf("Arial").includes("arimo"));
  assert.ok(aliasesOf("times new roman").includes("liberation serif"));
  const glyphs = (...names) => names.map((familyName) => ({ familyName, glyphCount: 10 }));
  assert.deepEqual(fontOffenders(["arial", "sans-serif"], glyphs("Liberation Sans")), []);
  assert.deepEqual(fontOffenders(["helvetica"], glyphs("Arimo")), []);
  assert.deepEqual(fontOffenders(["courier new"], glyphs("Cousine")), []);
  assert.deepEqual(fontOffenders(["cairo"], glyphs("DejaVu Sans")).map((f) => f.familyName), ["DejaVu Sans"]);
  assert.deepEqual(fontOffenders(["arial"], [{ familyName: "Tinos", glyphCount: 3 }]).map((f) => f.familyName), ["Tinos"]);
});

const fcMatch = (family) => { const r = spawnSync("fc-match", ["-f", "%{family}", family], { encoding: "utf8" }); return r.status === 0 ? r.stdout : ""; };

test("P0-7: real browser: Arial rendered as its metric-compatible substitute does not FAIL", { timeout: 120000 }, (t) => {
  if (resolveBackend().backend === "none") { t.skip("no-browser"); return; }
  if (!/Arimo|Liberation Sans/.test(fcMatch("Arial"))) { t.skip("fc-match Arial does not resolve to Arimo or Liberation Sans here"); return; }
  const dir = temporary(t);
  writeFileSync(join(dir, "index.html"), '<!doctype html><html lang="en"><body style="font-family: Arial, sans-serif"><p>Plain Latin text for the font probe.</p></body></html>');
  const result = run(join(dir, "index.html"), join(dir, "out"), "--breakpoints", "off");
  const env = JSON.parse(result.stdout);
  const font = env.checks.filter((c) => c.id === "render-font-fallback");
  assert.ok(font.length);
  assert.ok(font.every((c) => c.status === "PASS"), JSON.stringify(font.map((c) => [c.status, c.evidence.offenders])));
});

test("P0-7: real browser: a page with no author font is SKIPPED no-author-font, not FAIL", { timeout: 120000 }, (t) => {
  if (resolveBackend().backend === "none") { t.skip("no-browser"); return; }
  const dir = temporary(t);
  const result = run(fixture("good-rtl") + "/index.html", dir, "--rtl", "on", "--breakpoints", "off");
  const env = JSON.parse(result.stdout);
  const font = env.checks.filter((c) => c.id === "render-font-fallback");
  assert.ok(font.length);
  assert.ok(font.every((c) => c.status === "SKIPPED" && c.reason === "no-author-font"), JSON.stringify(font.map((c) => [c.status, c.reason])));
});

// P0-8: `line-height: normal` is measured, not skipped (a SKIPPED required check blocks VERIFIED).
test("P0-8: real browser: Arabic text with line-height normal is measured (single line and multi-line)", { timeout: 120000 }, (t) => {
  if (resolveBackend().backend === "none") { t.skip("no-browser"); return; }
  const dir = temporary(t);
  writeFileSync(join(dir, "index.html"), `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0">
<p id="one" style="font-size:16px">مرحبا بكم في الرحلة</p>
<p id="many" style="font-size:16px;width:120px">مرحبا بكم في الرحلة الطويلة عبر الواحة الخضراء في الصباح الباكر</p>
<p id="tall" style="font-size:16px;line-height:1.8">مرحبا بكم في الرحلة</p>
</body></html>`);
  const result = run(join(dir, "index.html"), join(dir, "out"), "--rtl", "on", "--breakpoints", "off");
  const env = JSON.parse(result.stdout);
  const typo = env.checks.filter((c) => c.id === "render-arabic-typography");
  assert.ok(typo.length);
  assert.ok(!typo.some((c) => c.status === "SKIPPED"), JSON.stringify(typo.map((c) => [c.status, c.reason])));
  const offenders = typo.flatMap((c) => c.evidence.offenders);
  const one = offenders.find((o) => o.selector.endsWith("p:nth-of-type(1)"));
  const many = offenders.find((o) => o.selector.endsWith("p:nth-of-type(2)"));
  assert.ok(one && one.errors.includes("line-height") && one.method === "single-line-height", JSON.stringify(offenders));
  assert.ok(many && many.method === "line-pitch" && many.lineHeightRatio > 0.9 && many.lineHeightRatio < 1.5, JSON.stringify(many));
  assert.ok(!offenders.some((o) => o.selector.endsWith("p:nth-of-type(3)")));
});
