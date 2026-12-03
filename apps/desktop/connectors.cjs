// Connectors: official remote MCP servers (Notion, Linear, Figma, Stripe, …) and synced cloud
// folders (Google Drive, OneDrive, Dropbox, iCloud), made available to every agent.
//
// Sign-in follows the MCP authorization spec: discover the authorization server from the
// server's protected-resource metadata, register Zero as a client (dynamic registration),
// then OAuth 2.1 with PKCE through a one-shot loopback redirect. Tokens are encrypted with the
// OS keychain (safeStorage) and refreshed before they expire.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const crypto = require("node:crypto");
const { safeStorage, shell } = require("electron");

/** id, name, url, category, auth ("oauth" | "none"), site (for the logo), what it gives agents. */
const CATALOG = [
  // Work and docs
  { id: "notion", name: "Notion", url: "https://mcp.notion.com/mcp", cat: "Docs & projects", site: "notion.so", d: "Search, read and write pages and databases." },
  { id: "linear", name: "Linear", url: "https://mcp.linear.app/mcp", cat: "Docs & projects", site: "linear.app", d: "Issues, projects and cycles." },
  { id: "atlassian", name: "Jira & Confluence", url: "https://mcp.atlassian.com/v1/mcp", cat: "Docs & projects", site: "atlassian.com", d: "Jira issues and Confluence pages." },
  { id: "monday", name: "monday.com", url: "https://mcp.monday.com/mcp", cat: "Docs & projects", site: "monday.com", d: "Boards, items and updates." },
  { id: "clickup", name: "ClickUp", url: "https://mcp.clickup.com/mcp", cat: "Docs & projects", site: "clickup.com", d: "Tasks, docs and spaces." },
  { id: "airtable", name: "Airtable", url: "https://mcp.airtable.com/mcp", cat: "Docs & projects", site: "airtable.com", d: "Bases, tables and records." },
  { id: "granola", name: "Granola", url: "https://mcp.granola.ai/mcp", cat: "Docs & projects", site: "granola.ai", d: "Meeting notes and transcripts." },
  { id: "zapier", name: "Zapier", url: "https://mcp.zapier.com/api/mcp/mcp", cat: "Files", site: "zapier.com", d: "Gmail, Google Calendar, Sheets, Slack and 8,000 more apps through your Zapier actions." },
  // Design
  { id: "figma", name: "Figma", url: "https://mcp.figma.com/mcp", cat: "Design", site: "figma.com", d: "Read designs, components and variables to build from." },
  { id: "canva", name: "Canva", url: "https://mcp.canva.com/mcp", cat: "Design", site: "canva.com", d: "Find, create and export designs." },
  { id: "webflow", name: "Webflow", url: "https://mcp.webflow.com/mcp", cat: "Design", site: "webflow.com", d: "Sites, CMS collections and pages." },
  { id: "wix", name: "Wix", url: "https://mcp.wix.com/mcp", cat: "Design", site: "wix.com", d: "Sites, stores and bookings." },
  // Engineering
  { id: "sentry", name: "Sentry", url: "https://mcp.sentry.dev/mcp", cat: "Engineering", site: "sentry.io", d: "Errors, traces and releases." },
  { id: "supabase", name: "Supabase", url: "https://mcp.supabase.com/mcp", cat: "Engineering", site: "supabase.com", d: "Databases, SQL, auth and storage." },
  { id: "neon", name: "Neon", url: "https://mcp.neon.tech/mcp", cat: "Engineering", site: "neon.tech", d: "Serverless Postgres branches and queries." },
  { id: "vercel", name: "Vercel", url: "https://mcp.vercel.com", cat: "Engineering", site: "vercel.com", d: "Projects, deployments and logs." },
  { id: "posthog", name: "PostHog", url: "https://mcp.posthog.com/mcp", cat: "Engineering", site: "posthog.com", d: "Product analytics, flags and experiments." },
  { id: "huggingface", name: "Hugging Face", url: "https://huggingface.co/mcp", cat: "Engineering", site: "huggingface.co", d: "Models, datasets and Spaces.", auth: "optional" },
  { id: "context7", name: "Context7", url: "https://mcp.context7.com/mcp", cat: "Engineering", site: "context7.com", d: "Up-to-date library docs for agents.", auth: "none" },
  { id: "cloudflare-docs", name: "Cloudflare Docs", url: "https://docs.mcp.cloudflare.com/mcp", cat: "Engineering", site: "cloudflare.com", d: "Search Cloudflare's developer docs.", auth: "none" },
  { id: "exa", name: "Exa Search", url: "https://mcp.exa.ai/mcp", cat: "Engineering", site: "exa.ai", d: "Neural web search and page contents.", auth: "none" },
  // Business
  { id: "stripe", name: "Stripe", url: "https://mcp.stripe.com", cat: "Business", site: "stripe.com", d: "Customers, payments, products and docs." },
  { id: "paypal", name: "PayPal", url: "https://mcp.paypal.com/mcp", cat: "Business", site: "paypal.com", d: "Invoices, orders and disputes." },
  { id: "square", name: "Square", url: "https://mcp.squareup.com/sse", cat: "Business", site: "squareup.com", d: "Orders, catalog and customers.", transport: "sse" },
  { id: "intercom", name: "Intercom", url: "https://mcp.intercom.com/mcp", cat: "Business", site: "intercom.com", d: "Conversations and contacts." },
];

// Cloud drives synced to this PC: agents read and write them like any folder.
function drives() {
  const home = os.homedir();
  const c = [];
  const add = (id, name, site, dirs) => { const hit = dirs.find((d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } }); c.push({ id, name, site, path: hit || null }); };
  const letters = process.platform === "win32" ? "DEFGHIJKLMNOPQRSTUVWXYZ".split("").map((l) => `${l}:\\`) : [];
  const gd = [...letters.map((l) => path.join(l, "My Drive")), path.join(home, "Google Drive"), path.join(home, "My Drive"), ...(process.platform === "darwin" ? fs.existsSync(path.join(home, "Library", "CloudStorage")) ? fs.readdirSync(path.join(home, "Library", "CloudStorage")).filter((n) => n.startsWith("GoogleDrive")).map((n) => path.join(home, "Library", "CloudStorage", n, "My Drive")) : [] : [])];
  add("gdrive", "Google Drive", "drive.google.com", gd);
  add("onedrive", "OneDrive", "onedrive.live.com", [process.env.OneDrive, process.env.OneDriveConsumer, path.join(home, "OneDrive")].filter(Boolean));
  add("dropbox", "Dropbox", "dropbox.com", [path.join(home, "Dropbox"), ...(process.platform === "darwin" ? [path.join(home, "Library", "CloudStorage", "Dropbox")] : [])]);
  add("icloud", "iCloud Drive", "icloud.com", [path.join(home, "iCloudDrive"), path.join(home, "Library", "Mobile Documents", "com~apple~CloudDocs")]);
  return c;
}

let FILE = null; let store = { servers: {}, custom: [], drives: {} };
const enc = (o) => (safeStorage.isEncryptionAvailable() ? { e: safeStorage.encryptString(JSON.stringify(o)).toString("base64") } : { p: o });
const dec = (v) => (v?.e ? JSON.parse(safeStorage.decryptString(Buffer.from(v.e, "base64"))) : v?.p);
function init(userData) {
  FILE = path.join(userData, "zero-connectors.json");
  try { store = { servers: {}, custom: [], drives: {}, ...JSON.parse(fs.readFileSync(FILE, "utf8")) }; } catch { /* first run */ }
}
const save = () => fs.writeFileSync(FILE, JSON.stringify(store, null, 2));
const all = () => [...CATALOG, ...store.custom.map((c) => ({ ...c, cat: "Custom", custom: true }))];
const byId = (id) => all().find((c) => c.id === id);

// ---------- OAuth for MCP ----------
async function getJson(url, init) { const r = await fetch(url, { ...init, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(`${new URL(url).host} said ${r.status}`); return r.json(); }
async function discover(serverUrl) {
  const u = new URL(serverUrl);
  let rm = null;
  // 1) WWW-Authenticate on a 401 may point at the resource metadata.
  try {
    const r = await fetch(serverUrl, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "Zero Code", version: "0.1" } } }), signal: AbortSignal.timeout(12000) });
    const m = /resource_metadata="([^"]+)"/.exec(r.headers.get("www-authenticate") || "");
    if (m) rm = await getJson(m[1]).catch(() => null);
  } catch { /* fall through */ }
  // 2) Well-known locations, path-specific first.
  for (const p of [`/.well-known/oauth-protected-resource${u.pathname.replace(/\/$/, "")}`, "/.well-known/oauth-protected-resource"]) { if (rm) break; rm = await getJson(u.origin + p).catch(() => null); }
  const issuer = rm?.authorization_servers?.[0] || u.origin;
  const iu = new URL(issuer);
  let as = null;
  for (const p of [`/.well-known/oauth-authorization-server${iu.pathname.replace(/\/$/, "")}`, "/.well-known/oauth-authorization-server", `/.well-known/openid-configuration${iu.pathname.replace(/\/$/, "")}`, "/.well-known/openid-configuration"]) { as = await getJson(iu.origin + p).catch(() => null); if (as) break; }
  if (!as?.authorization_endpoint || !as?.token_endpoint) throw new Error("This server doesn't publish OAuth sign-in details.");
  return { resource: rm?.resource || serverUrl, scopes: rm?.scopes_supported, as };
}

const b64url = (b) => b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const pending = new Map(); // id -> { server, cancel }

async function connect(id, emit) {
  const c = byId(id);
  if (!c) throw new Error("Unknown connector");
  if (c.auth === "none") { store.servers[id] = { on: true, at: Date.now() }; save(); emit({ id, type: "done" }); return true; }
  cancel(id);
  const meta = await discover(c.url);
  // Loopback redirect on a random free port, single use.
  const srv = http.createServer();
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const redirect = `http://127.0.0.1:${srv.address().port}/callback`;
  let client = { client_id: c.clientId };
  if (!client.client_id) {
    if (!meta.as.registration_endpoint) { srv.close(); throw new Error(`${c.name} needs an app registered by hand; it doesn't allow automatic sign-in yet.`); }
    client = await getJson(meta.as.registration_endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ client_name: "Zero Code", redirect_uris: [redirect], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none", application_type: "native" }) });
  }
  const verifier = b64url(crypto.randomBytes(32));
  const state = b64url(crypto.randomBytes(16));
  const auth = new URL(meta.as.authorization_endpoint);
  const q = { response_type: "code", client_id: client.client_id, redirect_uri: redirect, code_challenge: b64url(crypto.createHash("sha256").update(verifier).digest()), code_challenge_method: "S256", state, resource: meta.resource };
  if (meta.scopes?.length) q.scope = meta.scopes.join(" ");
  Object.entries(q).forEach(([k, v]) => auth.searchParams.set(k, v));

  const done = new Promise((resolve, reject) => {
    const t = setTimeout(() => { srv.close(); reject(new Error("Sign-in timed out")); }, 10 * 60 * 1000);
    pending.set(id, { cancel: () => { clearTimeout(t); srv.close(); reject(new Error("Cancelled")); } });
    srv.on("request", async (req, res) => {
      const u = new URL(req.url, redirect);
      if (u.pathname !== "/callback") { res.writeHead(404).end(); return; }
      const page = (msg) => `<!doctype html><meta charset="utf-8"><title>Zero</title><body style="font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0;background:#fafafa;color:#111"><div style="text-align:center"><div style="font-size:40px">${msg.icon}</div><h2 style="margin:12px 0 4px">${msg.title}</h2><p style="color:#777">${msg.body}</p></div>`;
      try {
        if (u.searchParams.get("state") !== state) throw new Error("State mismatch");
        if (u.searchParams.get("error")) throw new Error(u.searchParams.get("error_description") || u.searchParams.get("error"));
        const body = new URLSearchParams({ grant_type: "authorization_code", code: u.searchParams.get("code"), redirect_uri: redirect, client_id: client.client_id, code_verifier: verifier, resource: meta.resource });
        if (client.client_secret) body.set("client_secret", client.client_secret);
        const tok = await getJson(meta.as.token_endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body });
        store.servers[id] = { on: true, at: Date.now(), client: enc({ client_id: client.client_id, client_secret: client.client_secret }), token: enc({ ...tok, expires_at: tok.expires_in ? Date.now() + tok.expires_in * 1000 : null }), as: { token_endpoint: meta.as.token_endpoint }, resource: meta.resource };
        save();
        res.writeHead(200, { "Content-Type": "text/html" }).end(page({ icon: "✓", title: `${c.name} is connected`, body: "You can close this tab and go back to Zero." }));
        clearTimeout(t); srv.close(); resolve(true);
      } catch (e) {
        res.writeHead(400, { "Content-Type": "text/html" }).end(page({ icon: "×", title: "Sign-in didn't finish", body: String(e.message).replace(/</g, "&lt;") }));
        clearTimeout(t); srv.close(); reject(e);
      }
    });
  });
  emit({ id, type: "browser", url: auth.toString() });
  shell.openExternal(auth.toString());
  try { await done; emit({ id, type: "done" }); return true; }
  catch (e) { emit({ id, type: "error", message: e.message }); return false; }
  finally { pending.delete(id); }
}
function cancel(id) { pending.get(id)?.cancel(); pending.delete(id); }

async function token(id) {
  const s = store.servers[id];
  if (!s?.token) return null;
  let t = dec(s.token);
  if (t.expires_at && t.expires_at - Date.now() < 120_000 && t.refresh_token) {
    const client = dec(s.client);
    const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: client.client_id, resource: s.resource });
    if (client.client_secret) body.set("client_secret", client.client_secret);
    try {
      const n = await getJson(s.as.token_endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body });
      t = { ...t, ...n, refresh_token: n.refresh_token || t.refresh_token, expires_at: n.expires_in ? Date.now() + n.expires_in * 1000 : null };
      s.token = enc(t); save();
    } catch { return null; }
  }
  return t.access_token;
}

function disconnect(id) { delete store.servers[id]; save(); return true; }
function setOn(id, on) {
  if (store.servers[id]) store.servers[id].on = on;
  else if (drives().some((d) => d.id === id)) store.drives[id] = on;
  save();
  return true;
}
function addCustom(c) {
  const id = "custom-" + crypto.randomBytes(3).toString("hex");
  if (c.command) {
    // A local server started as a process (stdio), e.g. "npx -y @modelcontextprotocol/server-postgres postgres://…".
    const parts = String(c.command).match(/"[^"]*"|\S+/g)?.map((p) => p.replace(/^"|"$/g, "")) || [];
    if (!parts.length) throw new Error("Enter the command that starts the server.");
    store.custom.push({ id, name: String(c.name || parts[0]), command: parts[0], args: parts.slice(1), site: "", d: "Local MCP server · " + String(c.command).slice(0, 80), auth: "none", local: true });
    store.servers[id] = { on: true, at: Date.now() };
    save();
    return id;
  }
  const url = new URL(String(c.url)).toString();
  store.custom.push({ id, name: String(c.name || new URL(url).host), url, site: new URL(url).host, d: "Custom MCP server", auth: c.auth === "none" ? "none" : undefined, transport: c.transport === "sse" ? "sse" : undefined });
  save();
  return id;
}
function removeCustom(id) { store.custom = store.custom.filter((c) => c.id !== id); delete store.servers[id]; save(); return true; }

/** A live check: initialize the server and list its tools with the stored token. */
async function test(id) {
  const c = byId(id);
  if (!c) throw new Error("Unknown connector");
  if (c.transport === "sse" || c.local) return { ok: Boolean(store.servers[id]), tools: [], note: c.local ? "Local servers start with each agent run." : undefined };
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };
  const tk = await token(id);
  if (tk) headers.Authorization = `Bearer ${tk}`;
  const rpc = async (body, extra = {}) => {
    const r = await fetch(c.url, { method: "POST", headers: { ...headers, ...extra }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    if (r.status === 401) throw new Error("Not signed in, or the sign-in expired.");
    if (!r.ok && r.status !== 202) throw new Error(`${c.name} answered ${r.status}`);
    const sid = r.headers.get("mcp-session-id");
    const text = await r.text();
    const json = text.trim().startsWith("{") ? JSON.parse(text) : JSON.parse((text.split("\n").filter((l) => l.startsWith("data:")).pop() || "data: {}").slice(5));
    return { json, sid };
  };
  const init = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "Zero Code", version: "0.1" } } });
  const s = init.sid ? { "mcp-session-id": init.sid } : {};
  await rpc({ jsonrpc: "2.0", method: "notifications/initialized" }, s).catch(() => {});
  const list = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" }, s);
  return { ok: true, server: init.json?.result?.serverInfo?.name, tools: (list.json?.result?.tools || []).map((t) => t.name) };
}

function list() {
  const d = drives();
  return {
    servers: all().map((c) => ({ ...c, connected: Boolean(store.servers[c.id]), on: store.servers[c.id]?.on !== false && Boolean(store.servers[c.id]), at: store.servers[c.id]?.at ?? null })),
    drives: d.map((x) => ({ ...x, on: Boolean(x.path) && store.drives[x.id] === true })),
  };
}

/** What each agent run gets: MCP servers with fresh tokens, and synced folders it may use. */
async function forAgents() {
  const servers = {};
  for (const c of all()) {
    const s = store.servers[c.id];
    if (!s || s.on === false) continue;
    const tk = c.auth === "none" ? null : await token(c.id);
    if (c.auth !== "none" && c.auth !== "optional" && !tk) continue;
    servers[c.id] = c.local ? { type: "stdio", command: c.command, args: c.args || [] } : { type: c.transport === "sse" ? "sse" : "http", url: c.url, ...(tk ? { headers: { Authorization: `Bearer ${tk}` } } : {}) };
  }
  const dirs = drives().filter((d) => d.path && store.drives[d.id] === true).map((d) => ({ name: d.name, path: d.path }));
  return { servers, dirs };
}

module.exports = { discover, init, list, connect, cancel, disconnect, setOn, addCustom, removeCustom, test, forAgents, drives };
