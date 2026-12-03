// One-click sign-in: open the agent CLI's own login flow in a terminal window,
// then report signed-in state by asking each CLI (never by reading tokens).
const { spawn, execFile, exec } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const IS_WIN = process.platform === "win32";
const LOGIN = { claude: "claude auth login", codex: "codex login", gemini: "gemini", opencode: "opencode auth login" };

const { resolveBin, needsShell } = require("./bins.cjs");
const run = (cmd, args, env) => new Promise((resolve) => {
  const file = resolveBin(cmd); const shell = needsShell(file);
  execFile(shell ? `"${file}"` : file, args, { shell, timeout: 20000, windowsHide: true, env: env ? { ...process.env, ...env } : process.env }, (err, stdout, stderr) => resolve(err && !stdout ? null : String(stdout) + String(stderr || "")));
});

async function status(id, env) {
  if (id === "claude") {
    const out = await run("claude", ["auth", "status", "--json"], env);
    try { const j = JSON.parse(out); return { signedIn: Boolean(j.loggedIn), method: j.authMethod, account: j.email || j.account || null }; } catch { return { signedIn: false }; }
  }
  if (id === "codex") {
    const out = await run("codex", ["login", "status"], env);
    return { signedIn: Boolean(out && /logged in/i.test(out)), method: out?.trim().split("\n")[0] || null };
  }
  if (id === "gemini") {
    const f = path.join(os.homedir(), ".gemini", "oauth_creds.json");
    return { signedIn: fs.existsSync(f) || Boolean(process.env.GEMINI_API_KEY), method: fs.existsSync(f) ? "Google account" : process.env.GEMINI_API_KEY ? "API key" : null };
  }
  if (id === "opencode") {
    const out = await run("opencode", ["auth", "list"]);
    return { signedIn: Boolean(out && /\S/.test(out) && !/no credentials/i.test(out)), method: null };
  }
  return { signedIn: true };
}

function login(id) {
  const cmd = LOGIN[id];
  if (!cmd) return false;
  // `start "title" cmd /k <command>` must reach cmd.exe verbatim; Node's argument quoting breaks the title.
  if (IS_WIN) exec(`start "Zero sign-in" cmd /k ${cmd}`, { windowsHide: false });
  else if (process.platform === "darwin") spawn("osascript", ["-e", `tell app "Terminal" to do script "${cmd}"`], { detached: true }).unref();
  else spawn("x-terminal-emulator", ["-e", cmd], { detached: true }).unref();
  return true;
}

module.exports = { status, login };
