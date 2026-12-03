// Computer use for agents: screenshots of any display and real mouse and keyboard input.
// Windows input goes through one long-lived PowerShell process holding a small SendInput helper
// (compiled once), so each action takes tens of milliseconds. Typing uses Unicode key events, so
// every character arrives exactly. macOS falls back to osascript for clicks and typing.
const { spawn } = require("node:child_process");
const { desktopCapturer, screen } = require("electron");

const IS_WIN = process.platform === "win32";
const MAX_W = 1366; // screenshots are scaled to this width; coordinates come back in this space

let ps = null; let queue = Promise.resolve(); let seq = 0;
const HELPER = `
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Threading;
public static class ZIn {
  [StructLayout(LayoutKind.Sequential)] public struct MI { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] public struct KI { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] public struct U { [FieldOffset(0)] public MI mi; [FieldOffset(0)] public KI ki; }
  [StructLayout(LayoutKind.Sequential)] public struct IN { public uint type; public U u; }
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int x, y; }
  [DllImport("user32.dll")] static extern uint SendInput(uint n, IN[] i, int size);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out PT p);
  static void Send(IN[] i) { SendInput((uint)i.Length, i, Marshal.SizeOf(typeof(IN))); }
  static IN M(uint f, int data) { var i = new IN(); i.type = 0; i.u.mi.flags = f; i.u.mi.data = (uint)data; return i; }
  static IN K(ushort vk, ushort scan, uint f) { var i = new IN(); i.type = 1; i.u.ki.vk = vk; i.u.ki.scan = scan; i.u.ki.flags = f; return i; }
  static uint Dn(string b) { return b == "right" ? 0x0008u : b == "middle" ? 0x0020u : 0x0002u; }
  static uint Up(string b) { return b == "right" ? 0x0010u : b == "middle" ? 0x0040u : 0x0004u; }
  public static void Move(int x, int y) { SetCursorPos(x, y); }
  public static void Glide(int x, int y) { PT p; GetCursorPos(out p); for (int s = 1; s <= 12; s++) { SetCursorPos(p.x + (x - p.x) * s / 12, p.y + (y - p.y) * s / 12); Thread.Sleep(8); } }
  public static void Click(int x, int y, string b, int n) { Glide(x, y); Thread.Sleep(40); for (int c = 0; c < n; c++) { Send(new[] { M(Dn(b), 0), M(Up(b), 0) }); Thread.Sleep(70); } }
  public static void Scroll(int x, int y, int dy, int dx) { Glide(x, y); Thread.Sleep(30); if (dy != 0) Send(new[] { M(0x0800, dy) }); if (dx != 0) Send(new[] { M(0x01000, dx) }); }
  public static void Drag(int x1, int y1, int x2, int y2) { Glide(x1, y1); Send(new[] { M(0x0002, 0) }); Thread.Sleep(60); for (int s = 1; s <= 24; s++) { SetCursorPos(x1 + (x2 - x1) * s / 24, y1 + (y2 - y1) * s / 24); Thread.Sleep(12); } Thread.Sleep(60); Send(new[] { M(0x0004, 0) }); }
  public static void Type(string t) { foreach (char ch in t) { if (ch == '\\n') { Key(new ushort[0], 0x0D); continue; } Send(new[] { K(0, ch, 0x0004), K(0, ch, 0x0004 | 0x0002) }); Thread.Sleep(4); } }
  public static void Key(ushort[] mods, ushort vk) { foreach (var m in mods) Send(new[] { K(m, 0, 0) }); Send(new[] { K(vk, 0, 0), K(vk, 0, 0x0002) }); for (int i = mods.Length - 1; i >= 0; i--) Send(new[] { K(mods[i], 0, 0x0002) }); }
  public static string Cursor() { PT p; GetCursorPos(out p); return p.x + "," + p.y; }
}
"@
[ZIn]::SetProcessDPIAware() | Out-Null
`;

function shell() {
  if (ps && !ps.killed && ps.exitCode === null) return ps;
  ps = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", "-"], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  ps.stdin.write(HELPER + "\n");
  ps.stdout.setEncoding("utf8");
  ps.on("exit", () => { ps = null; });
  return ps;
}
function pwsh(code) {
  const run = () => new Promise((resolve, reject) => {
    const p = shell(); const tag = `__zero_done_${++seq}__`; let buf = "";
    const t = setTimeout(() => { p.stdout.off("data", on); reject(new Error("Input helper timed out")); }, 20000);
    const on = (d) => { buf += d; if (buf.includes(tag)) { clearTimeout(t); p.stdout.off("data", on); resolve(buf.split(tag)[0].trim()); } };
    p.stdout.on("data", on);
    p.stdin.write(`try { ${code} } catch { Write-Output $_.Exception.Message }\nWrite-Output '${tag}'\n`);
  });
  queue = queue.then(run, run);
  return queue;
}

let displayIndex = 0;
const displays = () => { const all = screen.getAllDisplays(); const pri = screen.getPrimaryDisplay(); return [pri, ...all.filter((d) => d.id !== pri.id)]; };
const display = () => displays()[displayIndex] || screen.getPrimaryDisplay();
function geometry() {
  const d = display();
  const pw = Math.round(d.size.width * d.scaleFactor), ph = Math.round(d.size.height * d.scaleFactor);
  const w = Math.min(MAX_W, pw); const h = Math.round(ph * (w / pw));
  return { pw, ph, w, h, k: pw / w, ox: Math.round(d.bounds.x * d.scaleFactor), oy: Math.round(d.bounds.y * d.scaleFactor) };
}
const toPhys = (x, y) => { const g = geometry(); return [g.ox + Math.round(Number(x) * g.k), g.oy + Math.round(Number(y) * g.k)]; };

async function grab(w, h) {
  const sources = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: w, height: h } });
  const d = display();
  return sources.find((s) => String(s.display_id) === String(d.id)) || sources[0];
}
async function screenshot(note) {
  const g = geometry();
  const src = await grab(g.w, g.h);
  if (!src) throw new Error("No screen to capture");
  let cursor = null;
  if (IS_WIN) { const c = (await pwsh("[ZIn]::Cursor()")).split(","); if (c.length === 2) cursor = { x: Math.round((Number(c[0]) - g.ox) / g.k), y: Math.round((Number(c[1]) - g.oy) / g.k) }; }
  return { image: src.thumbnail.toJPEG(74).toString("base64"), mime: "image/jpeg", width: g.w, height: g.h, cursor, display: displayIndex, displays: displays().length, note: note || `Display ${displayIndex + 1} of ${displays().length}, ${g.w}x${g.h}. Coordinates are in this image's pixels.` };
}
// Wait until the screen stops changing (or a cap), so screenshots show the result, not a transition.
async function settle(maxMs = 1500) {
  const t0 = Date.now(); let prev = null;
  while (Date.now() - t0 < maxMs) {
    const s = await grab(160, 90); const sig = s?.thumbnail.toBitmap();
    if (prev && sig && Buffer.compare(prev, sig) === 0) return;
    prev = sig; await new Promise((r) => setTimeout(r, 180));
  }
}

const VK = { enter: 0x0d, return: 0x0d, tab: 0x09, esc: 0x1b, escape: 0x1b, backspace: 0x08, delete: 0x2e, del: 0x2e, insert: 0x2d, space: 0x20, up: 0x26, down: 0x28, left: 0x25, right: 0x27, home: 0x24, end: 0x23, pageup: 0x21, pagedown: 0x22, capslock: 0x14, printscreen: 0x2c };
for (let i = 1; i <= 12; i++) VK["f" + i] = 0x6f + i;
const MOD = { ctrl: 0x11, control: 0x11, shift: 0x10, alt: 0x12, option: 0x12, win: 0x5b, super: 0x5b, cmd: 0x11, meta: 0x5b };
function combo(keys) {
  const parts = String(keys).toLowerCase().split("+").map((s) => s.trim()).filter(Boolean);
  const mods = parts.slice(0, -1).map((m) => { if (!MOD[m]) throw new Error(`Unknown modifier ${m}`); return MOD[m]; });
  const k = parts[parts.length - 1] || "";
  const vk = VK[k] ?? (k.length === 1 ? (/[a-z]/.test(k) ? k.toUpperCase().charCodeAt(0) : /[0-9]/.test(k) ? k.charCodeAt(0) : null) : MOD[k] ?? null);
  if (vk == null) throw new Error(`Unknown key ${k}`);
  return { mods, vk };
}
const psq = (s) => `'${String(s).replace(/'/g, "''")}'`;
const mac = (script) => new Promise((resolve, reject) => { const p = spawn("osascript", ["-e", script]); let e = ""; p.stderr.on("data", (d) => (e += d)); p.on("close", (c) => (c ? reject(new Error(e || "osascript failed")) : resolve())); });

async function act(a) {
  const action = a.action;
  if (a.display != null) displayIndex = Math.max(0, Math.min(displays().length - 1, Number(a.display) - 1));
  if (action === "screenshot") return screenshot();
  if (action === "zoom") {
    // Full-resolution crop of a region (screenshot coordinates), for small text and icons.
    const g = geometry();
    const [x, y, w, h] = [a.x, a.y, a.width ?? 400, a.height ?? 250].map(Number);
    const src = await grab(g.pw, g.ph);
    const img = src.thumbnail.crop({ x: Math.max(0, Math.round(x * g.k)), y: Math.max(0, Math.round(y * g.k)), width: Math.round(w * g.k), height: Math.round(h * g.k) });
    return { image: img.toJPEG(85).toString("base64"), mime: "image/jpeg", note: `Zoomed region at full resolution (scale ${g.k.toFixed(2)}x). Keep using coordinates from the normal screenshot.` };
  }
  if (action === "cursor_position") { const s = await screenshot(); return { cursor: s.cursor }; }
  if (!IS_WIN && process.platform !== "darwin") throw new Error("Computer control is supported on Windows and macOS.");
  if (action === "click" || action === "double_click" || action === "right_click" || action === "middle_click") {
    const [x, y] = toPhys(a.x, a.y);
    const btn = action === "right_click" ? "right" : action === "middle_click" ? "middle" : a.button || "left";
    if (IS_WIN) await pwsh(`[ZIn]::Click(${x}, ${y}, ${psq(btn)}, ${action === "double_click" ? 2 : 1})`);
    else { const s = display().scaleFactor; await mac(`tell application "System Events" to click at {${Math.round(x / s)}, ${Math.round(y / s)}}`); }
  } else if (action === "move") {
    const [x, y] = toPhys(a.x, a.y); if (IS_WIN) await pwsh(`[ZIn]::Glide(${x}, ${y})`);
  } else if (action === "drag") {
    const [x1, y1] = toPhys(a.x, a.y); const [x2, y2] = toPhys(a.to_x, a.to_y); if (IS_WIN) await pwsh(`[ZIn]::Drag(${x1}, ${y1}, ${x2}, ${y2})`);
  } else if (action === "scroll") {
    const g = geometry();
    const [x, y] = toPhys(a.x ?? g.w / 2, a.y ?? g.h / 2);
    const n = Math.max(1, Math.min(25, Number(a.amount ?? 3))) * 120;
    const dy = a.direction === "up" ? n : a.direction === "down" ? -n : 0;
    const dx = a.direction === "right" ? n : a.direction === "left" ? -n : 0;
    if (IS_WIN) await pwsh(`[ZIn]::Scroll(${x}, ${y}, ${dy}, ${dx})`);
  } else if (action === "type") {
    const text = String(a.text ?? "");
    if (IS_WIN) await pwsh(`[ZIn]::Type(${psq(text)})`);
    else await mac(`tell application "System Events" to keystroke ${JSON.stringify(text)}`);
  } else if (action === "key") {
    if (IS_WIN) { const { mods, vk } = combo(a.keys || ""); await pwsh(`[ZIn]::Key(@(${mods.join(",")}), ${vk})`); }
    else throw new Error("Key combos on macOS need Accessibility access; use type instead.");
  } else if (action === "wait") {
    await new Promise((r) => setTimeout(r, Math.min(10, Number(a.seconds ?? 1)) * 1000));
  } else throw new Error(`Unknown action ${action}`);
  await settle(Number(a.settle_ms ?? 1500));
  return screenshot();
}

module.exports = { act, screenshot, geometry, pwsh, dispose: () => { try { ps?.kill(); } catch { /* gone */ } } };
