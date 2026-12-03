// Real terminal sessions without a native PTY: each command runs in the user's shell
// in the project folder and streams stdout/stderr back to the UI.
const { spawn } = require("node:child_process");

const IS_WIN = process.platform === "win32";
const procs = new Map();

function runCommand(id, cwd, command, emit) {
  const child = IS_WIN
    ? spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-Command", command], { cwd, windowsHide: true, env: { ...process.env, FORCE_COLOR: "0" } })
    : spawn(process.env.SHELL || "bash", ["-lc", command], { cwd, env: { ...process.env, FORCE_COLOR: "0" } });
  procs.set(id, child);
  const out = (d) => emit({ id, type: "data", text: String(d) });
  child.stdout.on("data", out);
  child.stderr.on("data", out);
  child.on("error", (e) => emit({ id, type: "data", text: e.message + "\n" }));
  child.on("close", (code) => { procs.delete(id); emit({ id, type: "exit", code }); });
}

function kill(id) {
  const c = procs.get(id);
  if (!c) return;
  if (IS_WIN) spawn("taskkill", ["/pid", String(c.pid), "/T", "/F"], { windowsHide: true });
  else c.kill("SIGTERM");
}

module.exports = { runCommand, kill };
