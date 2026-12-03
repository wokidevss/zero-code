// Other integrations: SSH hosts on this machine, and the deploy CLIs' own sign-in state.
const { execFile, spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const IS_WIN = process.platform === "win32";

function sshHosts() {
  const dir = path.join(os.homedir(), ".ssh");
  const hosts = new Map();
  try {
    for (const line of fs.readFileSync(path.join(dir, "config"), "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*Host\s+(.+)/i);
      if (m) for (const h of m[1].split(/\s+/)) if (!/[*?]/.test(h)) hosts.set(h, { host: h, source: "ssh config" });
    }
  } catch { /* no config */ }
  try {
    for (const line of fs.readFileSync(path.join(dir, "known_hosts"), "utf8").split(/\r?\n/)) {
      const h = line.split(" ")[0];
      if (h && !h.startsWith("|") && !hosts.has(h)) hosts.set(h, { host: h.replace(/^\[([^\]]+)\]:(\d+)$/, "$1:$2"), source: "known host" });
    }
  } catch { /* none */ }
  let keys = [];
  try { keys = fs.readdirSync(dir).filter((f) => f.endsWith(".pub")).map((f) => f.replace(/\.pub$/, "")); } catch { /* none */ }
  return { hosts: [...hosts.values()].slice(0, 30), keys };
}

function sshTest(host) {
  const [h, port] = host.split(":");
  const args = ["-o", "BatchMode=yes", "-o", "ConnectTimeout=6", "-o", "StrictHostKeyChecking=accept-new", ...(port ? ["-p", port] : []), h, "echo zero-ok && uname -sn 2>/dev/null || ver"];
  return new Promise((resolve) => {
    execFile("ssh", args, { timeout: 12000, windowsHide: true }, (err, out, errOut) => {
      if (!err && String(out).includes("zero-ok")) resolve({ ok: true, info: String(out).replace("zero-ok", "").trim() });
      else resolve({ ok: false, error: String(errOut || err?.message || "").trim().split("\n").pop() });
    });
  });
}

const run = (cmd, args) => new Promise((resolve) => execFile(cmd, args, { shell: IS_WIN, timeout: 25000, windowsHide: true, env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" } }, (e, o, er) => resolve({ ok: !e, out: String(o) + String(er) })));

async function deployStatus() {
  const [cf, vc] = await Promise.all([run("wrangler", ["whoami"]), run("vercel", ["whoami"])]);
  const clean = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");
  const cfOut = clean(cf.out);
  return {
    cloudflare: { installed: !/not recognized|not found/i.test(cfOut), signedIn: /associated with the email|You are logged in/i.test(cfOut), account: cfOut.match(/email\s+(\S+@\S+)/i)?.[1]?.replace(/[.,]$/, "") ?? null },
    vercel: { installed: !/not recognized|not found/i.test(vc.out), signedIn: vc.ok && !/not logged in|Error/i.test(vc.out), account: vc.ok ? clean(vc.out).trim().split("\n").filter((l) => l && !/Vercel CLI/i.test(l)).pop() ?? null : null },
  };
}

// Cloudflare finishes sign-in through a localhost callback, so it can run without a terminal.
function deployLogin(id, emit) {
  const cmd = id === "cloudflare" ? ["wrangler", ["login"]] : ["vercel", ["login", "--github"]];
  if (id === "vercel" && IS_WIN) {
    require("node:child_process").exec(`start "Zero sign-in" cmd /k vercel login`, { windowsHide: false });
    emit({ id, type: "window" });
    return true;
  }
  const c = spawn(cmd[0], cmd[1], { shell: IS_WIN, windowsHide: true, env: { ...process.env, NO_COLOR: "1" } });
  c.stdout.on("data", () => {}); c.stderr.on("data", () => {});
  c.on("close", (code) => emit({ id, type: code === 0 ? "done" : "error" }));
  return true;
}

module.exports = { sshHosts, sshTest, deployStatus, deployLogin };
