// Resolve only existing installations. Discovery never launches or installs a browser.
import { createRequire } from "node:module";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir, homedir, platform } from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { SKILL_DIR } from "./envelope.mjs";
import { CDP } from "./cdp.mjs";
import { UsageError } from "./args.mjs";

export function findPlaywright(cwd = process.cwd()) {
  for (const root of [cwd, SKILL_DIR]) {
    const require = createRequire(join(resolve(root), "__provenia_resolve.cjs"));
    for (const name of ["playwright", "playwright-core"]) {
      try {
        const library = require(name);
        const executablePath = library.chromium.executablePath();
        if (existsSync(executablePath)) return { backend: "playwright", executablePath, library };
      } catch { /* Optional package or its browser is absent. */ }
    }
  }
  return null;
}

export function findChromium({ env = process.env, os = platform(), home = homedir() } = {}) {
  const candidates = [env.CHROME_PATH];
  if (os === "win32") {
    for (const root of [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA]) {
      if (!root) continue;
      candidates.push(join(root, "Google/Chrome/Application/chrome.exe"), join(root, "Microsoft/Edge/Application/msedge.exe"), join(root, "Chromium/Application/chrome.exe"));
    }
  } else if (os === "darwin") {
    for (const root of ["/Applications", join(home, "Applications")]) {
      candidates.push(join(root, "Google Chrome.app/Contents/MacOS/Google Chrome"), join(root, "Chromium.app/Contents/MacOS/Chromium"), join(root, "Microsoft Edge.app/Contents/MacOS/Microsoft Edge"));
    }
  } else candidates.push("/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge");
  const direct = candidates.find((path) => path && existsSync(path));
  if (direct) return direct;
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"]) {
    const result = spawnSync(os === "win32" ? "where.exe" : "which", [name], { encoding: "utf8", windowsHide: true });
    const path = result.stdout?.trim().split(/\r?\n/).find((p) => existsSync(p));
    if (path) return path;
  }
  return null;
}

export function resolveBackend(requested = "auto", { cwd = process.cwd(), playwright = findPlaywright, chromium = findChromium } = {}) {
  if (!["auto", "playwright", "cdp", "none"].includes(requested)) throw new UsageError(`invalid backend: ${requested}`);
  if (requested === "none") return { backend: "none" };
  if (["auto", "playwright"].includes(requested)) {
    const result = playwright(cwd);
    if (result) return result;
    if (requested === "playwright") return { backend: "none", requested };
  }
  const executablePath = chromium();
  return executablePath ? { backend: "cdp", executablePath } : { backend: "none", requested };
}

async function json(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!response.ok) throw new Error(`browser endpoint HTTP ${response.status}`);
  return response.json();
}

async function removeProfile(profile) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 12, retryDelay: 200 }); return true; }
    catch (error) { if (!["ENOTEMPTY", "EBUSY", "EPERM"].includes(error.code)) throw error; await delay(500); }
  }
  return false;
}

export async function launchBrowser(resolution) {
  if (resolution.backend === "none") throw new Error("no-browser");
  if (resolution.backend === "playwright") {
    const browser = await resolution.library.chromium.launch({ headless: true, executablePath: resolution.executablePath });
    try {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      session.waitFor = (method, { timeout = 15000 } = {}) => {
        let cancel;
        const promise = new Promise((resolve, reject) => {
          const listener = (value) => { clearTimeout(timer); session.off(method, listener); resolve(value); };
          const timer = setTimeout(() => { session.off(method, listener); reject(new Error(`${method}: timed out`)); }, timeout);
          cancel = () => listener(null);
          session.once(method, listener);
        });
        promise.catch(() => {});
        promise.cancel = () => cancel();
        return promise;
      };
      return { session, close: () => browser.close() };
    } catch (error) { await browser.close(); throw error; }
  }
  const profile = mkdtempSync(join(tmpdir(), "provenia-browser-"));
  const child = spawn(resolution.executablePath, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "about:blank"], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  let startupError;
  let stderr = "";
  child.on("error", (error) => { startupError = error; });
  child.stderr.on("data", (chunk) => { stderr = (stderr + chunk).slice(-6000); });
  let browserConnection;
  let session;
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    session?.close();
    browserConnection?.close();
    if (child.pid && child.exitCode === null) {
      const exited = new Promise((resolve) => child.once("exit", resolve));
      // Chromium has helper processes. Windows does not terminate those when
      // only the parent handle is killed; they can retain the profile lock.
      if (platform() === "win32") {
        const stopped = spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore", timeout: 5000 });
        if (stopped.status !== 0) child.kill();
      } else child.kill();
      await Promise.race([exited, delay(2000)]);
      if (child.exitCode === null) child.kill("SIGKILL");
    }
    // Only the fresh profile created above is removed. Chromium helper processes can still write into
    // it for a moment after the parent exits (ENOTEMPTY on Linux CI); a leftover temp profile must not
    // turn a finished render into an internal error, so retry once and then leave it to the OS.
    await removeProfile(profile);
  };
  try {
    let port;
    for (let i = 0; i < 150; i++) {
      if (startupError) throw startupError;
      if (child.exitCode !== null) throw new Error(`browser exited before ready: ${stderr}`);
      try { port = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch { /* Not ready yet. */ }
      if (port) break;
      await delay(100);
    }
    if (!port) throw new Error("browser startup timed out");
    const endpoint = `http://127.0.0.1:${port}`;
    const version = await json(`${endpoint}/json/version`);
    browserConnection = await CDP.connect(version.webSocketDebuggerUrl);
    const { targetId } = await browserConnection.send("Target.createTarget", { url: "about:blank" });
    const targets = await json(`${endpoint}/json/list`);
    const target = targets.find((entry) => entry.id === targetId);
    if (!target?.webSocketDebuggerUrl) throw new Error("browser target endpoint missing");
    session = await CDP.connect(target.webSocketDebuggerUrl);
    return { session, close, pid: child.pid };
  } catch (error) { await close(); throw error; }
}
