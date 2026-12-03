// Long-running dev servers for agents. A shell command waits for its process to exit, and `npm run dev`
// never does, so agents start servers here instead: Zero keeps the process alive in the background,
// waits for the URL it prints, and hands that back (and to the Preview panel).
const { spawn, execFile } = require("node:child_process");
const path = require("node:path");

const URL_RE = /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]):(\d{2,5})[^\s"'`)\]\x1b]*/;
const servers = new Map(); // id -> { id, command, cwd, proc, log: string[], url, started, exited, code }

const strip = (s) => String(s).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");

function start({ command, cwd, waitMs = 60000, env: extra = {} }) {
  if (!command || !cwd) throw new Error("server_start needs a command and a cwd.");
  // The same command in the same folder is already running: reuse it.
  for (const s of servers.values()) if (!s.exited && s.command === command && path.resolve(s.cwd) === path.resolve(cwd)) return Promise.resolve(view(s, "already running"));
  const id = "srv_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const env = { ...process.env, FORCE_COLOR: "0", BROWSER: "none", PSExecutionPolicyPreference: "Bypass", ...extra };
  const proc = spawn(command, { cwd, env, shell: true, windowsHide: true });
  const s = { id, command, cwd, proc, log: [], url: "", started: Date.now(), exited: false, code: null };
  servers.set(id, s);
  return new Promise((resolve) => {
    let done = false;
    const finish = (note) => { if (done) return; done = true; resolve(view(s, note)); };
    const onData = (d) => {
      const text = strip(d);
      s.log.push(...text.split(/\r?\n/).filter(Boolean));
      if (s.log.length > 400) s.log.splice(0, s.log.length - 400);
      const m = !s.url && URL_RE.exec(text);
      if (m) { s.url = m[0].replace("0.0.0.0", "localhost").replace(/[.,;]+$/, ""); finish("ready"); }
    };
    proc.stdout.on("data", onData);
    proc.stderr.on("data", onData);
    proc.on("exit", (code) => { s.exited = true; s.code = code; finish(code === 0 ? "exited" : "failed"); });
    proc.on("error", (e) => { s.log.push(String(e.message || e)); s.exited = true; finish("failed"); });
    setTimeout(() => finish("still starting (no URL printed yet); call server_logs to check"), waitMs);
  });
}

function view(s, note) {
  return { id: s.id, status: s.exited ? (s.code === 0 ? "exited" : "failed") : s.url ? "running" : "starting", url: s.url || undefined, command: s.command, cwd: s.cwd, note, log: s.log.slice(-25).join("\n") };
}

function stop(id) {
  const s = servers.get(id);
  if (!s) return { error: "No server with that id. Call server_list." };
  if (!s.exited) {
    // Kill the whole tree: on Windows the shell's children outlive a plain kill.
    if (process.platform === "win32") execFile("taskkill", ["/pid", String(s.proc.pid), "/T", "/F"], () => {});
    else try { process.kill(-s.proc.pid); } catch { s.proc.kill(); }
  }
  s.exited = true;
  return { id, stopped: true };
}

const list = () => [...servers.values()].map((s) => ({ id: s.id, status: view(s).status, url: s.url || undefined, command: s.command, cwd: s.cwd }));
const logs = (id, lines = 60) => { const s = servers.get(id); return s ? { ...view(s), log: s.log.slice(-lines).join("\n") } : { error: "No server with that id." }; };
const stopAll = () => { for (const id of servers.keys()) stop(id); };

module.exports = { start, stop, list, logs, stopAll };
