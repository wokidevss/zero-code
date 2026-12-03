// What this machine can actually run, and what agents have learned the hard way.
// Agents keep reaching for tools that aren't installed (rg on Windows is the classic); this gives every run
// the real list, and remembers any command that came back "not found" so it is never tried blindly again.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { execFile } = require("node:child_process");

const LESSONS = path.join(os.homedir(), ".zero", "lessons.json");
const TOOLS = ["git", "node", "npm", "npx", "pnpm", "yarn", "bun", "deno", "python", "py", "pip", "uv", "rg", "fd", "jq", "gh", "docker", "code", "go", "cargo", "java", "dotnet", "winget", "choco", "wsl", "curl", "ffmpeg", "magick", "sqlite3", "vercel", "wrangler"];
let found = null;

const which = (cmd) => new Promise((res) => execFile(process.platform === "win32" ? "where.exe" : "which", [cmd], { windowsHide: true, timeout: 4000 }, (err, out) => res(!err && String(out).trim() ? String(out).split(/\r?\n/)[0].trim() : "")));

async function scan() {
  if (found) return found;
  const pairs = await Promise.all(TOOLS.map(async (t) => [t, await which(t)]));
  found = { have: pairs.filter(([, p]) => p).map(([t]) => t), missing: pairs.filter(([, p]) => !p).map(([t]) => t), at: Date.now() };
  return found;
}

const loadLessons = () => { try { return JSON.parse(fs.readFileSync(LESSONS, "utf8")); } catch { return { missing: [], notes: [] }; } };
const saveLessons = (l) => { fs.mkdirSync(path.dirname(LESSONS), { recursive: true }); fs.writeFileSync(LESSONS, JSON.stringify(l, null, 2)); };

/** Called with every finished shell command: learn from "not found" failures. */
function observe(command, output, ok) {
  if (ok !== false || !output) return;
  const m = /(?:^|\n|\s)([\w.-]+)\s*:\s*The term '([\w.-]+)' is not recognized|'([\w.-]+)' is not recognized as an internal or external command|(?:bash|sh|zsh): (?:line \d+: )?([\w.-]+): command not found|([\w.-]+): not found/i.exec(String(output));
  const cmd = m && (m[2] || m[3] || m[4] || m[5] || m[1]);
  if (!cmd || cmd.length > 30) return;
  const l = loadLessons();
  if (!l.missing.includes(cmd)) { l.missing.push(cmd); saveLessons(l); }
}

/** One rule for the agent's instructions. */
async function context(agent) {
  const s = await scan();
  const l = loadLessons();
  const missing = [...new Set([...s.missing, ...l.missing])].filter((t) => !s.have.includes(t) || l.missing.includes(t));
  const win = process.platform === "win32";
  const alt = win
    ? (agent === "claude" ? "For searching use your Grep and Glob tools (they work without rg)." : "For searching use Select-String and Get-ChildItem -Recurse, or Codex's own search; don't call rg unless it is listed as available.")
    : "For searching use your Grep and Glob tools or grep -r.";
  return `Tools on this machine (checked, use only these): ${s.have.join(", ") || "none detected"}. Not installed: ${missing.join(", ") || "none"}. ${alt}${l.notes?.length ? ` Lessons from earlier runs: ${l.notes.slice(-8).join(" ")}` : ""}`;
}

module.exports = { scan, observe, context };
