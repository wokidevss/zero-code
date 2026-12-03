// Real terminals: a pseudo-terminal per session (node-pty), so cd, env, colours, prompts and
// interactive programs all work. Sessions outlive the panel; the scrollback is kept so the
// panel can reattach after it is closed and reopened.
const os = require("node:os");
const { execFileSync } = require("node:child_process");

let pty = null;
try { pty = require("node-pty"); } catch { /* falls back to pipes in term.cjs */ }

const IS_WIN = process.platform === "win32";
const sessions = new Map(); // id -> { p, buf, cwd, shell, exited }
const MAX_BUF = 400_000;

function pickShell() {
  if (!IS_WIN) return { file: process.env.SHELL || "/bin/bash", args: ["-l"], name: (process.env.SHELL || "bash").split("/").pop() };
  try { execFileSync("where", ["pwsh.exe"], { stdio: "ignore", windowsHide: true }); return { file: "pwsh.exe", args: ["-NoLogo"], name: "PowerShell 7" }; } catch { /* not installed */ }
  return { file: "powershell.exe", args: ["-NoLogo"], name: "PowerShell" };
}

function create(id, cwd, cols, rows, emit) {
  if (!pty) throw new Error("Terminal support (node-pty) isn't available in this build.");
  const old = sessions.get(id);
  if (old && !old.exited) return { shell: old.shell, cwd: old.cwd, buffer: old.buf, reattached: true };
  const sh = pickShell();
  const p = pty.spawn(sh.file, sh.args, {
    name: "xterm-256color", cols: Math.max(20, cols | 0), rows: Math.max(5, rows | 0), cwd: cwd || os.homedir(),
    env: { ...process.env, TERM: "xterm-256color", COLORTERM: "truecolor", TERM_PROGRAM: "ZeroCode" },
    useConpty: true,
  });
  const s = { p, buf: "", cwd, shell: sh.name, exited: false };
  sessions.set(id, s);
  p.onData((d) => { s.buf = (s.buf + d).slice(-MAX_BUF); emit({ id, type: "data", data: d }); });
  p.onExit(({ exitCode }) => { s.exited = true; emit({ id, type: "exit", code: exitCode }); });
  return { shell: sh.name, cwd, buffer: "", reattached: false };
}

const write = (id, data) => { const s = sessions.get(id); if (s && !s.exited) s.p.write(data); };
const resize = (id, cols, rows) => { const s = sessions.get(id); if (s && !s.exited) try { s.p.resize(Math.max(20, cols | 0), Math.max(5, rows | 0)); } catch { /* racing exit */ } };
function kill(id) { const s = sessions.get(id); if (!s) return; try { s.p.kill(); } catch { /* gone */ } sessions.delete(id); }
const killAll = () => { for (const id of [...sessions.keys()]) kill(id); };
const list = () => [...sessions.entries()].map(([id, s]) => ({ id, shell: s.shell, cwd: s.cwd, exited: s.exited }));

module.exports = { available: () => Boolean(pty), create, write, resize, kill, killAll, list };
