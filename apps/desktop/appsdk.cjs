// The Zero SDK for apps: notifications, saved key-value data and AI on the user's subscription.
// A small local server the app's frontend reaches through its Vite proxy (/zero/*) and its API through
// ZERO_APP_URL. Each app has its own token; each ability must be in the app's zero.json and approved by
// the user once (Allow / Deny, remembered per app).
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");

const DIR = path.join(os.homedir(), ".zero", "app-data");
let server = null, port = 0;
const tokens = new Map(); // token -> app id

function grantsFile() { return path.join(DIR, "grants.json"); }
const loadGrants = () => { try { return JSON.parse(fs.readFileSync(grantsFile(), "utf8")); } catch { return {}; } };
const saveGrants = (g) => { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(grantsFile(), JSON.stringify(g, null, 2)); };

const LABEL = { notifications: "show desktop notifications", storage: "save data on this computer", ai: "use AI on your subscription" };

async function allowed(app, cap) {
  const { dialog, BrowserWindow } = require("electron");
  let manifest = {};
  try { manifest = JSON.parse(fs.readFileSync(path.join(app.path, "zero.json"), "utf8")); } catch { /* none */ }
  if (!(manifest.capabilities || []).includes(cap)) return { ok: false, why: `Add "${cap}" to capabilities in zero.json first.` };
  const g = loadGrants();
  if (g[app.id]?.[cap] === true) return { ok: true };
  if (g[app.id]?.[cap] === false) return { ok: false, why: "The user denied this." };
  const win = BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.isVisible());
  const r = await dialog.showMessageBox(win, { type: "question", buttons: ["Allow", "Don't allow"], defaultId: 0, cancelId: 1, title: app.name, message: `${app.name} wants to ${LABEL[cap] ?? cap}.`, detail: "You can change this later in the app's settings.", noLink: true });
  const ok = r.response === 0;
  g[app.id] = { ...(g[app.id] || {}), [cap]: ok }; saveGrants(g);
  return ok ? { ok: true } : { ok: false, why: "The user denied this." };
}

function kvFile(id) { return path.join(DIR, id, "kv.json"); }
const kvLoad = (id) => { try { return JSON.parse(fs.readFileSync(kvFile(id), "utf8")); } catch { return {}; } };
const kvSave = (id, d) => { fs.mkdirSync(path.dirname(kvFile(id)), { recursive: true }); fs.writeFileSync(kvFile(id), JSON.stringify(d)); };

function start() {
  if (server) return Promise.resolve(port);
  return new Promise((resolve) => {
    server = http.createServer(async (req, res) => {
      const send = (code, body) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
      const id = tokens.get(String(req.headers["x-zero-token"] || ""));
      const app = id && require("./apps.cjs").list().find((a) => a.id === id);
      if (!app) return send(401, { error: "Unknown app token." });
      let body = {};
      try { const chunks = []; for await (const c of req) chunks.push(c); body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}; } catch { return send(400, { error: "Bad JSON." }); }
      const route = String(req.url || "").replace(/^\/zero/, "").split("?")[0];
      try {
        if (route === "/notify") {
          const p = await allowed(app, "notifications"); if (!p.ok) return send(403, { error: p.why });
          const { Notification } = require("electron");
          new Notification({ title: String(body.title || app.name).slice(0, 80), body: String(body.body || "").slice(0, 240), silent: Boolean(body.silent) }).show();
          return send(200, { ok: true });
        }
        if (route === "/kv/get" || route === "/kv/set" || route === "/kv/list") {
          const p = await allowed(app, "storage"); if (!p.ok) return send(403, { error: p.why });
          const d = kvLoad(app.id);
          if (route === "/kv/get") return send(200, { value: d[String(body.key)] ?? null });
          if (route === "/kv/list") return send(200, { keys: Object.keys(d) });
          if (body.value === null || body.value === undefined) delete d[String(body.key)]; else d[String(body.key)] = body.value;
          if (JSON.stringify(d).length > 5e6) return send(413, { error: "Storage is limited to 5 MB per app; use the database for more." });
          kvSave(app.id, d); return send(200, { ok: true });
        }
        if (route === "/ai") {
          const p = await allowed(app, "ai"); if (!p.ok) return send(403, { error: p.why });
          const text = await require("./agents/adapters.cjs").quickText(String(body.prompt || "").slice(0, 20000), {}, 90000);
          return send(200, { text });
        }
        return send(404, { error: "Unknown route. Use /zero/notify, /zero/kv/get, /zero/kv/set, /zero/kv/list or /zero/ai." });
      } catch (e) { return send(500, { error: String(e.message || e) }); }
    });
    server.listen(0, "127.0.0.1", () => { port = server.address().port; resolve(port); });
  });
}

/** Env vars for an app's processes: where the SDK is and the app's own token. */
async function envFor(id) {
  const p = await start();
  let tok = [...tokens.entries()].find(([, v]) => v === id)?.[0];
  if (!tok) { tok = crypto.randomBytes(18).toString("hex"); tokens.set(tok, id); }
  return { ZERO_APP_URL: `http://127.0.0.1:${p}`, ZERO_APP_TOKEN: tok };
}
const grantsFor = (id) => loadGrants()[id] || {};
function setGrant(id, cap, value) { const g = loadGrants(); g[id] = { ...(g[id] || {}), [cap]: value }; if (value === null) delete g[id][cap]; saveGrants(g); return g[id]; }

module.exports = { envFor, grantsFor, setGrant };
