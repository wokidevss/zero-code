// Usage: real numbers from the agents' own logs and the subscription's live limits.
//  - Claude Code: ~/.claude/projects/**/*.jsonl (assistant messages carry `usage`), limits from the
//    OAuth usage endpoint Claude Code's /usage uses, with the token Claude Code stored at sign-in.
//  - Codex: ~/.codex/sessions/**/*.jsonl (`token_count` events carry usage and `rate_limits`).
// Files are parsed once and cached by mtime+size, so refreshing is cheap.
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const readline = require("node:readline");

const HOME = os.homedir();
const DAY = 864e5;
const cache = new Map(); // file -> { key, rows }

async function walk(dir, since, out = []) {
  let items;
  try { items = await fsp.readdir(dir, { withFileTypes: true }); } catch { return out; }
  await Promise.all(items.map(async (d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return walk(p, since, out);
    if (!d.name.endsWith(".jsonl")) return;
    const st = await fsp.stat(p).catch(() => null);
    if (st && st.mtimeMs >= since) out.push({ p, st });
  }));
  return out;
}

async function parseFile({ p, st }, parse) {
  const key = `${st.mtimeMs}:${st.size}`;
  const hit = cache.get(p);
  if (hit && hit.key === key) return hit.rows;
  const rows = [];
  const ctx = {};
  const rl = readline.createInterface({ input: fs.createReadStream(p, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const line of rl) { const r = parse(line, ctx); if (r) rows.push(r); }
  cache.set(p, { key, rows });
  return rows;
}

const claudeLine = (line, ctx) => {
  if (!line.includes('"usage"') || !line.includes('"assistant"')) return null;
  let j; try { j = JSON.parse(line); } catch { return null; }
  const m = j.message; const u = m?.usage;
  if (!u || j.type !== "assistant") return null;
  const id = (m.id || "") + (j.requestId || "");
  if (ctx.seen?.has(id)) return null; // streamed messages repeat the same usage
  (ctx.seen ??= new Set()).add(id);
  return { t: Date.parse(j.timestamp), provider: "claude", model: m.model || "claude", in: u.input_tokens || 0, out: u.output_tokens || 0, cr: u.cache_read_input_tokens || 0, cw: u.cache_creation_input_tokens || 0, session: j.sessionId, project: j.cwd };
};

const codexLine = (line, ctx) => {
  if (line.includes('"turn_context"')) { try { const j = JSON.parse(line); ctx.model = j.payload?.model || ctx.model; } catch { /* skip */ } return null; }
  if (line.includes('"session_meta"')) { try { const j = JSON.parse(line); ctx.cwd = j.payload?.cwd; ctx.session = j.payload?.id; } catch { /* skip */ } return null; }
  if (!line.includes('"token_count"')) return null;
  let j; try { j = JSON.parse(line); } catch { return null; }
  const info = j.payload?.info; const u = info?.last_token_usage;
  const row = { t: Date.parse(j.timestamp), provider: "codex", model: ctx.model || "gpt", in: 0, out: 0, cr: 0, cw: 0, session: ctx.session, project: ctx.cwd, limits: j.payload?.rate_limits || null };
  if (u) { row.in = Math.max(0, (u.input_tokens || 0) - (u.cached_input_tokens || 0)); row.cr = u.cached_input_tokens || 0; row.out = u.output_tokens || 0; }
  return row;
};

const limitCache = new Map(); // config dir -> { at, v }
async function claudeLimits(dir = path.join(HOME, ".claude")) {
  const hit = limitCache.get(dir);
  if (hit && Date.now() - hit.at < 60_000) return hit.v;
  let creds;
  try { creds = JSON.parse(await fsp.readFile(path.join(dir, ".credentials.json"), "utf8")).claudeAiOauth; } catch { return null; }
  if (!creds?.accessToken) return null;
  const plan = creds.subscriptionType || null;
  try {
    const r = await fetch("https://api.anthropic.com/api/oauth/usage", { headers: { Authorization: `Bearer ${creds.accessToken}`, "anthropic-beta": "oauth-2025-04-20", "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { plan, windows: [], error: r.status === 401 ? "Sign in to Claude again to refresh limits." : `Limits unavailable (${r.status}).` };
    const j = await r.json();
    const W = [["five_hour", "Current session", 5 * 60], ["seven_day", "Weekly · all models", 7 * 1440], ["seven_day_opus", "Weekly · Opus", 7 * 1440], ["seven_day_sonnet", "Weekly · Sonnet", 7 * 1440]];
    const windows = W.filter(([k]) => j[k] && typeof j[k].utilization === "number").map(([k, label, minutes]) => ({ id: k, label, minutes, used: Math.round(j[k].utilization), resetsAt: j[k].resets_at ? Date.parse(j[k].resets_at) : null }));
    const v = { plan, windows };
    limitCache.set(dir, { at: Date.now(), v });
    return v;
  } catch (e) { return { plan, windows: [], error: "Couldn't reach Anthropic for limits." }; }
}

function codexLimits(rows) {
  const last = [...rows].reverse().find((r) => r.limits);
  if (!last) return null;
  const L = last.limits;
  const win = (w, id) => w && { id, label: w.window_minutes >= 10000 ? `${w.window_minutes >= 40000 ? "Monthly" : "Weekly"} limit` : `${Math.round(w.window_minutes / 60)}-hour limit`, minutes: w.window_minutes, used: Math.round(w.used_percent), resetsAt: w.resets_at ? w.resets_at * 1000 : null };
  return { plan: L.plan_type || null, windows: [win(L.primary, "primary"), win(L.secondary, "secondary")].filter(Boolean), asOf: last.t };
}

// accts: extra accounts [{ id, agent, label, dir }]; the default ~/.claude and ~/.codex are always included.
async function summary(days = 30, accts = []) {
  const since = Date.now() - days * DAY;
  const list = [{ id: "claude", agent: "claude", label: "Default", dir: path.join(HOME, ".claude") }, { id: "codex", agent: "codex", label: "Default", dir: path.join(HOME, ".codex") }, ...accts.filter((x) => x.dir && (x.agent === "claude" || x.agent === "codex"))];
  const per = await Promise.all(list.map(async (acc) => {
    const files = await walk(path.join(acc.dir, acc.agent === "claude" ? "projects" : "sessions"), since);
    const rows = (await Promise.all(files.map((f) => parseFile(f, acc.agent === "claude" ? claudeLine : codexLine)))).flat().filter((r) => r.t >= since).map((r) => ({ ...r, account: acc.id }));
    const limits = acc.agent === "claude" ? await claudeLimits(acc.dir) : codexLimits(rows.sort((x, y) => x.t - y.t));
    return { acc, rows, limits, files: files.length };
  }));
  const all = per.flatMap((p) => p.rows);

  const start = new Date(); start.setHours(0, 0, 0, 0);
  const dayKey = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const byDay = new Map();
  for (let i = days - 1; i >= 0; i--) byDay.set(start.getTime() - i * DAY, { date: start.getTime() - i * DAY, claude: 0, codex: 0 });
  const models = new Map(); const sessions = new Set(); const hours = new Array(24).fill(0);
  for (const r of all) {
    const tot = r.in + r.out + r.cw; // cache reads are cheap re-reads; shown separately
    const d = byDay.get(dayKey(r.t)); if (d) d[r.provider] += tot;
    const k = r.provider + ":" + r.model;
    const m = models.get(k) ?? { provider: r.provider, model: r.model, in: 0, out: 0, cr: 0, cw: 0, total: 0, calls: 0, last: 0 };
    m.in += r.in; m.out += r.out; m.cr += r.cr; m.cw += r.cw; m.total += tot; m.calls++; m.last = Math.max(m.last, r.t);
    models.set(k, m);
    if (r.session) sessions.add(r.provider + r.session);
    hours[new Date(r.t).getHours()] += tot;
  }
  const sum = (f) => all.reduce((x, r) => x + f(r), 0);
  const accounts = per.map((p) => ({ id: p.acc.id, agent: p.acc.agent, label: p.acc.label, signedIn: Boolean(p.limits), plan: p.limits?.plan ?? null, windows: p.limits?.windows ?? [], error: p.limits?.error, asOf: p.limits?.asOf, tokens: p.rows.reduce((x, r) => x + r.in + r.out + r.cw, 0) }));
  return {
    generatedAt: Date.now(), days: [...byDay.values()],
    models: [...models.values()].filter((m) => m.total > 0).sort((x, y) => y.total - x.total),
    totals: { input: sum((r) => r.in), output: sum((r) => r.out), cacheRead: sum((r) => r.cr), cacheWrite: sum((r) => r.cw), sessions: sessions.size, calls: all.length },
    hours,
    accounts,
    limits: { claude: per[0].limits, codex: per[1].limits },
    sources: { claude: per.filter((p) => p.acc.agent === "claude").reduce((x, p) => x + p.files, 0), codex: per.filter((p) => p.acc.agent === "codex").reduce((x, p) => x + p.files, 0) },
  };
}

module.exports = { summary };
