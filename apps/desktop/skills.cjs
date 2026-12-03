// Agent skills: folders with a SKILL.md of expert instructions.
// - Built-in skills ship with Zero (skills-builtin/). Every agent gets them through mcp__zero__skill_read,
//   so they work the same for Claude, Codex, Gemini and OpenCode.
// - Installed skills live where Claude Code (~/.claude/skills) and Codex (~/.codex/skills) load them natively.
// - Turning an installed skill off moves it to ~/.zero/skills-off so no agent loads it; on moves it back.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const https = require("node:https");

const BUILTIN = path.join(__dirname, "skills-builtin");
const ROOTS = { claude: path.join(os.homedir(), ".claude", "skills"), codex: path.join(os.homedir(), ".codex", "skills") };
const OFF = path.join(os.homedir(), ".zero", "skills-off");
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

function meta(file) {
  const head = fs.readFileSync(file, "utf8").slice(0, 2000);
  const fm = /^---\s*\n([\s\S]*?)\n---/.exec(head)?.[1] || "";
  const get = (k) => new RegExp(`^${k}:\\s*(.+)$`, "m").exec(fm)?.[1]?.trim().replace(/^["']|["']$/g, "") || "";
  return { name: get("name"), description: get("description") };
}
const dirsIn = (root) => { try { return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(root, d.name, "SKILL.md"))).map((d) => d.name); } catch { return []; } };

/** Every skill Zero knows about. `off` is the user's list of turned-off built-in skill names. */
function list(off = []) {
  const out = new Map();
  for (const name of dirsIn(BUILTIN)) {
    const m = meta(path.join(BUILTIN, name, "SKILL.md"));
    out.set(name, { name, description: m.description, builtin: true, enabled: !off.includes(name), agents: ["all"], path: path.join(BUILTIN, name) });
  }
  for (const [agent, root] of Object.entries(ROOTS)) {
    for (const name of dirsIn(root)) {
      if (out.get(name)?.builtin) continue;
      const cur = out.get(name) || { name, description: meta(path.join(root, name, "SKILL.md")).description, builtin: false, enabled: true, agents: [], path: path.join(root, name) };
      cur.agents.push(agent);
      out.set(name, cur);
    }
    for (const name of dirsIn(path.join(OFF, agent))) {
      if (out.has(name)) { if (!out.get(name).builtin) out.get(name).agents.push(agent); continue; }
      out.set(name, { name, description: meta(path.join(OFF, agent, name, "SKILL.md")).description, builtin: false, enabled: false, agents: [agent], path: path.join(OFF, agent, name) });
    }
  }
  return [...out.values()].sort((a, b) => Number(b.builtin) - Number(a.builtin) || a.name.localeCompare(b.name));
}

/** The full instructions of one skill (frontmatter removed), plus the names of any helper files. */
function read(name) {
  const n = slug(name);
  const s = list([]).find((x) => x.name === n || x.name === name);
  if (!s) return { error: `No skill named ${name}. Call skill_list.` };
  const text = fs.readFileSync(path.join(s.path, "SKILL.md"), "utf8").replace(/^---[\s\S]*?\n---\s*\n/, "");
  const files = [];
  const walk = (d, rel = "") => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === "SKILL.md" && !rel) continue; const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else files.push(r); } };
  try { walk(s.path); } catch { /* unreadable */ }
  return { name: s.name, instructions: text, files: files.slice(0, 40), folder: s.path };
}

function writeSkill(name, body, files = []) {
  const written = [];
  for (const root of Object.values(ROOTS)) {
    const dir = path.join(root, name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "SKILL.md"), body);
    for (const f of files) {
      const p = path.resolve(dir, String(f.path));
      if (!p.startsWith(dir + path.sep)) continue; // stay inside the skill folder
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, f.content);
    }
    written.push(dir);
  }
  return written;
}

/** Install from text ({name, description, instructions, files}), a local folder ({folder}) or GitHub ({url}). */
async function install(a) {
  if (a.url) return installFromGitHub(String(a.url));
  if (a.folder) {
    const src = path.resolve(String(a.folder));
    if (!fs.existsSync(path.join(src, "SKILL.md"))) throw new Error("That folder has no SKILL.md.");
    const name = slug(meta(path.join(src, "SKILL.md")).name || path.basename(src));
    for (const root of Object.values(ROOTS)) fs.cpSync(src, path.join(root, name), { recursive: true });
    return { installed: name };
  }
  const name = slug(a.name);
  if (!name) throw new Error("A skill needs a name.");
  if (!String(a.instructions || "").trim()) throw new Error("A skill needs instructions.");
  const body = `---\nname: ${name}\ndescription: ${String(a.description || "").replace(/\n/g, " ").slice(0, 400)}\n---\n\n${String(a.instructions).trim()}\n`;
  return { installed: name, folders: writeSkill(name, body, (a.files || []).map((f) => ({ path: f.path, content: String(f.content) }))) };
}

const get = (url, json = true) => new Promise((resolve, reject) => {
  https.get(url, { headers: { "User-Agent": "zero-code", Accept: json ? "application/vnd.github+json" : "*/*" }, timeout: 15000 }, (r) => {
    if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); get(r.headers.location, json).then(resolve, reject); return; }
    const chunks = []; r.on("data", (c) => chunks.push(c));
    r.on("end", () => { const b = Buffer.concat(chunks); if (r.statusCode !== 200) reject(new Error(`GitHub returned ${r.statusCode} for ${url}`)); else resolve(json ? JSON.parse(b.toString("utf8")) : b); });
  }).on("error", reject).on("timeout", function () { this.destroy(new Error("GitHub timed out")); });
});

/** https://github.com/owner/repo/tree/branch/path/to/skill (or a link to its SKILL.md). */
async function installFromGitHub(url) {
  const m = /github\.com\/([^/]+)\/([^/]+)(?:\/(?:tree|blob)\/([^/]+)\/?(.*))?/.exec(url);
  if (!m) throw new Error("Give a GitHub link to a skill folder, like https://github.com/owner/repo/tree/main/skills/name");
  const [, owner, repo, ref = "", rest = ""] = m;
  const dir = rest.replace(/\/?SKILL\.md$/i, "").replace(/\/$/, "");
  const files = [];
  const walk = async (p) => {
    const items = await get(`https://api.github.com/repos/${owner}/${repo.replace(/\.git$/, "")}/contents/${p}${ref ? `?ref=${encodeURIComponent(ref)}` : ""}`);
    for (const it of Array.isArray(items) ? items : [items]) {
      if (files.length >= 40) return;
      if (it.type === "dir") await walk(it.path);
      else if (it.type === "file" && it.size < 400000) files.push({ path: dir ? it.path.slice(dir.length + 1) : it.path, content: await get(it.download_url, false) });
    }
  };
  await walk(dir);
  const skill = files.find((f) => f.path === "SKILL.md");
  if (!skill) throw new Error("No SKILL.md in that folder.");
  const text = skill.content.toString("utf8");
  const name = slug(/^name:\s*(.+)$/m.exec(text)?.[1] || dir.split("/").pop() || repo);
  writeSkill(name, text, files.filter((f) => f !== skill));
  return { installed: name, files: files.length, from: url };
}

/** Turn an installed skill on or off for every agent. Built-in skills are toggled by Zero's settings. */
function setEnabled(name, on) {
  const n = slug(name);
  for (const [agent, root] of Object.entries(ROOTS)) {
    const live = path.join(root, n), parked = path.join(OFF, agent, n);
    if (on && fs.existsSync(parked) && !fs.existsSync(live)) { fs.mkdirSync(root, { recursive: true }); fs.renameSync(parked, live); }
    if (!on && fs.existsSync(live)) { fs.mkdirSync(path.dirname(parked), { recursive: true }); fs.rmSync(parked, { recursive: true, force: true }); fs.renameSync(live, parked); }
  }
  return { name: n, enabled: on };
}

function remove(name) {
  const n = slug(name);
  if (!n || dirsIn(BUILTIN).includes(n)) throw new Error("Built-in skills can be turned off, not removed.");
  for (const agent of Object.keys(ROOTS)) { fs.rmSync(path.join(ROOTS[agent], n), { recursive: true, force: true }); fs.rmSync(path.join(OFF, agent, n), { recursive: true, force: true }); }
  return true;
}

/** The skill index every run starts with. */
function promptIndex(off = []) {
  const on = list(off).filter((s) => s.enabled);
  if (!on.length) return "";
  return `Skills: expert playbooks for doing work well. Before any task that builds, designs or changes something (a site, app, UI, component, artifact, API, database, deploy), work out from what the request means (not from keywords) which skills apply and call mcp__zero__skill_read for each first, then follow them. A website usually needs design and frontend; an artifact needs artifacts and design; an API needs backend. Load each once per task; skip them for questions and small edits:\n${on.map((s) => `  - ${s.name}: ${s.description}`).join("\n")}`;
}

module.exports = { list, read, install, setEnabled, remove, promptIndex, BUILTIN };
