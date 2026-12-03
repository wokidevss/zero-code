// Bot computers in the cloud with E2B (e2b.dev): a Linux desktop per bot, driven with a real X mouse and keyboard.
// For people without WSL, or who'd rather not install anything. Same interface as sandbox.cjs.
// A stopped computer is paused, not deleted, so the bot's files and browser sign-ins are still there next time.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const W = 1280, H = 800;
const LIFE = 30 * 60 * 1000; // idle time before E2B pauses it; every action extends it
const STATE = path.join(os.homedir(), ".zero", "e2b.json");
const load = () => { try { return JSON.parse(fs.readFileSync(STATE, "utf8")); } catch { return {}; } };
const save = (s) => { fs.mkdirSync(path.dirname(STATE), { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(s, null, 2)); };

let getKey = () => null;
const live = new Map(); // botId -> { sb, touched }
const starting = new Map(); // botId -> Promise
// The SDK is big and slow to load, so it loads the first time a cloud computer is actually used.
const SB = () => require("@e2b/desktop").Sandbox;

function configure(o) { if (o.getKey) getKey = o.getKey; }
const key = () => getKey() || process.env.E2B_API_KEY || null;

/** Is the key there and accepted? */
async function check(k = key()) {
  if (!k) return { ok: false, error: "No E2B key yet." };
  try {
    const r = await fetch("https://api.e2b.dev/sandboxes", { headers: { "X-API-KEY": k } });
    if (r.status === 401 || r.status === 403) return { ok: false, error: "E2B didn't accept that key." };
    return r.ok ? { ok: true } : { ok: false, error: `E2B answered ${r.status}. Try again in a moment.` };
  } catch (e) { return { ok: false, error: `Couldn't reach E2B: ${e.message}` }; }
}

async function status() {
  const k = key();
  return { provider: "e2b", key: !!k, ready: !!k, wsl: false };
}

async function get(botId) {
  const have = live.get(botId);
  if (have) { touch(botId); return have.sb; }
  if (starting.has(botId)) return starting.get(botId);
  const p = (async () => {
    const apiKey = key();
    if (!apiKey) throw new Error("Add an E2B key in Bots › Computer to use cloud computers.");
    const s = load();
    let sb = null;
    if (s[botId]) { try { sb = await SB().connect(s[botId], { apiKey, timeoutMs: LIFE }); } catch { sb = null; } }
    if (!sb) {
      sb = await SB().create({ apiKey, resolution: [W, H], dpi: 96, timeoutMs: LIFE, metadata: { app: "zero", bot: String(botId) } });
      s[botId] = sb.sandboxId; save(s);
      try { await sb.open("https://www.google.com"); await sb.wait(2500); } catch { /* the desktop still works */ }
    }
    live.set(botId, { sb, touched: Date.now() });
    return sb;
  })();
  starting.set(botId, p);
  try { return await p; } finally { starting.delete(botId); }
}
// Keep it awake while it's used (at most one request a minute).
function touch(botId) {
  const it = live.get(botId); if (!it || Date.now() - it.touched < 60000) return;
  it.touched = Date.now();
  it.sb.setTimeout(LIFE).catch(() => live.delete(botId));
}

async function start(botId) {
  try { const sb = await get(botId); return { ok: true, id: sb.sandboxId }; } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
async function stop(botId) {
  const it = live.get(botId); live.delete(botId);
  const id = it?.sb.sandboxId ?? load()[botId];
  if (id && key()) { try { await SB().pause(id, { apiKey: key() }); } catch { /* already paused or gone */ } }
  return { ok: true };
}
async function running(botId) { return live.has(botId); }

async function shot(botId, width = 960) {
  try {
    const sb = await get(botId);
    const [png, pos] = await Promise.all([sb.screenshot(), sb.getCursorPosition().catch(() => null)]);
    const { nativeImage } = require("electron");
    const img = nativeImage.createFromBuffer(Buffer.from(png)).resize({ width: Math.round(width), quality: "good" });
    return { image: img.toJPEG(74).toString("base64"), mime: "image/jpeg", width: Math.round(width), height: Math.round(width * H / W), cursor: pos ? { x: pos.x / W, y: pos.y / H } : undefined };
  } catch (e) { return { error: String(e.message || e) }; }
}

const KEYMAP = { return: "enter", esc: "escape", control: "ctrl", cmd: "super", win: "super", meta: "super", pageup: "page_up", pagedown: "page_down" };
const combo = (c) => c.split("+").map((p) => KEYMAP[p.toLowerCase()] ?? p.toLowerCase());

async function act(botId, a) {
  let sb;
  try { sb = await get(botId); } catch (e) { return { error: String(e.message || e) }; }
  const k = W / (Number(a.width) || 960);
  const X = (v) => Math.round(Number(v) * k), Y = (v) => Math.round(Number(v) * k);
  try {
    switch (a.action) {
      case "click": await sb.leftClick(X(a.x), Y(a.y)); break;
      case "double_click": await sb.doubleClick(X(a.x), Y(a.y)); break;
      case "right_click": await sb.rightClick(X(a.x), Y(a.y)); break;
      case "middle_click": await sb.middleClick(X(a.x), Y(a.y)); break;
      case "move": await sb.moveMouse(X(a.x), Y(a.y)); break;
      case "drag": await sb.drag([X(a.x), Y(a.y)], [X(a.to_x), Y(a.to_y)]); break;
      case "type": await sb.write(String(a.text ?? ""), { chunkSize: 40, delayInMs: 25 }); break;
      case "key": for (const c of String(a.keys ?? a.text ?? "").split(/\s+/).filter(Boolean)) { const ks = combo(c); await sb.press(ks.length > 1 ? ks : ks[0]); } break;
      case "scroll": {
        if (a.x != null) await sb.moveMouse(X(a.x), Y(a.y));
        const dir = a.direction === "up" ? "up" : "down";
        if (a.direction === "left" || a.direction === "right") return { error: "Cloud computers scroll up and down only; use the keyboard (shift+scroll or arrow keys) to move sideways." };
        await sb.scroll(dir, Math.max(1, Math.min(20, Number(a.amount) || 5)));
        break;
      }
      case "open": await sb.open(String(a.url || "about:blank")); await sb.wait(2500); break;
      case "reset_browser": await sb.commands.run("pkill -f chrome; pkill -f firefox; rm -rf ~/.config/google-chrome ~/.mozilla; true", { timeoutMs: 20000 }); await sb.open("https://www.google.com"); await sb.wait(2500); break;
      case "wait": await new Promise((r) => setTimeout(r, Math.min(15, Number(a.seconds) || 1.5) * 1000)); return { ok: true };
      case "screenshot": return shot(botId, Number(a.width) || 960);
      default: return { error: `Unknown action ${a.action}.` };
    }
  } catch (e) { return { error: String(e.message || e).slice(0, 300) }; }
  touch(botId);
  await new Promise((r) => setTimeout(r, a.action === "type" || a.action === "key" ? 300 : 450));
  return { ok: true };
}

async function exec(botId, command, timeoutS = 120) {
  let sb;
  try { sb = await get(botId); } catch (e) { return { exit_code: -1, stdout: "", stderr: String(e.message || e) }; }
  const cut = (s) => (s.length > 12000 ? s.slice(0, 4000) + `\n… ${s.length - 8000} characters cut …\n` + s.slice(-4000) : s);
  try {
    const r = await sb.commands.run(command, { cwd: "/home/user", timeoutMs: Math.min(600, Math.max(5, timeoutS)) * 1000 });
    touch(botId);
    return { exit_code: r.exitCode, stdout: cut(r.stdout || ""), stderr: cut(r.stderr || "") };
  } catch (e) { return { exit_code: e.exitCode ?? -1, stdout: cut(e.stdout || ""), stderr: cut(e.stderr || String(e.message || e)) }; }
}

async function remove(botId) {
  const s = load(); const id = live.get(botId)?.sb.sandboxId ?? s[botId];
  live.delete(botId);
  if (id && key()) { try { await SB().kill(id, { apiKey: key() }); } catch { /* gone */ } }
  delete s[botId]; save(s);
  return { ok: true };
}
// Leave cloud computers paused when Zero quits, so they don't keep running (and billing) unattended.
async function dispose() { await Promise.all([...live.keys()].map((id) => stop(id))); }

module.exports = { configure, check, status, start, stop, running, shot, act, exec, remove, dispose, W, H };
