// Zero Code desktop shell.
// Frameless window, a file-system bridge limited to opened folders, agent runs with Zero's
// MCP tools (web search, questions, memory, session coordination), git and notifications.
const { app, BrowserWindow, ipcMain, nativeTheme, shell, dialog, Notification, protocol, net } = require("electron");
// Zero's data lived in %APPDATA%/@zero/desktop before the app had a product name. Keep using that folder
// when it exists, so chats, accounts and settings carry over (must run before anything reads userData).
{ const legacy = require("node:path").join(app.getPath("appData"), "@zero", "desktop"); if (!app.commandLine.hasSwitch("user-data-dir") && require("node:fs").existsSync(legacy)) { app.setPath("userData", legacy); app.setPath("sessionData", legacy); } }
const { pathToFileURL } = require("node:url");
// zero-file:// serves project files and attachments to the renderer (images, video with seeking, PDF, docx bytes).
protocol.registerSchemesAsPrivileged([{ scheme: "zero-file", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true, corsEnabled: true } }, { scheme: "zero-ui", privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true } }]);
const path = require("node:path");
const fs = require("node:fs/promises");
const { existsSync } = require("node:fs");
const agents = require("./agents/adapters.cjs");
const git = require("./git.cjs");
const { createHub } = require("./hub.cjs");
const auth = require("./agents/auth.cjs");
const login = require("./agents/login.cjs");
const github = require("./github.cjs");
const integ = require("./integrations.cjs");
const term = require("./term.cjs");
const { createKeys, generateImage } = require("./keys.cjs");
let keys = null;
const authMethods = {};

const DEV_URL = process.env.ZERO_DEV_URL;
const THEMES = {
  light: { color: "#f7f7f8", symbolColor: "#55555c" },
  paper: { color: "#f3f1ec", symbolColor: "#5f5a51" },
  dark: { color: "#0f0f11", symbolColor: "#a1a1a8" },
  graphite: { color: "#1a1b1e", symbolColor: "#a6a8ae" },
  midnight: { color: "#000000", symbolColor: "#9a9aa2" },
};
const DARK = new Set(["dark", "graphite", "midnight"]);
let win = null;
let prefs = { memory: true, notifications: true };
const toRenderer = (ch, ...a) => { if (win && !win.isDestroyed()) win.webContents.send(ch, ...a); };

function notify(title, body) {
  if (!prefs.notifications || !Notification.isSupported() || win?.isFocused()) return;
  const n = new Notification({ title, body, silent: false });
  n.on("click", () => { win?.show(); win?.focus(); });
  n.show();
}

// ---------- hub ----------
let hubUrl = null;
const pendingReq = new Map();
const request = (type, payload, timeout = 20000) => new Promise((resolve) => {
  const id = Math.random().toString(36).slice(2);
  pendingReq.set(id, resolve);
  toRenderer("zero:request", { id, type, payload });
  setTimeout(() => { if (pendingReq.has(id)) { pendingReq.delete(id); resolve({ error: "Zero did not answer in time", behavior: "deny", message: "No answer from the user in time." }); } }, timeout);
});
ipcMain.handle("browser:register", (_e, id) => { require("./browser.cjs").register(id); return true; });
ipcMain.handle("browser:emulate", (_e, id, device, fit) => require("./browser.cjs").emulate(id, device, fit));
ipcMain.handle("browser:clear", async (_e, id) => { const wc = require("electron").webContents.fromId(id); if (!wc) return false; await wc.session.clearStorageData(); await wc.session.clearCache(); return true; });
ipcMain.handle("browser:probe", async (_e, urls) => Promise.all((urls || []).slice(0, 12).map((u) => new Promise((res) => { const req = require("http").get(u, { timeout: 1200 }, (r) => { r.resume(); res(true); }); req.on("error", () => res(false)); req.on("timeout", () => { req.destroy(); res(false); }); }))));
ipcMain.handle("zero:respond", (_e, id, result) => { pendingReq.get(id)?.(result); pendingReq.delete(id); });
const hub = createHub({
  capture: () => (win && !win.isDestroyed() ? win.webContents.capturePage() : null),
  userData: app.getPath("userData"),
  settings: () => prefs,
  onQuestion: (q) => { toRenderer("zero:question", q); notify("Your agent has a question", q.question); },
  onMessage: (m) => toRenderer("zero:session-message", m),
  onMemory: (m) => toRenderer("zero:memory", m),
  request,
});

// ---------- file system, sandboxed to opened folders ----------
const roots = new Set();
// Screenshots agents take are saved here and shown in the chat.
roots.add(path.join(require("node:os").homedir(), ".zero", "shots"));
const allowedFiles = new Set(); // single files the user attached or dropped in
function inRoot(p) {
  const full = path.resolve(p);
  if (allowedFiles.has(full)) return full;
  for (const r of roots) if (full === r || full.startsWith(r + path.sep)) return full;
  throw new Error("Path is outside the opened project");
}
const HIDDEN = new Set([".git", ".DS_Store", "Thumbs.db"]);

ipcMain.handle("fs:pick", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openDirectory", "createDirectory"], title: "Open a project folder" });
  if (r.canceled || !r.filePaths[0]) return null;
  const root = path.resolve(r.filePaths[0]);
  roots.add(root);
  return { path: root, name: path.basename(root) };
});
ipcMain.handle("fs:pickFiles", async () => {
  const r = await dialog.showOpenDialog(win, { properties: ["openFile", "multiSelections"], title: "Attach files" });
  if (r.canceled) return [];
  return Promise.all(r.filePaths.map(async (p) => { allowedFiles.add(path.resolve(p)); const st = await fs.stat(p).catch(() => null); return { path: p, name: path.basename(p), size: st?.size }; }));
});
ipcMain.handle("fs:allow", (_e, root) => { if (existsSync(root)) roots.add(path.resolve(root)); return existsSync(root); });
// A file the user dropped or pasted into the composer: allow just that file.
ipcMain.handle("fs:allowFile", (_e, file) => { const full = path.resolve(file); if (existsSync(full)) allowedFiles.add(full); return existsSync(full); });
ipcMain.handle("fs:stat", async (_e, file) => { const st = await fs.stat(inRoot(file)); return { size: st.size, mtime: st.mtimeMs, dir: st.isDirectory() }; });
// Live preview: tell the renderer when an open file changes on disk.
const watchers = new Map();
ipcMain.handle("fs:watch", (e, file) => {
  const full = inRoot(file);
  if (watchers.has(full)) { watchers.get(full).n++; return true; }
  let t;
  const w = require("node:fs").watch(full, () => { clearTimeout(t); t = setTimeout(() => { if (!e.sender.isDestroyed()) e.sender.send("fs:changed", full); }, 120); });
  w.on("error", () => {});
  watchers.set(full, { w, n: 1 });
  return true;
});
ipcMain.handle("fs:unwatch", (_e, file) => { const full = path.resolve(file); const x = watchers.get(full); if (x && --x.n <= 0) { x.w.close(); watchers.delete(full); } return true; });
ipcMain.handle("fs:list", async (_e, dir) => {
  const items = await fs.readdir(inRoot(dir), { withFileTypes: true });
  return items.filter((d) => !HIDDEN.has(d.name))
    .map((d) => ({ name: d.name, path: path.join(path.resolve(dir), d.name), dir: d.isDirectory() }))
    .sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
});
ipcMain.handle("fs:read", async (_e, file) => {
  const full = inRoot(file);
  const st = await fs.stat(full);
  if (st.isDirectory()) return { dir: true, size: 0 };
  if (st.size > 2_000_000) return { tooLarge: true, size: st.size };
  return { text: await fs.readFile(full, "utf8"), size: st.size };
});
ipcMain.handle("fs:write", async (_e, file, text) => { await fs.writeFile(inRoot(file), text, "utf8"); return true; });
ipcMain.handle("fs:rename", async (_e, from, to) => { await fs.rename(inRoot(from), inRoot(to)); return true; });
ipcMain.handle("fs:delete", async (_e, p) => { await shell.trashItem(inRoot(p)); return true; });
ipcMain.handle("fs:mkdir", async (_e, p) => { await fs.mkdir(inRoot(p), { recursive: true }); return true; });
ipcMain.handle("fs:reveal", (_e, p) => { shell.showItemInFolder(inRoot(p)); return true; });
ipcMain.handle("fs:url", (_e, file) => "zero-file://f/" + encodeURIComponent(inRoot(file)));

// ---------- agents ----------
const runs = new Map();
ipcMain.handle("agents:detect", () => agents.detect());
ipcMain.handle("web:ogimage", (_e, url) => require("./ogimage.cjs").ogImage(String(url)));
ipcMain.handle("deploy:auth", () => require("./deployauth.cjs").status());
ipcMain.handle("apps:list", () => require("./apps.cjs").list());
ipcMain.handle("apps:run", (_e, id) => require("./apps.cjs").run(id));
ipcMain.handle("apps:stop", (_e, id) => require("./apps.cjs").stop(id));
ipcMain.handle("apps:logs", (_e, id) => require("./apps.cjs").logs(id));
ipcMain.handle("apps:tree", (_e, id) => require("./apps.cjs").tree(id));
ipcMain.handle("apps:history", (_e, id) => require("./apps.cjs").history(id));
ipcMain.handle("apps:data", (_e, id, table) => require("./apps.cjs").data(id, table));
ipcMain.handle("apps:export", async (_e, id) => { const r = await require("./apps.cjs").exportZip(id); if (r.file) shell.showItemInFolder(r.file); return r; });
ipcMain.handle("apps:remove", (_e, id) => require("./apps.cjs").remove(id, (p) => shell.trashItem(p)));
// An app in its own window, sized from its manifest.
ipcMain.handle("apps:window", async (_e, id) => {
  const apps = require("./apps.cjs");
  let a = apps.list().find((x) => x.id === id);
  if (!a) return { error: "No such app." };
  if (!a.url) { const r = await apps.run(id); if (!r.url) return r; a = { ...a, url: r.url }; }
  let size = { width: 1100, height: 760 };
  try { size = { ...size, ...JSON.parse(require("node:fs").readFileSync(path.join(a.path, "zero.json"), "utf8")).window }; } catch { /* defaults */ }
  const w = new BrowserWindow({ width: size.width, height: size.height, title: a.name, autoHideMenuBar: true, backgroundColor: "#ffffff", ...(existsSync(APP_ICON) ? { icon: APP_ICON } : {}), webPreferences: { partition: "persist:zero-apps", sandbox: true } });
  w.loadURL(a.url);
  return { ok: true };
});
// Auto: a small model sorts each message (kind, difficulty, length) so routing isn't a keyword guess.
// classifier.cjs picks the fastest sorter the user has (an API key, Ollama, or a signed-in CLI).
const sorter = () => require("./classifier.cjs");
const signedIn = new Map(); // agent -> { ok, at }
const sorterReady = () => sorter().configure({ keys, signedIn: async (id) => { const c = signedIn.get(id); if (c && Date.now() - c.at < 5 * 60000) return c.ok; const ok = !!(await auth.status(id).catch(() => null))?.signedIn; signedIn.set(id, { ok, at: Date.now() }); return ok; } });
ipcMain.handle("agents:classify", async (_e, text, meta) => (await sorter().classify(text, meta || {})).cls);
ipcMain.handle("agents:sorters", (_e, force) => sorter().list(!!force));
ipcMain.handle("agents:sorterWarm", () => { void sorter().warm(); });
ipcMain.handle("agents:text", (_e, prompt) => agents.quickText(String(prompt).slice(0, 60000)).catch(() => ""));
ipcMain.handle("agents:title", (_e, text, accountDir) => agents.quickTitle(text, accountDir ? accounts.envFor("claude", accountDir) : {}).catch(() => ""));
const finals = new Map(); // runId -> finish(how), run once when a run ends however it ends
ipcMain.handle("agents:run", async (e, opts) => {
  inRoot(opts.cwd);
  const runId = `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const send = (ev) => { if (!e.sender.isDestroyed()) e.sender.send("agents:event", runId, ev); };
  const project = opts.projectRoot || opts.cwd;
  hub.register({ runId, project, cwd: opts.cwd, title: opts.title || "Untitled", agent: opts.agent, botId: opts.botId, realInput: prefs.computerRealInput === true, browserOk: opts.perm === "all" || opts.allowBrowser, computerOk: opts.perm === "all" || opts.allowComputer });
  if (opts.botId) {
    // A bot works on its own Linux computer: shell through bot_shell, never the user's machine.
    opts.disallow = [...(opts.disallow || []), "Bash", "BashOutput", "KillShell"];
    try { require("./computers.cjs").start(opts.botId).catch(() => {}); } catch { /* no sandbox */ }
  }
  const mcp = hubUrl && opts.tools !== false ? {
    command: process.execPath,
    args: [path.join(__dirname, "zero-mcp.cjs")],
    env: { ELECTRON_RUN_AS_NODE: "1", ZERO_HUB_URL: hubUrl, ZERO_HUB_TOKEN: hub.token, ZERO_SESSION: runId, ...(opts.botId ? { ZERO_BOT: String(opts.botId) } : {}) },
  } : undefined;
  // Connected services and synced folders ride along with every run.
  const cx = await connectors.forAgents().catch(() => ({ servers: {}, dirs: [] }));
  cx.dirs.forEach((d) => roots.add(path.resolve(d.path)));
  const env = { ...(opts.accountDir ? accounts.envFor(opts.agent, opts.accountDir) : keys ? keys.envFor(opts.agent, authMethods[opts.agent]) : {}) };
  if (process.platform === "win32") {
    env.PSExecutionPolicyPreference = "Bypass"; // this process only: lets npm.ps1/npx.ps1 run
    try { const cx = require("./agents/bins.cjs").resolveBin("codex"); if (cx) { const dir = require("node:path").dirname(cx); env.PATH = `${process.env.PATH || process.env.Path || ""};${dir}`; env.Path = env.PATH; } } catch { /* no codex */ }
  }
  const now = new Date();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const who = opts.userName || require("node:os").userInfo().username;
  const shell = process.platform === "win32"
    ? (opts.agent === "claude" ? "Windows 11. Your Bash tool runs Git Bash (POSIX): use forward slashes and Unix commands; for Windows-only tasks call powershell -NoProfile -Command \"…\"." : "Windows 11. Shell commands run in PowerShell: use PowerShell syntax (Get-ChildItem, Test-Path, $env:VAR), not bash.")
    : process.platform === "darwin" ? "macOS with zsh." : "Linux with bash.";
  opts.rules = [...(opts.rules || []), `Context: you are working for ${who}. Local time is ${now.toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} (${tz}). Machine: ${shell}`];
  try { const idx = require("./skills.cjs").promptIndex(prefs.skillsOff || []); if (idx) opts.rules.push(idx); } catch { /* no skills */ }
  try { opts.rules.push(await require("./machine.cjs").context(opts.agent)); } catch { /* scan failed */ }
  // Long-term memory rides along with every run, so agents know the user without having to look it up.
  // What the user's thumbs up/down taught Zero (reviewed in the background; off when learning is off).
  if (prefs.learn !== false) { try { const r = require("./feedback.cjs").rules(); if (r) opts.rules.push(r); } catch { /* none yet */ } }
  opts.rules.push("Screenshots: when the user would benefit from seeing the screen (a result, a finished page, an error), call share_screenshot with a one-line caption after taking the screenshot.");
  if (prefs.memory !== false) {
    let mems = [];
    try { mems = hub.memory.all().filter((m) => m.scope === "global" || m.project === project).slice(-24); } catch { /* store not ready */ }
    if (mems.length) opts.rules.push(`What you already know about the user and this project, from long-term memory (use it; don't ask again):\n${mems.map((m) => `  - ${String(m.text).replace(/\s+/g, " ")}`).join("\n")}`);
    opts.rules.push(prefs.autoMemory === false
      ? "Only call memory_save when the user explicitly asks you to remember something."
      : "Long-term memory: when the user shares something durable about themselves or their work (name, role, preferences, tools and stack, style, recurring goals, a decision and its reason, a project convention), call memory_save right away with one short, self-contained sentence (scope global for personal facts, project for project facts). Skip one-off task details, anything already listed above, and secrets. Don't announce it in your reply; Zero shows it.");
  }
  const skillDirs = [{ name: "Zero skills (read only)", path: path.join(__dirname, "skills-builtin") }];
  const log = { ask: String(opts.prompt || "").replace(/^[\s\S]*The user's new message:\s*/, ""), reply: "", actions: [], ids: new Set(), files: new Set() };
  // However a run ends (finished, failed or stopped): keep the project notes current and save a version of any
  // app whose files the agent changed, so the app's history matches what happened.
  let ended = false;
  const finish = (how) => {
    if (ended) return; ended = true;
    if (prefs.memory !== false && prefs.autoMemory !== false && !/^(About:|Compacting:)/.test(opts.title || "") && (log.actions.length || log.reply.trim())) {
      try { require("./projnotes.cjs").update(hub.memory, project, { ...log, ask: how === "done" ? log.ask : `${log.ask} (this turn was ${how === "stopped" ? "stopped by the user" : "interrupted"} partway)` }); } catch { /* notes are best effort */ }
    }
    if (log.files.size) {
      try {
        const appsMod = require("./apps.cjs");
        const norm = (p) => path.resolve(p).toLowerCase();
        for (const a of appsMod.list()) {
          const root = norm(a.path) + path.sep;
          const touched = [...log.files].filter((x) => norm(x).startsWith(root));
          if (!touched.length) continue;
          const what = touched.slice(0, 3).map((x) => path.basename(x)).join(", ") + (touched.length > 3 ? ` and ${touched.length - 3} more` : "");
          const msg = (log.ask.split("\n")[0].slice(0, 80) || "Agent edit") + ` (${what})`;
          appsMod.commit(a.id, msg).then(() => { if (win && !win.isDestroyed()) win.webContents.send("apps:changed", a.id); }).catch(() => {});
        }
      } catch { /* no apps */ }
    }
  };
  finals.set(runId, finish);
  const handle = agents.run({ ...opts, runId, mcp, env, extraMcp: cx.servers, addDirs: [...cx.dirs, ...skillDirs] }, (ev) => {
    send(ev);
    if (ev.type === "tool_result" && ev.ok === false) { try { require("./machine.cjs").observe("", ev.output, ev.ok); } catch { /* ignore */ } }
    // Remember what this run did, for the project notes.
    if (ev.type === "text") log.reply += ev.delta || "";
    if (ev.type === "tool" && /^(Edit|Write|MultiEdit|NotebookEdit)$/.test(String(ev.name)) && ev.input?.file_path) log.files.add(path.resolve(opts.cwd || ".", String(ev.input.file_path)));
    if (ev.type === "tool" && /file_ops$/.test(String(ev.name)) && Array.isArray(ev.input?.ops)) for (const o of ev.input.ops) { if (o.path) log.files.add(path.resolve(opts.cwd || ".", String(o.path))); if (o.to) log.files.add(path.resolve(opts.cwd || ".", String(o.to))); }
    if (ev.type === "tool" && ev.name && !log.ids.has(ev.id)) { log.ids.add(ev.id); const i = ev.input || {}; log.actions.push(`${String(ev.name).replace(/^mcp__zero__/, "")} ${String(i.command ?? i.file_path ?? i.path ?? i.url ?? i.title ?? i.name ?? "").slice(0, 140)}`); }
    if (ev.type === "done") finish("done");
    if (ev.type === "error") finish(ev.message === "Stopped" ? "stopped" : "failed");
    if (ev.type === "done" || ev.type === "error") {
      runs.delete(runId); finals.delete(runId);
      hub.unregister(runId);
      if (ev.type === "done") notify("Agent finished", opts.title || "Task complete");
      else if (ev.message !== "Stopped") notify("Agent needs you", ev.message.slice(0, 120));
    }
  });
  runs.set(runId, handle);
  return runId;
});
ipcMain.handle("agents:stop", (_e, runId) => { runs.get(runId)?.stop(); runs.delete(runId); hub.unregister(runId); finals.get(runId)?.("stopped"); finals.delete(runId); });
ipcMain.handle("agents:answer", (_e, id, text) => hub.answer(id, text));
ipcMain.handle("agents:sessions", () => hub.sessions());

const accounts = require("./agents/accounts.cjs");
const connectors = require("./connectors.cjs");
ipcMain.handle("connectors:list", () => connectors.list());
ipcMain.handle("connectors:connect", (e, id) => connectors.connect(id, (ev) => { if (!e.sender.isDestroyed()) e.sender.send("connectors:event", ev); }).catch((err) => { if (!e.sender.isDestroyed()) e.sender.send("connectors:event", { id, type: "error", message: err.message }); return false; }));
ipcMain.handle("connectors:cancel", (_e, id) => connectors.cancel(id));
ipcMain.handle("connectors:disconnect", (_e, id) => connectors.disconnect(id));
ipcMain.handle("connectors:setOn", (_e, id, on) => connectors.setOn(id, on));
ipcMain.handle("connectors:addCustom", (_e, c) => connectors.addCustom(c));
ipcMain.handle("connectors:removeCustom", (_e, id) => connectors.removeCustom(id));
ipcMain.handle("connectors:test", (_e, id) => connectors.test(id));
// Chat mode: each chat works in its own folder under Documents\Zero (or the user's choice).
// Each bot's own computer space: a folder for its files and work, kept between runs.
ipcMain.handle("bots:folder", async (_e, name) => {
  const slug = String(name || "Bot").replace(/[<>:"/\\|?*\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 40) || "Bot";
  const dir = path.join(app.getPath("documents"), "Zero Bots", slug);
  await fs.mkdir(dir, { recursive: true });
  roots.add(dir);
  return dir;
});
ipcMain.handle("bots:allow", (_e, dir) => { if (existsSync(dir)) roots.add(path.resolve(dir)); return existsSync(dir); });
// Bots' own computers (WSL). Setup streams progress lines to the window that asked.
const sandbox = () => require("./computers.cjs");
// The E2B key lives with the other keys (encrypted with the OS keychain); E2B reads it from here.
const e2bReady = () => require("./e2b.cjs").configure({ getKey: () => keys?.get("e2b") });
ipcMain.handle("computer:use", (_e, p) => { sandbox().setProvider(p); return sandbox().status(); });
ipcMain.handle("computer:e2bKey", async (_e, k) => { e2bReady(); const v = String(k || "").trim(); if (!v) { keys.set("e2b", ""); return sandbox().status(); } const c = await require("./e2b.cjs").check(v); if (!c.ok) return { error: c.error }; keys.set("e2b", v); sandbox().setProvider("e2b"); return sandbox().status(); });
ipcMain.handle("sandbox:status", () => { e2bReady(); return sandbox().status(); });
ipcMain.handle("sandbox:setup", (e) => sandbox().setup((line) => { if (!e.sender.isDestroyed()) e.sender.send("sandbox:progress", line); }));
ipcMain.handle("sandbox:start", async (_e, id) => { e2bReady(); const r = await sandbox().start(id); const home = sandbox().homeOf(id); if (r.ok && home) roots.add(home); return { ...r, home: home ?? undefined, provider: sandbox().provider() }; });
ipcMain.handle("sandbox:stop", (_e, id) => sandbox().stop(id));
ipcMain.handle("sandbox:running", (_e, id) => sandbox().running(id));
ipcMain.handle("sandbox:shot", (_e, id, w) => sandbox().shot(id, w));
ipcMain.handle("sandbox:act", (_e, id, a) => sandbox().act(id, a));
ipcMain.handle("sandbox:remove", (_e, id) => sandbox().remove(id));
// Pasted or dropped files without a path on disk are saved here, so agents can open them in any later turn.
const ATTACH = path.join(require("node:os").homedir(), ".zero", "attachments");
roots.add(ATTACH);
ipcMain.handle("fs:saveBlob", async (_e, name, b64) => {
  await fs.mkdir(ATTACH, { recursive: true });
  const safe = String(name || "file").replace(/[<>:"/\\|?*\x00-\x1f]+/g, "_").slice(-80) || "file";
  const file = path.join(ATTACH, `${Date.now().toString(36)}-${safe}`);
  await fs.writeFile(file, Buffer.from(String(b64), "base64"));
  return file;
});
// Onboarding: bring instructions, MCP servers and skills over from Claude Code, Codex and Cursor.
ipcMain.handle("setup:scan", () => require("./setup-import.cjs").scan());
ipcMain.handle("setup:apply", (_e, sel) => require("./setup-import.cjs").apply(sel || {}));
// Ratings on replies, and what Zero learned from them.
ipcMain.handle("feedback:add", (_e, f) => { const r = require("./feedback.cjs").add(f); if (prefs.learn !== false) require("./feedback.cjs").schedule(); return r; });
ipcMain.handle("feedback:stats", () => require("./feedback.cjs").stats());
ipcMain.handle("feedback:review", () => require("./feedback.cjs").review(true));
ipcMain.handle("feedback:clear", () => require("./feedback.cjs").clear());
// Telegram: reach your bots from your phone.
const tg = () => require("./telegram.cjs");
ipcMain.handle("telegram:status", () => tg().status());
ipcMain.handle("telegram:connect", (_e, token) => tg().connect(token));
ipcMain.handle("telegram:disconnect", () => tg().disconnect());
ipcMain.handle("telegram:send", (_e, text) => tg().send(text));
// A bot's workspace: its Linux home for WSL computers; for cloud computers a local folder (its notes and
// downloads it chooses to keep), since the cloud desktop's own disk isn't reachable from Windows.
ipcMain.handle("sandbox:home", (_e, id) => { let h = sandbox().homeOf(id); if (!h) { h = path.join(require("node:os").homedir(), ".zero", "bots", String(id).replace(/[^\w-]/g, "")); require("node:fs").mkdirSync(h, { recursive: true }); } roots.add(h); return h; });
ipcMain.handle("chat:workspace", async (_e, title, root) => {
  const base = root && existsSync(root) ? path.resolve(root) : path.join(app.getPath("documents"), "Zero");
  const day = new Date().toISOString().slice(0, 10);
  const slug = String(title || "Chat").replace(/[<>:"/\\|?*\x00-\x1f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 48) || "Chat";
  let dir = path.join(base, `${day} ${slug}`); let n = 2;
  while (existsSync(dir)) dir = path.join(base, `${day} ${slug} ${n++}`);
  await fs.mkdir(dir, { recursive: true });
  roots.add(dir);
  return dir;
});
ipcMain.handle("sessions:list", (_e, o) => require("./sessions.cjs").list(o || {}));
ipcMain.handle("chat:root", () => path.join(app.getPath("documents"), "Zero"));
ipcMain.handle("accounts:create", (_e, agent) => accounts.create(agent));
ipcMain.handle("accounts:remove", (_e, dir) => accounts.remove(dir));
ipcMain.handle("agents:auth", async (_e, id, accountDir) => {
  if (accountDir) return auth.status(id, accounts.envFor(id, accountDir));
  if (authMethods[id] === "apikey") { const k = keys?.status()[id]; return { signedIn: Boolean(k), method: k ? `API key ····${k.last4}` : "API key not set" }; }
  return auth.status(id);
});
// Install an agent CLI: only these exact commands, run in the user's home folder.
const INSTALL = {
  claude: process.platform === "win32" ? "irm https://claude.ai/install.ps1 | iex" : "curl -fsSL https://claude.ai/install.sh | bash",
  codex: "npm i -g @openai/codex",
  gemini: "npm i -g @google/gemini-cli",
  opencode: "npm i -g opencode-ai",
  ollama: process.platform === "win32" ? "winget install --id Ollama.Ollama -e --accept-source-agreements --accept-package-agreements" : "curl -fsSL https://ollama.com/install.sh | sh",
};
ipcMain.handle("agents:install", (e, id, runId) => {
  const cmd = INSTALL[id];
  if (!cmd) return false;
  term.runCommand(runId, require("node:os").homedir(), cmd, (ev) => { if (!e.sender.isDestroyed()) e.sender.send("term:event", ev); });
  return true;
});
ipcMain.handle("keys:set", (_e, id, key) => { keys.set(id, String(key || "").trim()); return keys.status(); });
ipcMain.handle("keys:status", () => keys.status());
ipcMain.handle("agents:method", (_e, id, method) => { authMethods[id] = method; return true; });
ipcMain.handle("gen:image", async (_e, prompt) => {
  const k = keys.get("openai") || keys.get("codex");
  if (!k) throw new Error("Add an OpenAI API key in Settings › Account to generate images.");
  return generateImage(k, prompt);
});
ipcMain.handle("agents:login", (_e, id) => auth.login(id));
ipcMain.handle("login:start", (e, id, accountDir) => login.start(id, (ev) => { if (!e.sender.isDestroyed()) e.sender.send("login:event", ev); }, accounts.envFor(id, accountDir)));
ipcMain.handle("login:code", (_e, id, code) => login.code(id, code));
ipcMain.handle("login:cancel", (_e, id) => login.stop(id));

// ---------- terminal ----------
ipcMain.handle("term:run", (e, id, cwd, command) => { term.runCommand(id, inRoot(cwd), command, (ev) => { if (!e.sender.isDestroyed()) e.sender.send("term:event", ev); }); return true; });
ipcMain.handle("term:kill", (_e, id) => term.kill(id));
// Real PTY sessions
const ptys = require("./pty.cjs");
ipcMain.handle("pty:create", (e, id, cwd, cols, rows) => ptys.create(id, cwd ? inRoot(cwd) : undefined, cols, rows, (ev) => { if (!e.sender.isDestroyed()) e.sender.send("pty:event", ev); }));
ipcMain.handle("pty:write", (_e, id, d) => ptys.write(id, d));
ipcMain.handle("pty:resize", (_e, id, c, r) => ptys.resize(id, c, r));
ipcMain.handle("pty:kill", (_e, id) => ptys.kill(id));
ipcMain.handle("pty:list", () => ptys.list());
ipcMain.handle("pty:available", () => ptys.available());
ipcMain.handle("usage:summary", (_e, days, accts) => require("./usage.cjs").summary(days || 30, accts || []));
// Cloud computers are paused before quitting, so they don't keep running (and billing) with nobody watching.
let pausedCloud = false;
app.on("before-quit", (e) => { if (pausedCloud || !require.cache[require.resolve("./e2b.cjs")]) return; e.preventDefault(); pausedCloud = true; Promise.race([require("./e2b.cjs").dispose(), new Promise((r) => setTimeout(r, 8000))]).finally(() => app.quit()); });
app.on("before-quit", () => { ptys.killAll(); try { require("./apps.cjs").stopAll(); require("./servers.cjs").stopAll(); require("./overlay.cjs").dispose(); require("./uia.cjs").dispose(); require("./sandbox.cjs").dispose(); require("./telegram.cjs").dispose(); require("./classifier.cjs").dispose(); } catch { /* none */ } });

// ---------- file search ----------
const SKIP = new Set(["node_modules", ".git", "dist", "build", ".next", ".turbo", ".cache", "out", "target", ".venv", "__pycache__"]);
ipcMain.handle("fs:search", async (_e, root, query, limit = 60) => {
  const base = inRoot(root);
  const q = String(query || "").toLowerCase();
  const found = [];
  const walk = async (dir, depth) => {
    if (found.length >= 4000 || depth > 12) return;
    let items = [];
    try { items = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const d of items) {
      if (SKIP.has(d.name) || d.name.startsWith(".git")) continue;
      const p = path.join(dir, d.name);
      if (d.isDirectory()) await walk(p, depth + 1);
      else found.push(p);
    }
  };
  await walk(base, 0);
  const score = (p) => { const rel = path.relative(base, p).toLowerCase(); const name = path.basename(rel); if (!q) return 1; if (name.startsWith(q)) return 3; if (name.includes(q)) return 2; return rel.includes(q) ? 1 : 0; };
  return found.map((p) => ({ path: p, rel: path.relative(base, p), s: score(p) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.rel.length - b.rel.length).slice(0, limit).map(({ path: p, rel }) => ({ path: p, rel, name: path.basename(p) }));
});

// ---------- web, memory ----------
ipcMain.handle("web:search", (_e, queries) => hub.webSearch(queries));
ipcMain.handle("memory:list", () => hub.memory.all());
ipcMain.handle("skills:list", () => require("./skills.cjs").list(prefs.skillsOff || []));
ipcMain.handle("skills:read", (_e, name) => require("./skills.cjs").read(name));
ipcMain.handle("skills:install", async (_e, a) => require("./skills.cjs").install(a));
ipcMain.handle("skills:enable", (_e, name, on) => require("./skills.cjs").setEnabled(name, on));
ipcMain.handle("skills:remove", (_e, name) => require("./skills.cjs").remove(name));
ipcMain.handle("skills:pick", async () => { const r = await dialog.showOpenDialog(win, { properties: ["openDirectory"], title: "Choose a skill folder (it contains SKILL.md)" }); return r.canceled ? null : r.filePaths[0]; });
ipcMain.handle("memory:add", (_e, m) => hub.memory.add(m));
ipcMain.handle("memory:remove", (_e, id) => hub.memory.remove(id));
ipcMain.handle("memory:update", (_e, id, text) => hub.memory.update(id, text));

// ---------- git ----------
const G = (fn) => async (_e, cwd, ...a) => fn(inRoot(cwd), ...a);
ipcMain.handle("git:status", G(git.status));
ipcMain.handle("git:remote", G(git.remote));
for (const k of ["graph", "worktrees", "compare", "merge", "deleteBranch", "removeWorktree", "fetch", "pull", "defaultBranch"]) ipcMain.handle("git:" + k, G(git[k]));
ipcMain.handle("git:identity", () => git.identity());
ipcMain.handle("git:setIdentity", (_e, n, em) => git.setIdentity(n, em));

// ---------- GitHub (gh CLI) ----------
ipcMain.handle("gh:status", () => github.status());
ipcMain.handle("gh:login", (e) => github.login((ev) => { if (!e.sender.isDestroyed()) e.sender.send("gh:event", ev); }));
ipcMain.handle("gh:cancel", () => github.cancelLogin());
ipcMain.handle("gh:logout", () => github.logout());
ipcMain.handle("gh:setupGit", () => github.setupGit());
ipcMain.handle("gh:repos", () => github.repos());
ipcMain.handle("gh:clone", async (_e, repo) => {
  const r = await dialog.showOpenDialog(win, { properties: ["openDirectory", "createDirectory"], title: "Clone into which folder?" });
  if (r.canceled || !r.filePaths[0]) return null;
  const dir = path.join(r.filePaths[0], repo.split("/").pop());
  await github.clone(repo, dir);
  roots.add(path.resolve(dir));
  return { path: dir, name: path.basename(dir) };
});
const GH = (fn) => async (_e, cwd, ...a) => fn(inRoot(cwd), ...a);
ipcMain.handle("gh:repoView", GH(github.repoView));
ipcMain.handle("gh:prs", GH(github.prs));
ipcMain.handle("gh:prView", GH(github.prView));
ipcMain.handle("gh:issues", GH(github.issues));
ipcMain.handle("gh:runs", GH(github.runs));
ipcMain.handle("gh:prCreate", GH(github.prCreate));
ipcMain.handle("gh:prMerge", GH(github.prMerge));
ipcMain.handle("gh:prCheckout", GH(github.prCheckout));
ipcMain.handle("gh:createRepo", GH(github.createRepo));

// ---------- SSH and deploy integrations ----------
ipcMain.handle("ssh:hosts", () => integ.sshHosts());
ipcMain.handle("ssh:test", (_e, host) => integ.sshTest(host));
ipcMain.handle("deploy:status", () => integ.deployStatus());
ipcMain.handle("deploy:login", (e, id) => integ.deployLogin(id, (ev) => { if (!e.sender.isDestroyed()) e.sender.send("deploy:event", ev); }));
ipcMain.handle("git:branches", G(git.branches));
ipcMain.handle("git:diff", G(git.diff));
ipcMain.handle("git:log", G(git.log));
ipcMain.handle("git:commit", G(git.commit));
ipcMain.handle("git:checkout", G(git.checkout));
ipcMain.handle("git:push", G(git.push));
ipcMain.handle("git:init", G(git.init));
ipcMain.handle("git:worktree", G(async (cwd, branch) => { const dir = await git.worktree(cwd, branch); roots.add(path.resolve(dir)); return dir; }));

// ---------- window ----------
ipcMain.on("zero:prefs", (_e, p) => { prefs = { ...prefs, ...p }; });
ipcMain.on("zero:notify", (_e, title, body) => notify(title, body));
ipcMain.on("zero:theme", (_e, theme, color) => {
  if (!win) return;
  // A mod can pass its own sidebar colour so the window buttons blend in with it.
  const t = typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) ? { color, symbolColor: DARK.has(theme) ? "#a1a1a8" : "#55555c" } : THEMES[theme] || THEMES.dark;
  nativeTheme.themeSource = DARK.has(theme) ? "dark" : "light";
  win.setBackgroundColor(t.color);
  if (process.platform !== "darwin") win.setTitleBarOverlay({ ...t, height: 40 });
});
ipcMain.on("zero:open", (_e, url) => { if (/^https?:/.test(url)) shell.openExternal(url); });

// Zero's logo everywhere Windows shows the app (window, taskbar, Alt+Tab), not Electron's.
const system = require("./system.cjs");
const updater = require("./updater.cjs");
const uninstall = require("./uninstall.cjs");
ipcMain.handle("uninstall:plan", () => uninstall.plan());
ipcMain.handle("uninstall:run", (_e, o) => uninstall.run(o));
const APP_ID = system.APP_ID; // installed and dev runs use different ids, so their shortcuts never compete for the taskbar icon
const APP_ICON = path.join(__dirname, process.platform === "win32" ? "icon.ico" : "icon.png");
function createWindow() {
  const icon = APP_ICON;
  win = new BrowserWindow({
    width: 1480, height: 940, minWidth: 900, minHeight: 600, show: false,
    backgroundColor: THEMES.dark.color, title: "Zero Code",
    ...(existsSync(icon) ? { icon } : {}),
    titleBarStyle: "hidden",
    ...(process.platform === "darwin" ? { trafficLightPosition: { x: 14, y: 13 } } : { titleBarOverlay: { ...THEMES.dark, height: 40 } }),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: !DEV_URL, webviewTag: true },
  });
  // With our own app id, Windows takes the taskbar icon from the app's details, falling back to electron.exe's.
  if (process.platform === "win32" && existsSync(icon)) { try { win.setAppDetails({ appId: APP_ID, appIconPath: app.isPackaged ? process.execPath : icon, appIconIndex: 0, relaunchCommand: app.isPackaged ? `"${process.execPath}"` : `"${process.execPath}" "${app.getAppPath()}"`, relaunchDisplayName: "Zero Code" }); } catch { /* older Windows */ } }
  // Started at sign-in with "open minimised": sit in the taskbar instead of popping up.
  win.once("ready-to-show", () => { if (system.startedMinimized(process.argv)) win.minimize(); else win.show(); });
  // A folder passed on the command line ("Open with Zero Code" in Explorer) opens as a project once the page is up.
  const folder = system.folderArg(process.argv);
  if (folder) win.webContents.once("did-finish-load", () => setTimeout(() => win.webContents.send("system:open-folder", folder), 1200));
  // Safeguard: if the page ever loads without the preload bridge (seen on some cold starts in dev),
  // reload once so the app never runs disconnected in demo mode.
  let bridgeRetries = 0;
  win.webContents.on("did-finish-load", async () => {
    try {
      const ok = await win.webContents.executeJavaScript("typeof window.zero === \"object\" && Object.keys(window.zero).length > 0");
      if (!ok && bridgeRetries++ < 2) { log("bridge missing after load; reloading"); win.webContents.reloadIgnoringCache(); }
      else if (ok) bridgeRetries = 0;
    } catch { /* page navigating */ }
  });
  // Keep a trace of renderer errors so a blank window can be diagnosed later.
  const logFile = path.join(app.getPath("userData"), "zero.log");
  const log = (line) => require("node:fs").appendFile(logFile, `[${new Date().toISOString()}] ${line}
`, () => {});
  win.webContents.on("console-message", (e) => { const lvl = e.level ?? e; if (lvl === "error" || lvl === 3) log(`renderer: ${e.message}`); });
  win.webContents.on("render-process-gone", (_e, d) => { log(`render process gone: ${d.reason}`); if (d.reason !== "clean-exit") win.reload(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  if (DEV_URL) win.loadURL(DEV_URL);
  else win.loadFile(existsSync(path.join(__dirname, "web", "index.html")) ? path.join(__dirname, "web", "index.html") /* installed build */ : path.join(__dirname, "..", "web", "dist", "index.html"));
}

app.setAppUserModelId(APP_ID);
ipcMain.handle("system:state", () => system.state());
ipcMain.handle("system:set", (_e, key, on) => system.set(String(key), Boolean(on)));
// One Zero at a time: opening it again (shortcut, "Open with Zero Code") focuses the running window.
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", (_e, argv) => {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
  const folder = system.folderArg(argv);
  if (folder) win.webContents.send("system:open-folder", folder);
});
app.whenReady().then(async () => {
  system.ensureShortcut();
  require("./telegram.cjs").init({ onMessage: (m) => { if (win && !win.isDestroyed()) win.webContents.send("telegram:message", m); }, onStatus: (st) => { if (win && !win.isDestroyed()) win.webContents.send("telegram:status", st); } });
  // Streams files with proper Range support (206), so video and audio can seek.
  const MIME = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", mkv: "video/x-matroska", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", ogg: "audio/ogg", flac: "audio/flac", pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif", svg: "image/svg+xml", bmp: "image/bmp", ico: "image/x-icon", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
  // Agent UI's foundation, icons and components, readable by artifacts (zero-ui://foundation/core.css).
  protocol.handle("zero-ui", async (req) => {
    const root = path.join(__dirname, "skills-builtin", "agent-ui");
    const u = new URL(req.url);
    const file = path.normalize(path.join(root, decodeURIComponent(u.hostname + u.pathname)));
    if (!file.startsWith(root + path.sep)) return new Response("Not found", { status: 404 });
    const body = await fs.readFile(file).catch(() => null);
    if (!body) return new Response("Not found", { status: 404 });
    const type = { ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".html": "text/html", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" }[path.extname(file).toLowerCase()] || "application/octet-stream";
    return new Response(body, { headers: { "Content-Type": type, "Access-Control-Allow-Origin": "*", "Cache-Control": "max-age=3600" } });
  });
  protocol.handle("zero-file", async (req) => {
    let file;
    try { file = inRoot(decodeURIComponent(new URL(req.url).pathname.slice(1))); } catch (e) { return new Response(String(e.message || e), { status: 403 }); }
    const st = await fs.stat(file).catch(() => null);
    if (!st || !st.isFile()) return new Response("Not found", { status: 404 });
    const type = MIME[path.extname(file).slice(1).toLowerCase()] || "application/octet-stream";
    const stream = (o) => require("node:stream").Readable.toWeb(require("node:fs").createReadStream(file, o));
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
    if (m) {
      let start = m[1] ? Number(m[1]) : Math.max(0, st.size - Number(m[2]));
      let end = m[1] && m[2] ? Number(m[2]) : st.size - 1;
      end = Math.min(end, st.size - 1);
      if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${st.size}` } });
      return new Response(stream({ start, end }), { status: 206, headers: { "Content-Type": type, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${st.size}`, "Accept-Ranges": "bytes", "Cache-Control": "no-cache" } });
    }
    return new Response(stream(), { status: 200, headers: { "Content-Type": type, "Content-Length": String(st.size), "Accept-Ranges": "bytes", "Cache-Control": "no-cache" } });
  });
  keys = createKeys(app.getPath("userData"));
  e2bReady();
  sorterReady();
  setTimeout(() => void sorter().warm().catch(() => {}), 3000); // the first message sorts in ~2s, not a cold start
  accounts.init(app.getPath("userData"));
  connectors.init(app.getPath("userData"));
  hubUrl = await hub.start();
  createWindow();
  updater.init(win);
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) { createWindow(); updater.attach(win); } });
});
app.on("window-all-closed", () => {
  for (const r of runs.values()) r.stop();
  if (process.platform !== "darwin") app.quit();
});
