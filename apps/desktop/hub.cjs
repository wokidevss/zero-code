// Zero hub: a localhost-only service the Zero MCP server talks to on behalf of every agent.
// It owns web search, long-term memory, user questions and coordination between sessions.
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, " ");
const strip = (s) => decode(s.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

// ---------- web ----------
async function ddg(query) {
  const r = await fetch(`https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`, { headers: { "User-Agent": UA, Accept: "text/html", "Accept-Language": "en-US,en;q=0.9" } });
  const html = await r.text();
  const links = [...html.matchAll(/<a[^>]+href="([^"]+)"[^>]*class=['"]result-link['"][^>]*>([\s\S]*?)<\/a>/g)];
  const snippets = [...html.matchAll(/class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/g)].map((m) => strip(m[1]));
  return links.slice(0, 8).map((m, i) => {
    let url = decode(m[1]);
    const u = url.match(/[?&]uddg=([^&]+)/);
    if (u) url = decodeURIComponent(u[1]);
    if (url.startsWith("//")) url = "https:" + url;
    let host = "";
    try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* ignore */ }
    return { title: strip(m[2]), url, host, snippet: snippets[i] || "" };
  }).filter((x) => x.host && !x.host.endsWith("duckduckgo.com"));
}

async function webSearch(queries) {
  const list = (Array.isArray(queries) ? queries : [queries]).filter(Boolean).slice(0, 5);
  const results = await Promise.all(list.map((q) => ddg(q).then((r) => ({ query: q, results: r }), (e) => ({ query: q, error: e.message, results: [] }))));
  return results;
}

async function webFetch(url) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,text/plain" }, redirect: "follow" });
  const type = r.headers.get("content-type") || "";
  const body = await r.text();
  const title = (body.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  const text = type.includes("html")
    ? strip(body.replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, " ").replace(/<(br|p|div|li|h[1-6])[^>]*>/gi, "\n"))
    : body;
  return { url: r.url, title: title ? strip(title) : "", text: text.slice(0, 14000) };
}

// ---------- memory ----------
// Module-level helpers (computer use) reach the renderer through the hub's request function, set in createHub.
let request = async () => ({});
function useRequest(fn) { request = fn; }
/* ---------- computer use: intent on screen, accessibility first, a live view in Zero ---------- */
const SAY = { screenshot: "Looking at the screen", window_screenshot: "Looking at the window", apps: "Checking your apps", windows: "Checking open windows", ui: "Reading the window", launch: "Opening an app", press: "Pressing a control", fill: "Filling in a field", focus: "Switching windows", click: "Clicking", double_click: "Double-clicking", right_click: "Right-clicking", type: "Typing", key: "Pressing keys", scroll: "Scrolling", drag: "Dragging", zoom: "Looking closer", wait: "Waiting" };
let liveTimer = null, liveRun = null, liveUntil = 0;
// Where the agent last pointed, in screen pixels, so Zero can draw its cursor over the live view.
let lastPt = null;
function cursorOf() {
  if (!lastPt) return undefined;
  try { const b = require("electron").screen.getPrimaryDisplay().bounds; return { x: (lastPt.x - b.x) / b.width, y: (lastPt.y - b.y) / b.height, click: lastPt.click, at: lastPt.at }; } catch { return undefined; }
}
/** One frame of the user's screen (with Zero's overlay hidden), sent to the live view; returns the JPEG. */
async function frame(runId, intent, action) {
  try {
    const { desktopCapturer, screen } = require("electron");
    const d = screen.getPrimaryDisplay();
    const w = 1280, h = Math.round(w * d.size.height / d.size.width);
    const src = (await require("./overlay.cjs").hiddenFor(() => desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: w, height: h } })))[0];
    if (!src) return null;
    const jpg = src.thumbnail.toJPEG(70);
    request("computer_frame", { runId, image: jpg.toString("base64"), intent, action, cursor: cursorOf(), at: Date.now() }).catch(() => {});
    return jpg;
  } catch { return null; }
}
function keepLive(runId, intent) {
  liveRun = runId; liveUntil = Date.now() + 9000;
  if (liveTimer) return;
  liveTimer = setInterval(() => { if (Date.now() > liveUntil) { clearInterval(liveTimer); liveTimer = null; request("computer_frame", { runId: liveRun, done: true }).catch(() => {}); return; } void frame(liveRun, undefined, undefined); }, 1200);
}

/* ---------- screenshots in the chat ---------- */
const SHOTS = path.join(require("node:os").homedir(), ".zero", "shots");
/** Save a JPEG/PNG (base64 or Buffer) to ~/.zero/shots and return a URL the Zero window can show. */
function saveShot(runId, data, mime = "image/jpeg") {
  try {
    fs.mkdirSync(SHOTS, { recursive: true });
    const file = path.join(SHOTS, `${String(runId).replace(/[^\w-]/g, "")}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.${/png/.test(mime) ? "png" : "jpg"}`);
    fs.writeFileSync(file, Buffer.isBuffer(data) ? data : Buffer.from(String(data), "base64"));
    return { file, url: "zero-file://f/" + encodeURIComponent(file) };
  } catch { return null; }
}
/** Show a tool's screenshot under its step in the chat (and remember it for share_screenshot). */
function showShot(s, tool, data, mime, extra = {}) {
  const saved = saveShot(s.runId, data, mime);
  if (!saved) return;
  s.lastShot = saved;
  request("tool_image", { runId: s.runId, tool, url: saved.url, ...extra }).catch(() => {});
}

// Each window's last screenshot geometry, so coordinates in it map back to the screen.
const winGeo = new Map(); // hwnd -> { x, y, width, height, iw, ih, title }
async function windowShot(s, win) {
  const uia = require("./uia.cjs");
  const r = await uia.shot(win);
  const img = require("electron").nativeImage.createFromBuffer(Buffer.from(r.image, "base64"));
  const sz = img.getSize();
  const hwnd = String((await uia.windows()).find((w) => w.title === r.window)?.hwnd ?? win);
  winGeo.set(hwnd, { ...r.rect, iw: sz.width, ih: sz.height, title: r.window });
  return { ...r, hwnd, width: sz.width, height: sz.height };
}
function resolveWin(a) {
  const w = String(a.window ?? "");
  if (winGeo.has(w)) return w;
  for (const [h, g] of winGeo) if (g.title && w && g.title.toLowerCase().includes(w.toLowerCase())) return h;
  return w;
}
/** The window's screen, with the agent's cursor, to the live view and the chat. Background mode never shows the real desktop. */
async function windowFrame(s, hwnd, intent, action, pt) {
  try {
    const r = await windowShot(s, hwnd);
    const cursor = pt ? { x: pt.x / r.width, y: pt.y / r.height, click: /click/.test(action || "") } : undefined;
    request("computer_frame", { runId: s.runId, image: r.image, intent, action, cursor, window: r.window, at: Date.now() }).catch(() => {});
    return { image: r.image, cursor };
  } catch { return null; }
}

async function computerStep(a, s) {
  // Background by default: act on one window through accessibility and window messages; the user's
  // mouse and keyboard are never used. Real input only when the user turned it on.
  if (!s.realInput && /^(click|double_click|right_click|middle_click|type|key|scroll|move|drag)$/.test(a.action)) return backgroundStep(a, s);
  const overlay = require("./overlay.cjs");
  const uia = require("./uia.cjs");
  const cu = require("./computer.cjs");
  const intent = String(a.intent || SAY[a.action] || "Working").slice(0, 90);
  overlay.activity(intent);
  request("computer_active", { runId: s.runId, action: a.action, intent }).catch(() => {});
  keepLive(s.runId, intent);
  let out;
  const point = (x, y, click) => { lastPt = { x, y, click: Boolean(click), at: Date.now() }; overlay.cursor(x, y, click); };
  const realClick = async (x, y) => { point(x, y, true); await cu.pwsh(`[ZIn]::Click(${x}, ${y}, 'left', 1)`); };
  switch (a.action) {
    case "apps": out = { browsers: uia.profiles().map((b) => ({ browser: b.browser, name: b.name, profiles: b.profiles.map((p) => ({ name: p.name, email: p.email, dir: p.dir })) })), installed: uia.apps().map((x) => x.name) }; break;
    case "windows": out = { windows: await uia.windows() }; break;
    case "launch": out = await uia.launch(a); await new Promise((r) => setTimeout(r, 1800)); out = { ...out, windows: (await uia.windows()).slice(0, 12) }; break;
    case "focus": out = s.realInput ? { focused: await uia.front(a.window) } : { note: "Background mode: no need to focus. Use window_screenshot, ui, press/fill or click {window, x, y} on it directly." }; break;
    case "ui": out = { window: a.window, elements: await uia.tree(a.window), note: "Act on these with press {element} or fill {element, text}; numbers stay valid until you call ui again." }; break;
    case "press": { const r = await uia.press(a.element); if (r.native) point(r.x, r.y, true); else await realClick(r.x, r.y); out = { pressed: a.element, how: r.native ? "accessibility (your mouse wasn't moved)" : "real click (the control has no accessible action)" }; await new Promise((res) => setTimeout(res, 600)); break; }
    case "fill": { const r = await uia.fill(a.element, String(a.text ?? "")); point(r.x, r.y, true); if (!r.native) { await realClick(r.x, r.y); await cu.pwsh(`[ZIn]::Type('${String(a.text ?? "").replace(/'/g, "''")}')`); } out = { filled: a.element, how: r.native ? "accessibility" : "click and type" }; break; }
    case "window_screenshot": { const r = await windowShot(s, a.window); out = { image: r.image, mime: r.mime, window: r.window, hwnd: r.hwnd, width: r.width, height: r.height, note: "This window only, even if covered. Use x/y in this image with click/scroll {window, x, y}." }; void windowFrame(s, r.hwnd, intent, a.action); return out; }
    default: {
      // Real input: show the agent's cursor where it acts.
      if (a.x != null && a.y != null && /click|move|drag|scroll/.test(a.action)) { const g = cu.geometry(); point(g.ox + Math.round(Number(a.x) * g.k), g.oy + Math.round(Number(a.y) * g.k), /click/.test(a.action)); }
      out = await overlay.hiddenFor(() => cu.act(a));
    }
  }
  // Every step leaves a picture in the chat: the agent's own screenshot when it took one, otherwise the screen after the step.
  const jpg = await frame(s.runId, intent, a.action);
  if (!(out && (out.image || out.images)) && jpg) showShot(s, "computer", jpg, "image/jpeg", { action: a.action, intent, cursor: cursorOf(), ui: true });
  return out;
}

async function backgroundStep(a, s) {
  const uia = require("./uia.cjs");
  const overlay = require("./overlay.cjs");
  const intent = String(a.intent || SAY[a.action] || "Working").slice(0, 90);
  overlay.activity(intent);
  request("computer_active", { runId: s.runId, action: a.action, intent }).catch(() => {});
  const needWin = /click|scroll|move|drag/.test(a.action);
  let hwnd = a.window != null ? resolveWin(a) : s.bgWin;
  if (!hwnd && needWin) return { error: "Pass window (title or hwnd from windows/launch) and x/y from that window's window_screenshot. Background mode acts on one window without using the user's mouse." };
  if (hwnd && !winGeo.has(hwnd)) await windowShot(s, hwnd).catch(() => {});
  const g = hwnd ? winGeo.get(hwnd) : null;
  if (needWin && !g) return { error: `No window matching "${a.window}". Call windows or launch first.` };
  const toScreen = (x, y) => [g.x + Number(x) * (g.width / g.iw), g.y + Number(y) * (g.height / g.ih)];
  let res, pt = null;
  try {
    if (/click/.test(a.action)) {
      const [sx, sy] = toScreen(a.x, a.y); pt = { x: Number(a.x), y: Number(a.y) };
      res = await uia.bgClick(hwnd, sx, sy, a.action === "right_click" ? "right" : "left", a.action === "double_click" ? 2 : 1);
      s.bgWin = hwnd;
    } else if (a.action === "type") {
      res = await uia.bgType(String(a.text ?? ""));
    } else if (a.action === "key") {
      const parts = String(a.keys || a.text || "").toLowerCase().split("+").map((x) => x.trim()).filter(Boolean);
      if (parts.length > 1) return { error: "Shortcuts with Ctrl/Alt/Win can't be sent in the background. Use ui + press on the menu item or button instead, or ask the user to allow real input in Settings." };
      const VK = { enter: 13, return: 13, tab: 9, escape: 27, esc: 27, backspace: 8, delete: 46, del: 46, space: 32, up: 38, down: 40, left: 37, right: 39, home: 36, end: 35, pageup: 33, pagedown: 34, f5: 116 };
      const k = parts[0] || ""; const vk = VK[k] ?? (k.length === 1 ? k.toUpperCase().charCodeAt(0) : null);
      if (vk == null) return { error: `Unknown key ${k}.` };
      res = await uia.bgKey(vk);
    } else if (a.action === "scroll") {
      const [sx, sy] = toScreen(a.x ?? g.iw / 2, a.y ?? g.ih / 2); pt = { x: Number(a.x ?? g.iw / 2), y: Number(a.y ?? g.ih / 2) };
      res = await uia.bgScroll(hwnd, sx, sy, a.direction || "down", Number(a.amount) || 3);
    } else return { error: `${a.action} isn't available in background mode. Use ui + press/fill, or click/type/key/scroll with window.` };
  } catch (e) { return { error: String(e.message || e).split("\n")[0] }; }
  await new Promise((r) => setTimeout(r, a.action === "type" ? 300 : 650));
  // Show the window after the step (to the agent as an image, and in Zero with the agent's cursor).
  const f = hwnd ? await windowFrame(s, hwnd, intent, a.action, pt) : null;
  const how = res?.how === "uia" ? "through the app's accessibility (no mouse)" : "as a message to the window (no mouse)";
  const out = { done: a.action, on: res?.target, how, window: g?.title };
  if (f?.image) showShot(s, "computer", f.image, "image/jpeg", { action: a.action, intent, cursor: f.cursor, ui: true });
  return f?.image ? { ...out, image: f.image, mime: "image/jpeg", note: "The window after this step." } : out;
}

function memoryStore(file) {
  let items = [];
  try { items = JSON.parse(fs.readFileSync(file, "utf8")); } catch { /* first run */ }
  const save = () => fs.writeFileSync(file, JSON.stringify(items, null, 2));
  return {
    all: () => items,
    add: (m) => { const it = { id: crypto.randomUUID(), at: Date.now(), ...m }; items.unshift(it); save(); return it; },
    remove: (id) => { items = items.filter((x) => x.id !== id); save(); },
    update: (id, text) => { items = items.map((x) => (x.id === id ? { ...x, text } : x)); save(); },
    search: (q, project) => {
      const words = String(q || "").toLowerCase().split(/\W+/).filter((w) => w.length > 2);
      return items
        .filter((m) => m.scope === "global" || m.project === project)
        .map((m) => ({ m, score: words.reduce((s, w) => s + (m.text.toLowerCase().includes(w) ? 1 : 0), 0) }))
        .filter((x) => !words.length || x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12)
        .map((x) => x.m);
    },
  };
}

function createHub({ userData, onQuestion, onMessage, onMemory, settings, request, capture }) {
  useRequest(request);
  const token = crypto.randomBytes(18).toString("hex");
  const memory = memoryStore(path.join(userData, "zero-memory.json"));
  const sessions = new Map(); // runId -> { runId, project, title, agent, claims:Set, inbox:[] }
  const questions = new Map(); // id -> resolve

  const others = (s) => [...sessions.values()].filter((x) => x.project === s.project && x.runId !== s.runId);

  const tools = {
    web_search: async (a) => webSearch(a.queries ?? a.query),
    web_fetch: async (a) => webFetch(a.url),
    ask_user: (a, s) => new Promise((resolve) => {
      const id = crypto.randomUUID();
      questions.set(id, resolve);
      onQuestion({ id, runId: s.runId, question: a.question, options: a.options || [], multi: Boolean(a.multi) });
    }),
    memory_search: async (a, s) => {
      if (!settings().memory) return { disabled: true, items: [] };
      return { items: memory.search(a.query, s.project).map(({ id, text, scope }) => ({ id, text, scope })) };
    },
    memory_save: async (a, s) => {
      if (!settings().memory) return { disabled: true };
      const it = memory.add({ text: String(a.text).slice(0, 600), scope: a.scope === "global" ? "global" : "project", project: s.project, source: s.title });
      onMemory(it);
      return { saved: it.id };
    },
    sessions_list: async (_a, s) => others(s).map((x) => ({ id: x.runId, title: x.title, agent: x.agent, claimed_files: [...x.claims] })),
    session_message: async (a, s) => {
      const to = sessions.get(a.to);
      if (!to || to.project !== s.project) return { error: "No such session in this project" };
      const msg = { from: s.runId, fromTitle: s.title, text: String(a.text).slice(0, 2000), at: Date.now() };
      to.inbox.push(msg);
      onMessage({ ...msg, to: a.to });
      return { delivered: true };
    },
    inbox_read: async (_a, s) => { const m = s.inbox.splice(0); return { messages: m }; },
    spawn_session: async (a, s) => request("spawn", { parentRun: s.runId, title: String(a.title || "Subtask"), prompt: String(a.prompt || ""), agent: a.agent, model: a.model }),
    session_status: async (a, s) => request("status", { project: s.project, id: a.id }),
    wake_session: async (a, s) => request("wake", { from: s.title, id: a.id, message: String(a.message || "") }),
    stop_session: async (a) => request("stop", { id: a.id }),
    // ---- documents and sheets that open as tabs in Zero ----
    doc_create: async (a, s) => request("doc_create", { runId: s.runId, project: s.project, title: String(a.title || "Untitled"), markdown: String(a.markdown || "") }),
    doc_update: async (a, s) => request("doc_update", { runId: s.runId, id: String(a.id), markdown: String(a.markdown || ""), mode: a.mode === "append" ? "append" : "replace", title: a.title }),
    doc_list: async (_a, s) => request("doc_list", { project: s.project }),
    sheet_create: async (a, s) => {
      const name = String(a.title || "sheet").replace(/[^\w .-]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "sheet";
      let file = path.join(s.cwd || s.project, name + ".csv"); let n = 2;
      while (fs.existsSync(file)) file = path.join(s.cwd || s.project, `${name}-${n++}.csv`);
      fs.writeFileSync(file, toCsv(a.rows), "utf8");
      await request("open_file", { runId: s.runId, path: file, tab: true });
      return { path: file, rows: (a.rows || []).length };
    },
    sheet_update: async (a, s) => {
      const file = path.resolve(String(a.path));
      if (!file.startsWith(path.resolve(s.cwd || s.project))) throw new Error("That sheet is outside this project.");
      fs.writeFileSync(file, toCsv(a.rows), "utf8");
      await request("open_file", { runId: s.runId, path: file, tab: true });
      return { path: file, rows: (a.rows || []).length };
    },
    // ---- browser and computer use, both behind the user's permission ----
    browser: async (a, s) => {
      if (!s.browserOk) {
        const r = await request("approve", { runId: s.runId, tool_name: "browser", input: a, kind: "browser" }, 30 * 60 * 1000);
        if (r?.behavior !== "allow") return { denied: true, message: r?.message || "The user didn't allow browser control." };
        s.browserOk = true;
      }
      return require("./browser.cjs").act(a, request);
    },
    computer: async (a, s) => {
      if (!s.computerOk) {
        const r = await request("approve", { runId: s.runId, tool_name: "computer", input: a, kind: "computer" }, 30 * 60 * 1000);
        if (r?.behavior !== "allow") return { denied: true, message: r?.message || "The user didn't allow computer control." };
        s.computerOk = true;
      }
      return computerStep(a, s);
    },
    // Claude Code's --permission-prompt-tool: every tool call that isn't pre-approved lands here.
    approve: async (a, s) => {
      const r = await request("approve", { runId: s.runId, tool_name: a.tool_name, input: a.input || {}, kind: "tool" }, 30 * 60 * 1000);
      return r?.behavior === "allow"
        ? JSON.stringify({ behavior: "allow", updatedInput: a.input || {} })
        : JSON.stringify({ behavior: "deny", message: r?.message || "The user denied this. Ask them how to proceed instead of retrying." });
    },
    artifact_create: async (a, s) => request("artifact", { op: "create", runId: s.runId, title: a.title, kind: a.kind, code: a.code }),
    artifact_update: async (a, s) => request("artifact", { op: "update", runId: s.runId, id: a.id, title: a.title, code: a.code, note: a.note }),
    artifact_list: async () => request("artifact", { op: "list" }),
    artifact_get: async (a) => request("artifact", { op: "get", id: a.id }),
    mod_list: async () => request("mods", { op: "list" }),
    mod_guide: async () => request("mods", { op: "guide" }),
    // A real screenshot of Zero with the current mods, on the view the agent asks for.
    mod_preview: async (a) => {
      await request("mods", { op: "view", view: a.view || "chat" });
      await new Promise((r) => setTimeout(r, 900));
      const img = await capture();
      if (!img) return { error: "Zero's window isn't available." };
      const small = img.getSize().width > 1400 ? img.resize({ width: 1400 }) : img;
      await request("mods", { op: "view", view: "back" });
      return { image: small.toJPEG(80).toString("base64"), mime: "image/jpeg", view: a.view || "chat", note: "This is Zero right now. Check contrast, panels against the background, the sidebar, tabs, composer and buttons." };
    },
    mod_save: async (a) => request("mods", { op: "save", mod: a.mod || a }),
    mod_toggle: async (a) => request("mods", { op: "toggle", id: a.id, on: a.on !== false }),
    mod_remove: async (a) => request("mods", { op: "remove", id: a.id }),
    skill_list: async () => require("./skills.cjs").list(settings().skillsOff || []).map(({ name, description, builtin, enabled }) => ({ name, description, builtin, enabled })),
    skill_read: async (a) => {
      const sk = require("./skills.cjs");
      const hit = sk.list(settings().skillsOff || []).find((x) => x.name === a.name);
      if (hit && !hit.enabled) return { error: `The ${a.name} skill is turned off in Settings > Skills.` };
      return sk.read(a.name);
    },
    skill_install: async (a, s) => {
      const r = await request("approve", { runId: s.runId, tool_name: "skill_install", input: a.url ? { url: a.url } : { name: a.name, description: a.description }, kind: "tool" }, 30 * 60 * 1000);
      if (r?.behavior !== "allow") return { denied: true, message: r?.message || "The user didn't approve installing this skill." };
      const out = await require("./skills.cjs").install(a);
      request("skills", { op: "changed" }).catch(() => {});
      return out;
    },
    skill_toggle: async (a) => {
      const sk = require("./skills.cjs");
      const hit = sk.list(settings().skillsOff || []).find((x) => x.name === a.name);
      if (!hit) return { error: `No skill named ${a.name}.` };
      const on = a.on !== false;
      if (hit.builtin) await request("skills", { op: "toggle", name: hit.name, on });
      else sk.setEnabled(hit.name, on);
      request("skills", { op: "changed" }).catch(() => {});
      return { name: hit.name, enabled: on };
    },
    server_start: async (a, s) => {
      const out = await require("./servers.cjs").start({ command: String(a.command || ""), cwd: a.cwd || s.cwd });
      if (out.url) request("server_started", { runId: s.runId, url: out.url, command: out.command }).catch(() => {});
      return out;
    },
    server_list: async () => require("./servers.cjs").list(),
    app_create: async (a, s) => {
      const apps = require("./apps.cjs");
      const out = await apps.create({ name: String(a.name || "App"), kind: a.kind, cwd: a.cwd || s.cwd, threadId: s.runId });
      request("app", { op: "upsert", runId: s.runId, app: { ...out, status: "stopped" } }).catch(() => {});
      return out;
    },
    app_run: async (a, s) => {
      const apps = require("./apps.cjs");
      const out = await apps.run(String(a.id || ""));
      request("app", { op: "upsert", runId: s.runId, app: { ...apps.get(String(a.id)), status: out.status, url: out.url } }).catch(() => {});
      return out;
    },
    app_check: async (a) => {
      const apps = require("./apps.cjs");
      let st = apps.list().find((x) => x.id === a.id);
      if (!st) return { error: "No app with that id. Call app_list." };
      if (!st.url) { const r = await apps.run(st.id); if (!r.url) return { error: "The app isn't running and failed to start.", ...r }; st = { ...st, url: r.url }; }
      return require("./appcheck.cjs").check(st.url);
    },
    app_commit: async (a, s) => {
      const apps = require("./apps.cjs");
      const out = await apps.commit(String(a.id || ""), a.message);
      request("app", { op: "upsert", runId: s.runId, app: { ...apps.get(String(a.id)), committed: Date.now() } }).catch(() => {});
      return out;
    },
    app_logs: async (a) => require("./apps.cjs").logs(String(a.id || "")),
    app_stop: async (a) => require("./apps.cjs").stop(String(a.id || "")),
    app_list: async () => require("./apps.cjs").list(),
    bot_list: async (_a, s) => request("bots", { op: "list", runId: s.runId }),
    // Zero's own computer for any agent: the same background Linux desktop bots use, with a real mouse.
    own_computer: async (a, s) => {
      const id = s.botId || "zero";
      const sb = require("./computers.cjs");
      if (!(await sb.running(id))) { request("computer_active", { runId: s.runId, action: "start", intent: "Starting Zero's computer" }).catch(() => {}); await sb.start(id); }
      const intent = String(a.intent || "").slice(0, 90);
      const out = await sb.act(id, a);
      const shot = out.image ? out : (!out.error && a.action !== "wait" ? await sb.shot(id, 960) : null);
      if (shot?.image) {
        request("computer_frame", { runId: s.runId, image: shot.image, intent, action: a.action, cursor: shot.cursor ? { ...shot.cursor, click: /click/.test(a.action) } : undefined, own: true, at: Date.now() }).catch(() => {});
        if (!out.image) showShot(s, "own_computer", shot.image, shot.mime, { action: a.action, intent, cursor: shot.cursor ? { ...shot.cursor, click: /click/.test(a.action) } : undefined, ui: true });
      }
      if (out.image) return { image: out.image, mime: out.mime, width: out.width, height: out.height };
      return out;
    },
    bot_computer: async (a, s) => {
      if (!s.botId) return { error: "Only Zero bots have their own computer." };
      const sb = require("./computers.cjs");
      if (!(await sb.running(s.botId))) await sb.start(s.botId);
      request("bot_activity", { botId: s.botId, runId: s.runId, intent: String(a.intent || "").slice(0, 90), action: a.action, x: a.x, y: a.y }).catch(() => {});
      const out = await sb.act(s.botId, a);
      if (out.image) return { image: out.image, mime: out.mime, width: out.width, height: out.height, cursor: out.cursor };
      // The screen after each step, for the chat (the model only sees screenshots it asks for).
      if (!out.error && a.action !== "wait") void sb.shot(s.botId, 960).then((r) => { if (r.image) showShot(s, "bot_computer", r.image, r.mime, { action: a.action, intent: a.intent, cursor: r.cursor, ui: true }); });
      return out;
    },
    // Many file changes at once, safely: deletes go to the Recycle Bin, everything stays inside the workspace.
    file_ops: async (a, s) => {
      const { shell } = require("electron");
      const base = path.resolve(s.cwd || s.project || ".");
      const roots = [base, s.project && path.resolve(s.project)].filter(Boolean).map((r) => r.toLowerCase() + path.sep);
      const inside = (p) => roots.some((r) => (p.toLowerCase() + path.sep).startsWith(r)) && !roots.includes(p.toLowerCase() + path.sep);
      const expand = (o) => {
        if (!o.glob) return [path.resolve(base, String(o.path || ""))];
        try { return fs.globSync(String(o.glob), { cwd: path.resolve(base, String(o.path || ".")) }).map((m) => path.resolve(base, String(o.path || "."), m)); } catch { return []; }
      };
      const results = [];
      for (const o of (Array.isArray(a.ops) ? a.ops : []).slice(0, 200)) {
        const op = String(o.op || "");
        for (const p of expand(o).slice(0, 2000)) {
          const rel = path.relative(base, p) || p;
          const to = o.to ? path.resolve(base, String(o.to)) : null;
          const row = { op, path: rel, to: to ? path.relative(base, to) : undefined, ok: false };
          try {
            if (!inside(p) || (to && !inside(to))) throw new Error("outside the workspace");
            if (op === "delete") { if (!fs.existsSync(p)) throw new Error("not found"); await shell.trashItem(p); }
            else if (op === "rename" || op === "move") { if (!to) throw new Error("needs to"); const dest = o.glob ? path.join(to, path.basename(p)) : to; if (fs.existsSync(dest)) throw new Error("already exists"); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.renameSync(p, dest); row.to = path.relative(base, dest); }
            else if (op === "copy") { if (!to) throw new Error("needs to"); const dest = o.glob ? path.join(to, path.basename(p)) : to; fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.cpSync(p, dest, { recursive: true, errorOnExist: true, force: false }); row.to = path.relative(base, dest); }
            else if (op === "mkdir") fs.mkdirSync(p, { recursive: true });
            else throw new Error(`unknown op ${op}`);
            row.ok = true;
          } catch (e) { row.error = String(e.message || e).split("\n")[0]; }
          results.push(row);
        }
      }
      const ok = results.filter((r) => r.ok).length;
      return { done: ok, failed: results.length - ok, results: results.slice(0, 300), note: results.some((r) => r.op === "delete" && r.ok) ? "Deleted items went to the Recycle Bin; the user can restore them." : undefined };
    },
    share_screenshot: async (a, s) => {
      if (!s.lastShot) return { error: "Take a screenshot first (browser, computer or bot_computer), then share it." };
      await request("tool_image", { runId: s.runId, share: true, url: s.lastShot.url, caption: String(a.caption || "").slice(0, 200) }).catch(() => {});
      return { shared: true, note: "The screenshot is shown in your reply. Refer to it instead of describing it at length." };
    },
    bot_shell: async (a, s) => {
      if (!s.botId) return { error: "Only Zero bots have their own shell." };
      request("bot_activity", { botId: s.botId, runId: s.runId, intent: "Running " + String(a.command).split(/\r?\n/)[0].slice(0, 60), action: "shell" }).catch(() => {});
      return require("./computers.cjs").exec(s.botId, String(a.command || ""), Number(a.timeout_s) || 120);
    },
    bot_message: async (a, s) => request("bots", { op: "message", runId: s.runId, to: String(a.to || ""), text: String(a.text || ""), wait: Boolean(a.wait) }, 15 * 60 * 1000),
    server_logs: async (a) => require("./servers.cjs").logs(String(a.id || ""), Number(a.lines) || 60),
    server_stop: async (a) => require("./servers.cjs").stop(String(a.id || "")),
    claim_files: async (a, s) => {
      const conflicts = [];
      for (const p of a.paths || []) {
        const owner = others(s).find((x) => x.claims.has(p));
        if (owner) conflicts.push({ path: p, held_by: owner.title, session: owner.runId });
        else s.claims.add(p);
      }
      return { claimed: [...s.claims], conflicts };
    },
  };

  const server = http.createServer(async (req, res) => {
    if (req.method !== "POST" || req.url !== "/tool" || req.headers["x-zero-token"] !== token) { res.writeHead(404).end(); return; }
    let body = "";
    for await (const c of req) body += c;
    try {
      const { name, args, session } = JSON.parse(body);
      const s = sessions.get(session);
      if (!s) throw new Error("Unknown session");
      const fn = tools[name];
      if (!fn) throw new Error(`Unknown tool ${name}`);
      const out = await fn(args || {}, s);
      // Screenshots the agent takes also show up under its step in the chat.
      if (out && typeof out === "object" && name !== "share_screenshot") {
        if (out.image) showShot(s, name, out.image, out.mime, { action: args?.action, intent: args?.intent, cursor: name === "computer" ? cursorOf() : out.cursor });
        else if (Array.isArray(out.images)) out.images.slice(0, 4).forEach((im) => showShot(s, name, im.data, im.mime, { label: im.label }));
      }
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ ok: true, out }));
    } catch (e) {
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ ok: false, error: e.message }));
    }
  });

  return {
    token,
    memory,
    webSearch,
    start: () => new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`))),
    register: (s) => sessions.set(s.runId, { ...s, claims: new Set(), inbox: [] }),
    unregister: (runId) => sessions.delete(runId),
    answer: (id, text) => { questions.get(id)?.(text); questions.delete(id); },
    sessions: () => [...sessions.values()].map((x) => ({ runId: x.runId, project: x.project, title: x.title, claims: [...x.claims] })),
  };
}

function toCsv(rows) {
  const cell = (v) => { const t = v == null ? "" : String(v); return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  return (Array.isArray(rows) ? rows : []).map((r) => (Array.isArray(r) ? r : [r]).map(cell).join(",")).join("\n") + "\n";
}

module.exports = { createHub, webSearch, webFetch };
