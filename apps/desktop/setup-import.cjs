// Bring your setup from other AI tools during onboarding: global instructions (CLAUDE.md, AGENTS.md, Cursor
// rules), MCP servers (Claude Code, Codex, Cursor, Grok Build) and skills (already shared from ~/.claude and ~/.codex).
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const H = os.homedir();
const read = (p) => { try { return fs.readFileSync(p, "utf8"); } catch { return ""; } };
const json = (p) => { try { return JSON.parse(read(p) || "null"); } catch { return null; } };
// Codex's own helper servers are not the user's; leave them out.
const INTERNAL = /^(node_repl|cua_repl|codex_app|codex_apps|computer_use|browser_use)$/i;

function mcpFromJson(obj) {
  const out = [];
  for (const [name, s] of Object.entries(obj?.mcpServers || {})) {
    if (!s || INTERNAL.test(name)) continue;
    if (s.url) out.push({ name, url: String(s.url) });
    else if (s.command) out.push({ name, command: [s.command, ...(s.args || [])].map((x) => (/\s/.test(x) ? `"${x}"` : x)).join(" ") });
  }
  return out;
}
/** Just enough TOML for [mcp_servers.NAME] tables with command/args/url. */
function mcpFromToml(text) {
  const out = []; let cur = null;
  for (const line of text.split(/\r?\n/)) {
    const h = /^\s*\[mcp_servers\.("?)([^\]."]+)\1\]\s*$/.exec(line);
    if (h) { cur = { name: h[2] }; out.push(cur); continue; }
    if (/^\s*\[/.test(line)) { cur = null; continue; }
    if (!cur) continue;
    const kv = /^\s*(command|url|args)\s*=\s*(.+)$/.exec(line);
    if (!kv) continue;
    try { cur[kv[1]] = JSON.parse(kv[2].trim().replace(/'/g, '"')); } catch { cur[kv[1]] = kv[2].trim().replace(/^['"]|['"]$/g, ""); }
  }
  return out.filter((s) => !INTERNAL.test(s.name) && (s.url || s.command)).map((s) => (s.url ? { name: s.name, url: String(s.url) } : { name: s.name, command: [s.command, ...(Array.isArray(s.args) ? s.args : [])].map((x) => (/\s/.test(x) ? `"${x}"` : x)).join(" ") }));
}

function scan() {
  const sources = [];
  const claudeMd = path.join(H, ".claude", "CLAUDE.md");
  const claude = { id: "claude", name: "Claude Code", found: fs.existsSync(path.join(H, ".claude")), instructions: [], mcp: mcpFromJson(json(path.join(H, ".claude.json"))) };
  if (read(claudeMd).trim()) claude.instructions.push({ path: claudeMd, label: "CLAUDE.md", chars: read(claudeMd).length });
  sources.push(claude);
  const agentsMd = path.join(H, ".codex", "AGENTS.md");
  const codex = { id: "codex", name: "Codex", found: fs.existsSync(path.join(H, ".codex")), instructions: [], mcp: mcpFromToml(read(path.join(H, ".codex", "config.toml"))) };
  if (read(agentsMd).trim()) codex.instructions.push({ path: agentsMd, label: "AGENTS.md", chars: read(agentsMd).length });
  sources.push(codex);
  const cursor = { id: "cursor", name: "Cursor", found: fs.existsSync(path.join(H, ".cursor")), instructions: [], mcp: mcpFromJson(json(path.join(H, ".cursor", "mcp.json"))) };
  sources.push(cursor);
  // Grok Build (xAI's coding agent, ~/.grok) keeps MCP servers in a Codex-style config.toml.
  const grokMd = path.join(H, ".grok", "AGENTS.md");
  const grok = { id: "grok", name: "Grok Build", found: fs.existsSync(path.join(H, ".grok")), instructions: [], mcp: mcpFromToml(read(path.join(H, ".grok", "config.toml"))) };
  if (read(grokMd).trim()) grok.instructions.push({ path: grokMd, label: "AGENTS.md", chars: read(grokMd).length });
  sources.push(grok);
  let skills = [];
  try { skills = require("./skills.cjs").list().filter((x) => !x.builtin).map((x) => ({ name: x.name, description: x.description, agents: x.agents, enabled: x.enabled })); } catch { /* none */ }
  return { sources, skills };
}

/** Import what the user picked: instructions come back as rules for Zero; MCP servers become connectors. */
function apply(sel) {
  const rules = [];
  for (const p of sel.instructions || []) {
    const text = read(p).trim();
    if (text) rules.push({ source: path.basename(p), text: text.slice(0, 8000) });
  }
  const added = [];
  const con = require("./connectors.cjs");
  const have = new Set((con.list() || []).map((c) => String(c.name || "").toLowerCase()));
  for (const s of sel.mcp || []) {
    if (have.has(String(s.name).toLowerCase())) continue;
    try { con.addCustom(s.url ? { name: s.name, url: s.url, auth: "none" } : { name: s.name, command: s.command }); added.push(s.name); have.add(String(s.name).toLowerCase()); } catch { /* skip bad entries */ }
  }
  return { rules, added };
}

module.exports = { scan, apply };
