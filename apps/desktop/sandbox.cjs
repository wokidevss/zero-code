// Each Zero bot's own computer: a Linux user in the user's WSL Ubuntu with its own virtual display (Xvfb),
// window manager and Chrome. Zero shows it live and the bot drives it with xdotool, so nothing ever touches
// the user's own screen, mouse or keyboard. Files live in the bot's Linux home.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const DISTRO = "Ubuntu";
const W = 1280, H = 800;
const PKGS = ["xvfb", "openbox", "xdotool", "imagemagick", "x11-utils", "x11-xserver-utils", "fonts-dejavu-core", "fonts-noto-color-emoji", "dbus-x11", "wget", "ca-certificates"];
const STATE = path.join(os.homedir(), ".zero", "sandboxes.json");
const load = () => { try { return JSON.parse(fs.readFileSync(STATE, "utf8")); } catch { return {}; } };
const save = (s) => { fs.mkdirSync(path.dirname(STATE), { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(s, null, 2)); };
const live = new Map(); // botId -> keep-alive process

/** Run a bash script in the distro as a user. Resolves { code, out, err } (out is a Buffer when binary). */
function wsl(user, script, { input, timeout = 60000, binary = false } = {}) {
  return new Promise((resolve) => {
    let p;
    try { p = spawn("wsl.exe", ["-d", DISTRO, "-u", user, "--", "bash", "-s"], { windowsHide: true }); } catch (e) { resolve({ code: -1, out: binary ? Buffer.alloc(0) : "", err: String(e.message) }); return; }
    const out = [], err = [];
    const t = setTimeout(() => { try { p.kill(); } catch { /* gone */ } }, timeout);
    p.stdout.on("data", (d) => out.push(d));
    p.stderr.on("data", (d) => err.push(d));
    p.on("error", (e) => { clearTimeout(t); resolve({ code: -1, out: binary ? Buffer.alloc(0) : "", err: String(e.message) }); });
    p.on("close", (code) => { clearTimeout(t); const o = Buffer.concat(out); resolve({ code, out: binary ? o : o.toString("utf8"), err: Buffer.concat(err).toString("utf8").replace(/\0/g, "") }); });
    p.stdin.end(script + (input ?? ""));
  });
}
const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/** Is WSL there, and is the bot desktop installed? */
async function status() {
  const r = await wsl("root", "command -v Xvfb >/dev/null && command -v xdotool >/dev/null && command -v import >/dev/null && echo desk; command -v google-chrome >/dev/null && echo chrome; echo ok", { timeout: 30000 });
  if (r.code !== 0 || !r.out.includes("ok")) return { wsl: false, ready: false, error: (r.err || "WSL Ubuntu isn't available.").trim().slice(0, 300) };
  return { wsl: true, desktop: r.out.includes("desk"), chrome: r.out.includes("chrome"), ready: r.out.includes("desk") && r.out.includes("chrome") };
}

/** One-time install of the bot desktop into the user's Ubuntu (about 650 MB). onLine gets progress text. */
function setup(onLine = () => {}) {
  const script = `set -e
export DEBIAN_FRONTEND=noninteractive
echo "Updating package lists"
apt-get update -qq
echo "Installing the desktop (Xvfb, window manager, input tools)"
apt-get install -y -qq --no-install-recommends ${PKGS.join(" ")} >/dev/null
if ! command -v google-chrome >/dev/null; then
  echo "Downloading Chrome"
  wget -q -O /tmp/zero-chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
  echo "Installing Chrome"
  apt-get install -y -qq --no-install-recommends /tmp/zero-chrome.deb >/dev/null
  rm -f /tmp/zero-chrome.deb
fi
apt-get clean
echo "Done"
`;
  return new Promise((resolve) => {
    const p = spawn("wsl.exe", ["-d", DISTRO, "-u", "root", "--", "bash", "-s"], { windowsHide: true });
    let err = "";
    p.stdout.on("data", (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => onLine(l)));
    p.stderr.on("data", (d) => { err += String(d).replace(/\0/g, ""); });
    p.on("close", (code) => resolve({ ok: code === 0, error: code === 0 ? undefined : err.trim().split("\n").slice(-4).join("\n") }));
    p.on("error", (e) => resolve({ ok: false, error: e.message }));
    p.stdin.end(script);
  });
}

/** The bot's Linux identity: user, display and Chrome debug port, kept stable across restarts. */
function slot(botId) {
  const s = load();
  if (!s[botId]) {
    const used = new Set(Object.values(s).map((x) => x.display));
    let n = 10; while (used.has(n)) n++;
    s[botId] = { user: ("zb_" + String(botId).toLowerCase().replace(/[^a-z0-9]/g, "")).slice(0, 30), display: n, port: 9300 + n };
    save(s);
  }
  return s[botId];
}
const homeOf = (botId) => `\\\\wsl.localhost\\${DISTRO}\\home\\${slot(botId).user}`;

/** Make sure the bot's user exists and its desktop and Chrome are running. */
async function start(botId) {
  const { user, display, port } = slot(botId);
  // The home is shared with the distro's default user (the one Windows reads \\wsl.localhost as) through the
  // bot's group, so Zero can show and edit the bot's files; other bots can't see them.
  const mk = await wsl("root", `id -u ${user} >/dev/null 2>&1 || useradd -m -s /bin/bash ${user}
mkdir -p /home/${user}/Desktop /home/${user}/Downloads
me=$(id -nu 1000 2>/dev/null); [ -n "$me" ] && usermod -aG ${user} "$me"
chown -R ${user}:${user} /home/${user}; chmod 2770 /home/${user}
grep -q 'umask 002' /home/${user}/.profile 2>/dev/null || echo 'umask 002' >> /home/${user}/.profile
echo ok`, { timeout: 120000 });
  if (!mk.out.includes("ok")) return { ok: false, error: mk.err.trim() || "Couldn't create the bot's user." };
  if (live.get(botId)?.exitCode === null) return { ok: true, ...slot(botId) };
  // Time-of-day wallpaper: lighter by day, deeper at night, so it's clearly not the user's desktop.
  const hr = new Date().getHours();
  const wall = hr < 7 || hr >= 20 ? "#1f2633" : hr < 11 ? "#dfe7f1" : hr < 17 ? "#e7ecf2" : "#c9d2e0";
  const script = `export DISPLAY=:${display}
cd ~
pgrep -u ${user} -x Xvfb >/dev/null || (Xvfb :${display} -screen 0 ${W}x${H}x24 -nolisten tcp >/tmp/zb-${user}-x.log 2>&1 &)
for i in 1 2 3 4 5 6 7 8 9 10; do xdpyinfo >/dev/null 2>&1 && break; sleep 0.3; done
xsetroot -solid '${wall}' 2>/dev/null
pgrep -u ${user} -x openbox >/dev/null || (openbox >/dev/null 2>&1 &)
pgrep -u ${user} -f "remote-debugging-port=${port}" >/dev/null || (google-chrome --user-data-dir=$HOME/.chrome --no-first-run --no-default-browser-check --disable-dev-shm-usage --password-store=basic --remote-debugging-port=${port} --window-position=0,0 --window-size=${W},${H} --start-maximized https://www.google.com >/tmp/zb-${user}-chrome.log 2>&1 &)
echo started
exec sleep infinity
`;
  const p = spawn("wsl.exe", ["-d", DISTRO, "-u", user, "--", "bash", "-s"], { windowsHide: true });
  p.stdin.end(script);
  p.on("error", () => {});
  live.set(botId, p);
  await new Promise((r) => { const t = setTimeout(r, 6000); p.stdout.once("data", () => { clearTimeout(t); setTimeout(r, 1200); }); });
  return { ok: true, ...slot(botId) };
}
async function stop(botId) {
  const { user } = slot(botId);
  try { live.get(botId)?.kill(); } catch { /* gone */ }
  live.delete(botId);
  await wsl("root", `pkill -u ${user} || true`);
  return { ok: true };
}
async function running(botId) { const { user } = slot(botId); const r = await wsl("root", `pgrep -u ${user} -x Xvfb >/dev/null && echo yes`, { timeout: 15000 }); return r.out.includes("yes"); }

/** A JPEG of the bot's screen, width px wide (base64). */
async function shot(botId, width = 960) {
  const { user, display } = slot(botId);
  // First line: where its mouse is (Xvfb screenshots don't include the pointer, so Zero draws it).
  const r = await wsl(user, `export DISPLAY=:${display}; eval $(xdotool getmouselocation --shell 2>/dev/null); echo "M \${X:-0} \${Y:-0}"; import -silent -window root -resize ${Math.round(width)}x -quality 74 jpg:- | base64 -w0`, { timeout: 20000 });
  const [head, ...rest] = r.out.split("\n");
  const m = /^M (\d+) (\d+)/.exec(head || "");
  const data = rest.join("").trim();
  return data.length > 100 ? { image: data, mime: "image/jpeg", width: Math.round(width), height: Math.round(width * H / W), cursor: m ? { x: Number(m[1]) / W, y: Number(m[2]) / H } : undefined } : { error: r.err.trim() || "No screen yet. Start the bot's computer first." };
}

const KEYMAP = { enter: "Return", return: "Return", esc: "Escape", escape: "Escape", tab: "Tab", backspace: "BackSpace", delete: "Delete", space: "space", up: "Up", down: "Down", left: "Left", right: "Right", pageup: "Prior", pagedown: "Next", home: "Home", end: "End", cmd: "super", win: "super", meta: "super", control: "ctrl" };
const keys = (k) => String(k).split(/\s+/).filter(Boolean).map((combo) => combo.split("+").map((p) => KEYMAP[p.toLowerCase()] ?? p).join("+")).join(" ");

/** Act on the bot's screen. Coordinates are in the space of a screenshot `width` px wide (default 960). */
async function act(botId, a) {
  const { user, display, port } = slot(botId);
  const k = W / (Number(a.width) || 960);
  const X = (v) => Math.round(Number(v) * k), Y = (v) => Math.round(Number(v) * k);
  let cmd = "";
  switch (a.action) {
    case "click": case "double_click": case "right_click": case "middle_click": {
      const btn = a.action === "right_click" ? 3 : a.action === "middle_click" ? 2 : 1;
      cmd = `xdotool mousemove ${X(a.x)} ${Y(a.y)} click ${a.action === "double_click" ? "--repeat 2 --delay 90 " : ""}${btn}`; break;
    }
    case "move": cmd = `xdotool mousemove ${X(a.x)} ${Y(a.y)}`; break;
    case "drag": cmd = `xdotool mousemove ${X(a.x)} ${Y(a.y)} mousedown 1 mousemove ${X(a.to_x)} ${Y(a.to_y)} mouseup 1`; break;
    case "type": cmd = `xdotool type --delay 12 -- ${q(a.text ?? "")}`; break;
    case "key": cmd = `xdotool key -- ${keys(a.keys ?? a.text ?? "")}`; break;
    case "scroll": { const b = { up: 4, down: 5, left: 6, right: 7 }[a.direction || "down"] ?? 5; cmd = `${a.x != null ? `xdotool mousemove ${X(a.x)} ${Y(a.y)}; ` : ""}xdotool click --repeat ${Math.max(1, Math.min(20, Number(a.amount) || 5))} --delay 30 ${b}`; break; }
    case "open": cmd = `(google-chrome --user-data-dir=$HOME/.chrome --remote-debugging-port=${port} ${q(a.url || "about:blank")} >/dev/null 2>&1 &) ; sleep 2.5`; break;
    case "reset_browser": cmd = `pkill -u ${user} -f chrome >/dev/null 2>&1; sleep 1; rm -rf /home/${user}/.chrome; (google-chrome --user-data-dir=/home/${user}/.chrome --no-first-run --no-default-browser-check --disable-dev-shm-usage --password-store=basic --remote-debugging-port=${port} --window-position=0,0 --window-size=${W},${H} --start-maximized https://www.google.com >/dev/null 2>&1 &); sleep 2`; break;
    case "wait": await new Promise((r) => setTimeout(r, Math.min(15, Number(a.seconds) || 1.5) * 1000)); return { ok: true };
    case "screenshot": return shot(botId, Number(a.width) || 960);
    default: return { error: `Unknown action ${a.action}.` };
  }
  const r = await wsl(user, `export DISPLAY=:${display}; ${cmd}`, { timeout: 30000 });
  if (r.code !== 0) return { error: r.err.trim().slice(0, 300) || "The action failed." };
  await new Promise((res) => setTimeout(res, a.action === "type" || a.action === "key" ? 350 : 500));
  return { ok: true };
}

/** Run a shell command as the bot, in its home. */
async function exec(botId, command, timeoutS = 120) {
  const { user, display } = slot(botId);
  const r = await wsl(user, `cd ~; export DISPLAY=:${display}; ${command}\n`, { timeout: Math.min(600, Math.max(5, timeoutS)) * 1000 });
  const cut = (s) => (s.length > 12000 ? s.slice(0, 4000) + `\n… ${s.length - 8000} characters cut …\n` + s.slice(-4000) : s);
  return { exit_code: r.code, stdout: cut(r.out), stderr: cut(r.err) };
}

async function remove(botId) {
  const s = load(); const it = s[botId]; if (!it) return { ok: true };
  await stop(botId);
  await wsl("root", `userdel -r ${it.user} 2>/dev/null || true`);
  delete s[botId]; save(s);
  return { ok: true };
}
function dispose() { for (const p of live.values()) { try { p.kill(); } catch { /* gone */ } } live.clear(); }

module.exports = { status, setup, start, stop, running, shot, act, exec, remove, slot, homeOf, dispose, W, H };
