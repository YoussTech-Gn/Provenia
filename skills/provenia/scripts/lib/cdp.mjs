// Small request/event transport; no third-party WebSocket implementation.
import { EventEmitter } from "node:events";

export class CDP extends EventEmitter {
  constructor(socket, timeout = 15000) {
    super();
    this.socket = socket;
    this.timeout = timeout;
    this.nextId = 0;
    this.pending = new Map();
    socket.addEventListener("message", ({ data }) => {
      let message;
      try { message = JSON.parse(data); } catch { return; }
      if (message.id) {
        const entry = this.pending.get(message.id);
        if (!entry) return;
        clearTimeout(entry.timer);
        this.pending.delete(message.id);
        if (message.error) entry.reject(new Error(`${entry.method}: ${message.error.message}`));
        else entry.resolve(message.result ?? {});
      } else if (message.method) this.emit(message.method, message.params ?? {});
    });
    socket.addEventListener("close", () => this.rejectPending(new Error("CDP connection closed")));
    socket.addEventListener("error", () => this.rejectPending(new Error("CDP connection error")));
  }

  static async connect(url, { timeout = 15000 } = {}) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { socket.close(); reject(new Error("CDP connect timed out")); }, timeout);
      socket.addEventListener("open", () => { clearTimeout(timer); resolve(); }, { once: true });
      socket.addEventListener("error", () => { clearTimeout(timer); reject(new Error("CDP connect failed")); }, { once: true });
    });
    return new CDP(socket, timeout);
  }

  send(method, params = {}) {
    if (this.socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error("CDP connection is not open"));
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method}: timed out`));
      }, this.timeout);
      this.pending.set(id, { method, resolve, reject, timer });
      try { this.socket.send(JSON.stringify({ id, method, params })); }
      catch (error) { clearTimeout(timer); this.pending.delete(id); reject(error); }
    });
  }

  waitFor(method, { timeout = this.timeout } = {}) {
    let cancel;
    const promise = new Promise((resolve, reject) => {
      const finish = (error, value) => {
        clearTimeout(timer);
        this.off(method, listener);
        this.off("closed", closed);
        error ? reject(error) : resolve(value);
      };
      const listener = (value) => finish(null, value);
      const closed = () => finish(new Error(`CDP closed while waiting for ${method}`));
      const timer = setTimeout(() => finish(new Error(`${method}: timed out`)), timeout);
      cancel = () => finish(null, null);
      this.once(method, listener);
      this.once("closed", closed);
    });
    // Navigation may fail before the event is awaited.
    promise.catch(() => {});
    promise.cancel = () => cancel();
    return promise;
  }

  rejectPending(error) {
    for (const entry of this.pending.values()) { clearTimeout(entry.timer); entry.reject(error); }
    this.pending.clear();
    this.emit("closed");
  }

  close() { this.rejectPending(new Error("CDP closed")); this.socket.close(); }
}

export async function evaluate(session, fn, arg) {
  const expression = typeof fn === "string" ? fn : `(${fn.toString()})(${JSON.stringify(arg) ?? "undefined"})`;
  const result = await session.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
  return result.result?.value;
}
