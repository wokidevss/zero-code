// App artifacts (phase 1): real projects with a frontend, an optional API and an optional SQLite
// database, created from templates in the thread's folder, run by the server manager, checked in a
// hidden window, and versioned with git. A registry (~/.zero/apps.json) lists them for the library.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const net = require("node:net");
const { execFile, exec } = require("node:child_process");
const servers = require("./servers.cjs");

const REG = path.join(os.homedir(), ".zero", "apps.json");
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "app";
const load = () => { try { return JSON.parse(fs.readFileSync(REG, "utf8")); } catch { return {}; } };
const save = (r) => { fs.mkdirSync(path.dirname(REG), { recursive: true }); fs.writeFileSync(REG, JSON.stringify(r, null, 2)); };
const running = new Map(); // id -> { web, api, url }

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
const sh = (cmd, cwd, ms = 300000) => new Promise((res) => exec(cmd, { cwd, timeout: ms, windowsHide: true, maxBuffer: 8 << 20, env: { ...process.env, PSExecutionPolicyPreference: "Bypass" } }, (err, out, errOut) => res({ ok: !err, out: String(out || "") + String(errOut || "") })));
const git = (args, cwd) => new Promise((res) => execFile("git", args, { cwd, windowsHide: true }, (err, out) => res(err ? "" : String(out))));

/* ---------- templates ---------- */
function files(name, kind) {
  const withApi = kind !== "web";
  const withDb = kind === "full";
  const pkg = {
    name: slug(name), private: true, type: "module",
    scripts: { dev: "vite", build: "vite build", ...(withApi ? { server: "node --disable-warning=ExperimentalWarning server/index.js" } : {}) },
    dependencies: { react: "^18.3.1", "react-dom": "^18.3.1", ...(withApi ? { hono: "^4.6.14", "@hono/node-server": "^1.13.7" } : {}) },
    devDependencies: { "@vitejs/plugin-react": "^4.3.4", vite: "^5.4.11", typescript: "^5.6.3", "@types/react": "^18.3.12", "@types/react-dom": "^18.3.1", tailwindcss: "^3.4.15", postcss: "^8.4.49", autoprefixer: "^10.4.20" },
  };
  const f = {
    "package.json": JSON.stringify(pkg, null, 2),
    "zero.json": JSON.stringify({ name, kind, web: { dev: "npm run dev", build: "npm run build" }, ...(withApi ? { server: { entry: "server/index.js" } } : {}), ...(withDb ? { database: "data/app.db" } : {}), capabilities: [], window: { width: 1100, height: 760 } }, null, 2),
    "index.html": `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>${name}</title>\n    <link rel="preconnect" href="https://fonts.googleapis.com" />\n    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />\n    <script src="https://cdn.jsdelivr.net/npm/iconify-icon@2.1.0/dist/iconify-icon.min.js"></script>\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.tsx"></script>\n  </body>\n</html>\n`,
    "vite.config.ts": `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\n\n// Zero passes the ports; /api goes to the app's own server.\nexport default defineConfig({\n  plugins: [react()],\n  server: {\n    port: Number(process.env.ZERO_WEB_PORT) || 5173,\n    strictPort: Boolean(process.env.ZERO_WEB_PORT),\n    proxy: {
      "/api": \`http://localhost:\${process.env.ZERO_API_PORT || 8787}\`,
      // Zero SDK (notifications, saved data, AI): only works when Zero runs the app.
      ...(process.env.ZERO_APP_URL ? { "/zero": { target: process.env.ZERO_APP_URL, changeOrigin: true, headers: { "x-zero-token": process.env.ZERO_APP_TOKEN || "" } } } : {}),
    },\n  },\n});\n`,
    "tsconfig.json": JSON.stringify({ compilerOptions: { target: "ES2022", lib: ["ES2022", "DOM", "DOM.Iterable"], module: "ESNext", moduleResolution: "bundler", jsx: "react-jsx", strict: true, skipLibCheck: true, noEmit: true, isolatedModules: true }, include: ["src"] }, null, 2),
    "tailwind.config.js": `/** @type {import('tailwindcss').Config} */\nexport default {\n  content: ["./index.html", "./src/**/*.{ts,tsx}"],\n  theme: { extend: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] } } },\n  plugins: [],\n};\n`,
    "postcss.config.js": `export default { plugins: { tailwindcss: {}, autoprefixer: {} } };\n`,
    "src/index.css": `@tailwind base;\n@tailwind components;\n@tailwind utilities;\n\nhtml { -webkit-font-smoothing: antialiased; }\nbody { @apply bg-neutral-50 text-neutral-950; }\n`,
    "src/main.tsx": `import React from "react";\nimport ReactDOM from "react-dom/client";\nimport App from "./App";\nimport "./index.css";\n\nReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><App /></React.StrictMode>);\n`,
    "src/types.d.ts": `declare namespace JSX { interface IntrinsicElements { "iconify-icon": { icon: string; width?: string | number; height?: string | number; class?: string; className?: string } } }\n`,
    "src/App.tsx": withApi
      ? `import { useEffect, useState } from "react";\n\ntype Item = { id: number; title: string; done: number };\n\n// Starter screen: replace it with the real app.\nexport default function App() {\n  const [items, setItems] = useState<Item[]>([]);\n  const [text, setText] = useState("");\n  const load = () => fetch("/api/items").then((r) => r.json()).then(setItems).catch(() => setItems([]));\n  useEffect(() => { load(); }, []);\n  const add = async () => { if (!text.trim()) return; await fetch("/api/items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: text }) }); setText(""); load(); };\n  return (\n    <main className="mx-auto max-w-xl px-6 py-16">\n      <h1 className="text-3xl font-semibold tracking-tight">${name}</h1>\n      <p className="mt-2 text-neutral-500">Frontend, API and database are wired up. Make it yours.</p>\n      <div className="mt-8 flex gap-2">\n        <input className="h-10 flex-1 rounded-lg border border-black/10 bg-white px-3 outline-none focus:border-neutral-900" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add an item" />\n        <button className="h-10 rounded-full bg-neutral-950 px-5 text-sm font-medium text-white transition active:scale-[.97]" onClick={add}>Add</button>\n      </div>\n      <ul className="mt-6 divide-y divide-black/5 rounded-xl border border-black/10 bg-white">\n        {items.map((i) => <li key={i.id} className="px-4 py-3 text-sm">{i.title}</li>)}\n        {!items.length && <li className="px-4 py-6 text-center text-sm text-neutral-400">Nothing yet</li>}\n      </ul>\n    </main>\n  );\n}\n`
      : `// Starter screen: replace it with the real app.\nexport default function App() {\n  return (\n    <main className="mx-auto max-w-xl px-6 py-16">\n      <h1 className="text-3xl font-semibold tracking-tight">${name}</h1>\n      <p className="mt-2 text-neutral-500">Vite, React, TypeScript and Tailwind are ready.</p>\n    </main>\n  );\n}\n`,
    ".gitignore": "node_modules\ndist\ndata/*.db*\n",
    "src/zero.ts": `// Zero SDK for the frontend. Each ability must be listed in zero.json "capabilities"
// ("notifications", "storage", "ai") and the user approves it the first time it is used.
async function call<T>(route: string, body: unknown): Promise<T> {
  const r = await fetch("/zero" + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Zero SDK error");
  return j as T;
}
export const zero = {
  notify: (title: string, body?: string) => call<{ ok: true }>("/notify", { title, body }),
  storage: {
    get: <T = unknown>(key: string) => call<{ value: T | null }>("/kv/get", { key }).then((r) => r.value),
    set: (key: string, value: unknown) => call<{ ok: true }>("/kv/set", { key, value }),
    keys: () => call<{ keys: string[] }>("/kv/list", {}).then((r) => r.keys),
  },
  ai: (prompt: string) => call<{ text: string }>("/ai", { prompt }).then((r) => r.text),
};
`,
  };
  if (withApi) {
    f["server/zero.js"] = `// Zero SDK for the API: notifications, saved data and AI. List each in zero.json "capabilities".
const url = process.env.ZERO_APP_URL, token = process.env.ZERO_APP_TOKEN;
async function call(route, body) {
  if (!url) throw new Error("The Zero SDK works when Zero runs the app.");
  const r = await fetch(url + "/zero" + route, { method: "POST", headers: { "Content-Type": "application/json", "x-zero-token": token }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || "Zero SDK error"); return j;
}
export const zero = {
  notify: (title, body) => call("/notify", { title, body }),
  storage: { get: (key) => call("/kv/get", { key }).then((r) => r.value), set: (key, value) => call("/kv/set", { key, value }) },
  ai: (prompt) => call("/ai", { prompt }).then((r) => r.text),
};
`;
    f["server/index.js"] = `// The app's API. Zero starts it with ZERO_API_PORT and the frontend reaches it at /api.
import { Hono } from "hono";
import { serve } from "@hono/node-server";
${withDb ? `import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";

mkdirSync("data", { recursive: true });
const db = new DatabaseSync("data/app.db");
db.exec("CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
` : `const items = [];
`}
const app = new Hono();
app.get("/api/health", (c) => c.json({ ok: true }));
app.get("/api/items", (c) => c.json(${withDb ? `db.prepare("SELECT * FROM items ORDER BY id DESC").all()` : "items"}));
app.post("/api/items", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const title = String(body.title || "").trim();
  if (!title) return c.json({ error: { code: "invalid_title", message: "Title is required" } }, 422);
  ${withDb ? `const r = db.prepare("INSERT INTO items (title) VALUES (?)").run(title);
  return c.json({ id: Number(r.lastInsertRowid), title, done: 0 }, 201);` : `const item = { id: items.length + 1, title, done: 0 };
  items.unshift(item);
  return c.json(item, 201);`}
});

const port = Number(process.env.ZERO_API_PORT) || 8787;
serve({ fetch: app.fetch, port }, () => console.log(\`API listening on http://localhost:\${port}\`));
`;
  }
  return f;
}

/* ---------- lifecycle ---------- */
async function create({ name, kind = "full", cwd, threadId }) {
  if (!cwd) throw new Error("app_create needs a folder to create the app in.");
  kind = ["web", "api", "full"].includes(kind) ? kind : "full";
  let dir = path.join(cwd, slug(name));
  for (let n = 2; fs.existsSync(dir); n++) dir = path.join(cwd, `${slug(name)}-${n}`);
  for (const [rel, text] of Object.entries(files(name, kind))) { const p = path.join(dir, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); }
  await git(["init", "-q"], dir);
  await git(["add", "-A"], dir);
  await git(["-c", "user.name=Zero", "-c", "user.email=zero@localhost", "commit", "-q", "-m", `Create ${name} from the ${kind} template`], dir);
  const id = "app_" + Date.now().toString(36);
  const reg = load(); reg[id] = { id, name, kind, path: dir, threadId, created: Date.now() }; save(reg);
  return { id, name, kind, path: dir, files: Object.keys(files(name, kind)), next: `Edit the files in ${dir} with your normal tools (start with src/App.tsx${kind !== "web" ? " and server/index.js" : ""}), then call app_run, then app_check.` };
}

const get = (id) => { const a = load()[id]; if (!a) throw new Error("No app with that id. Call app_list."); return a; };

async function run(id) {
  const a = get(id);
  const cur = running.get(id);
  if (cur?.url && servers.list().some((s) => s.id === cur.web && s.status === "running")) return { id, url: cur.url, status: "running", note: "already running" };
  if (!fs.existsSync(path.join(a.path, "node_modules"))) {
    const r = await sh("npm install --no-audit --no-fund --loglevel=error", a.path);
    if (!r.ok) return { id, status: "failed", step: "npm install", log: r.out.slice(-2500) };
  }
  const webPort = await freePort(), apiPort = await freePort();
  const env = { ZERO_WEB_PORT: String(webPort), ZERO_API_PORT: String(apiPort), ...(await require("./appsdk.cjs").envFor(id)) };
  let api;
  if (a.kind !== "web") {
    api = await servers.start({ command: "npm run server", cwd: a.path, env, waitMs: 30000 });
    if (api.status === "failed") return { id, status: "failed", step: "API server", log: api.log };
  }
  const web = await servers.start({ command: "npm run dev", cwd: a.path, env, waitMs: 60000 });
  if (!web.url) return { id, status: "failed", step: "frontend", log: web.log };
  running.set(id, { web: web.id, api: api?.id, url: web.url });
  return { id, status: "running", url: web.url, api: api?.url, log: [api?.log, web.log].filter(Boolean).join("\n").slice(-1500) };
}

function stop(id) {
  const r = running.get(id);
  if (r) { servers.stop(r.web); if (r.api) servers.stop(r.api); running.delete(id); }
  return { id, stopped: true };
}

function logs(id) {
  const r = running.get(id);
  if (!r) return { id, status: "stopped", log: "" };
  const web = servers.logs(r.web, 80), api = r.api ? servers.logs(r.api, 80) : null;
  return { id, status: web.status, url: r.url, web: web.log, api: api?.log };
}

/** Commit everything as one version, with the agent's message. */
async function commit(id, message) {
  const a = get(id);
  await git(["add", "-A"], a.path);
  const out = await git(["-c", "user.name=Zero", "-c", "user.email=zero@localhost", "commit", "-q", "-m", String(message || "Update").slice(0, 200)], a.path);
  return { id, committed: true, out: out.trim() };
}
async function history(id) {
  const a = get(id);
  const out = await git(["log", "--pretty=format:%h\x1f%s\x1f%ar", "-n", "40"], a.path);
  return out.split("\n").filter(Boolean).map((l) => { const [hash, subject, when] = l.split("\x1f"); return { hash, subject, when }; });
}
function tree(id) {
  const a = get(id);
  const out = [];
  const walk = (d, rel = "") => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (/^(node_modules|\.git|dist|data)$/.test(e.name)) continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { out.push(r + "/"); walk(path.join(d, e.name), r); } else out.push(r);
      if (out.length > 300) return;
    }
  };
  try { walk(a.path); } catch { /* gone */ }
  return { id, path: a.path, files: out.sort() };
}
const list = () => Object.values(load()).map((a) => ({ ...a, status: running.has(a.id) ? "running" : "stopped", url: running.get(a.id)?.url }));
const stopAll = () => { for (const id of running.keys()) stop(id); };

module.exports = { create, run, stop, logs, commit, history, tree, list, get, stopAll };

/* ---------- data, export, delete ---------- */
/** Tables and their first rows, read with the system's Node (node:sqlite) so Electron's build doesn't matter. */
function data(id, table, limit = 200) {
  const a = get(id);
  // The template keeps it in data/app.db; agents sometimes pick another name or folder.
  const find = (d, depth = 0) => { try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === "node_modules" || e.name.startsWith(".")) continue; const p = path.join(d, e.name); if (e.isFile() && /\.(db|sqlite3?)$/i.test(e.name)) return p; if (e.isDirectory() && depth < 2) { const r = find(p, depth + 1); if (r) return r; } } } catch { /* unreadable */ } return ""; };
  const db = fs.existsSync(path.join(a.path, "data", "app.db")) ? path.join(a.path, "data", "app.db") : find(a.path);
  if (!db || !fs.existsSync(db)) return Promise.resolve({ id, tables: [], note: "No database yet. It is created the first time the app runs." });
  const script = `const { DatabaseSync } = require("node:sqlite"); const db = new DatabaseSync(process.argv[1], { readOnly: true });
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((t) => ({ name: t.name, count: db.prepare('SELECT COUNT(*) AS n FROM "' + t.name.replace(/"/g, '""') + '"').get().n }));
const pick = process.argv[2] || (tables[0] && tables[0].name);
const rows = pick ? db.prepare('SELECT * FROM "' + pick.replace(/"/g, '""') + '" LIMIT ' + Number(process.argv[3])).all() : [];
process.stdout.write(JSON.stringify({ tables, table: pick, rows }, (k, v) => (typeof v === "bigint" ? Number(v) : v)));`;
  return new Promise((res) => execFile("node", ["--no-warnings", "-e", script, db, table || "", String(limit)], { windowsHide: true, timeout: 15000, maxBuffer: 16 << 20 }, (err, out, errOut) => {
    if (err) res({ id, tables: [], error: String(errOut || err.message).slice(0, 400) });
    else { try { res({ id, ...JSON.parse(out) }); } catch { res({ id, tables: [], error: "Couldn't read the database." }); } }
  }));
}

/** A zip of the source (no node_modules, build output or data) in Downloads. */
async function exportZip(id) {
  const a = get(id);
  const out = path.join(os.homedir(), "Downloads", `${slug(a.name)}.zip`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zero-export-"));
  const dest = path.join(tmp, slug(a.name));
  const skip = (rel) => rel.split(/[\\/]/).some((part, i, all) => part === "node_modules" || part === "dist" || part === ".git" || (part === "data" && /\.db/.test(all[all.length - 1])));
  fs.cpSync(a.path, dest, { recursive: true, filter: (src) => !skip(path.relative(a.path, src)) });
  try { fs.rmSync(out, { force: true }); } catch { /* none */ }
  const cmd = process.platform === "win32"
    ? `powershell -NoProfile -Command "Compress-Archive -Path '${dest.replace(/'/g, "''")}' -DestinationPath '${out.replace(/'/g, "''")}' -Force"`
    : `cd "${tmp}" && zip -qr "${out}" "${slug(a.name)}"`;
  const r = await sh(cmd, tmp, 120000);
  fs.rmSync(tmp, { recursive: true, force: true });
  return r.ok ? { id, file: out } : { id, error: r.out.slice(-400) };
}

async function remove(id, trash) {
  const a = get(id);
  stop(id);
  const reg = load(); delete reg[id]; save(reg);
  if (trash) await trash(a.path).catch(() => {});
  return { id, removed: true };
}

module.exports.data = data;
module.exports.exportZip = exportZip;
module.exports.remove = remove;
