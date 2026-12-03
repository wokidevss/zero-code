// Rebuild Zero threads from Claude Code's own transcripts (~/.claude/projects/<encoded cwd>/*.jsonl).
// Used to restore history and to import sessions started outside Zero.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const readline = require("node:readline");

const ROOT = path.join(os.homedir(), ".claude", "projects");
const encode = (p) => path.resolve(p).replace(/[^a-zA-Z0-9]/g, "-");
// Background runs Zero starts for itself; they are not conversations.
const INTERNAL = /^(You are compacting a long working session|Write a short encyclopedia-style page|Write a document:|Sheet: |Research: |Create or update a Zero mod)/;

async function parse(file) {
  const turns = []; let title = ""; let first = 0; let last = 0; let cwd = ""; let cur = null;
  const flushAi = () => { if (cur && cur.blocks.length) turns.push(cur); cur = null; };
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const line of rl) {
    let j; try { j = JSON.parse(line); } catch { continue; }
    if (j.isSidechain || j.isMeta) continue;
    const t = Date.parse(j.timestamp || "") || 0;
    if (t) { first ||= t; last = t; }
    cwd ||= j.cwd || "";
    const content = j.message?.content;
    if (j.type === "user") {
      if (Array.isArray(content) && content.some((c) => c.type === "tool_result")) {
        for (const c of content) {
          if (c.type !== "tool_result" || !cur) continue;
          const b = cur.blocks.find((x) => x.k === "tool" && x.id === c.tool_use_id);
          if (b) { b.done = true; b.ok = !c.is_error; b.output = (Array.isArray(c.content) ? c.content.map((x) => x.text || "").join("") : String(c.content ?? "")).slice(0, 600); }
        }
        continue;
      }
      const text = typeof content === "string" ? content : Array.isArray(content) ? content.filter((c) => c.type === "text").map((c) => c.text).join("\n") : "";
      if (!text.trim() || /^<(command-|local-command|system-reminder)/.test(text.trim())) continue;
      flushAi();
      if (!title) { if (INTERNAL.test(text.trim())) return null; title = text.trim().split("\n")[0].slice(0, 80); }
      turns.push({ id: `u_${turns.length}_${t}`, role: "user", text: text.slice(0, 20000) });
    } else if (j.type === "assistant" && Array.isArray(content)) {
      if (!cur) cur = { id: `a_${turns.length}_${t}`, role: "assistant", blocks: [], status: "done", model: String(j.message.model || "").includes("haiku") ? "haiku" : String(j.message.model || "").includes("opus") ? "opus" : "sonnet", effort: "Medium", started: t };
      for (const c of content) {
        if (c.type === "text" && c.text.trim()) { const prev = cur.blocks[cur.blocks.length - 1]; if (prev?.k === "text") prev.text += "\n\n" + c.text; else cur.blocks.push({ k: "text", text: c.text }); }
        else if (c.type === "tool_use") cur.blocks.push({ k: "tool", id: c.id, name: c.name, input: c.input || {}, done: true, ok: true });
      }
    }
  }
  flushAi();
  if (!title || !turns.length) return null;
  return { sessionId: path.basename(file, ".jsonl"), title, created: first || Date.now(), updated: last || Date.now(), cwd, turns: turns.slice(-80) };
}

/** Sessions for one folder (a project) or, with chat=true, every Zero chat workspace under a root. */
async function list({ folder, chatRoot }) {
  const dirs = [];
  if (folder) dirs.push(path.join(ROOT, encode(folder)));
  if (chatRoot) { const pre = encode(chatRoot); for (const d of fs.existsSync(ROOT) ? fs.readdirSync(ROOT) : []) if (d.startsWith(pre)) dirs.push(path.join(ROOT, d)); }
  const out = [];
  for (const d of dirs) {
    let files = [];
    try { files = fs.readdirSync(d).filter((f) => f.endsWith(".jsonl")); } catch { continue; }
    for (const f of files) { const s = await parse(path.join(d, f)).catch(() => null); if (s) out.push(s); }
  }
  return out.sort((a, b) => b.updated - a.updated);
}

module.exports = { list };
