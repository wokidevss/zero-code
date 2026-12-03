// Several subscriptions per agent: each extra account is its own config folder, so the CLI keeps
// a separate sign-in, history and plan limits (CLAUDE_CONFIG_DIR / CODEX_HOME).
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

let ROOT = null;
const init = (userData) => { ROOT = path.join(userData, "accounts"); fs.mkdirSync(ROOT, { recursive: true }); };
const inRoot = (dir) => { const full = path.resolve(dir); if (!ROOT || !full.startsWith(ROOT + path.sep)) throw new Error("Not an account folder"); return full; };

function create(agent) {
  if (!["claude", "codex"].includes(agent)) throw new Error("Extra accounts work with Claude Code and Codex.");
  const id = `${agent}-${crypto.randomBytes(3).toString("hex")}`;
  const dir = path.join(ROOT, id);
  fs.mkdirSync(dir, { recursive: true });
  return { id, dir };
}
function remove(dir) { fs.rmSync(inRoot(dir), { recursive: true, force: true }); return true; }
const envFor = (agent, dir) => (!dir ? {} : agent === "claude" ? { CLAUDE_CONFIG_DIR: inRoot(dir) } : agent === "codex" ? { CODEX_HOME: inRoot(dir) } : {});

module.exports = { init, create, remove, envFor };
