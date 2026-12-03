// In-app sign-in. Runs the agent CLI's own login with pipes, surfaces the sign-in URL,
// and forwards the code the user pastes back into the CLI. Zero never reads or stores the token.
const { spawn, execFileSync } = require("node:child_process");
const { shell } = require("electron");

const IS_WIN = process.platform === "win32";
const CMDS = { claude: ["auth", "login", "--claudeai"], codex: ["login"] };
const sessions = new Map();

const bin = (name) => require("./bins.cjs").resolveBin(name);

const strip = (s) => s.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, "").replace(/\x1b\][^\x07]*\x07/g, "");

function start(id, emit, env = {}) {
  stop(id);
  const args = CMDS[id];
  if (!args) return false;
  const file = bin(id === "claude" ? "claude" : "codex");
  const useShell = IS_WIN && /\.(cmd|bat)$/i.test(file);
  const child = spawn(useShell ? `"${file}"` : file, args, { shell: useShell, windowsHide: true, env: { ...process.env, ...env, BROWSER: process.env.BROWSER || "", FORCE_COLOR: "0", NO_COLOR: "1" } });
  const s = { child, url: null, buf: "", opened: false };
  sessions.set(id, s);
  const onData = (d) => {
    s.buf += strip(String(d));
    const url = s.buf.match(/https:\/\/\S+/)?.[0];
    if (url && url !== s.url) {
      s.url = url;
      emit({ id, type: "url", url });
      if (!/opening browser/i.test(s.buf) && !s.opened) { s.opened = true; shell.openExternal(url); }
    }
    if (/paste.*code|enter.*code|authorization code/i.test(s.buf) && !s.prompted) { s.prompted = true; emit({ id, type: "prompt" }); }
    const err = s.buf.match(/(error|failed|invalid)[^\n]*/i)?.[0];
    if (err && s.prompted && /invalid|expired|failed/i.test(err)) emit({ id, type: "error", message: err.trim() });
  };
  child.stdout.on("data", onData);
  child.stderr.on("data", onData);
  child.on("error", (e) => emit({ id, type: "error", message: e.message }));
  child.on("close", (code) => {
    sessions.delete(id);
    emit({ id, type: code === 0 ? "done" : "error", message: code === 0 ? undefined : strip(s.buf).trim().split("\n").slice(-2).join(" ") || `Exited with code ${code}` });
  });
  return true;
}

function code(id, value) {
  const s = sessions.get(id);
  if (!s) return false;
  s.child.stdin.write(String(value).trim() + "\n");
  return true;
}

function stop(id) {
  const s = sessions.get(id);
  if (!s) return;
  try { if (IS_WIN) spawn("taskkill", ["/pid", String(s.child.pid), "/T", "/F"], { windowsHide: true }); else s.child.kill(); } catch { /* already gone */ }
  sessions.delete(id);
}

module.exports = { start, code, stop };
