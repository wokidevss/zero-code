// Finding agent CLIs: PATH first, then the copies desktop apps ship (the Codex/ChatGPT app keeps
// several versioned codex.exe builds; we take the newest).
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const IS_WIN = process.platform === "win32";
const HOME = os.homedir();
const LOCAL = process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local");

function newest(files) {
  return files.filter((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } })
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || null;
}
const inSubdirs = (dir, name) => { try { return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(dir, d.name, name)); } catch { return []; } };

const BUNDLED = {
  codex: () => IS_WIN
    ? [...inSubdirs(path.join(LOCAL, "OpenAI", "Codex", "bin"), "codex.exe"), path.join(LOCAL, "OpenAI", "Codex", "bin", "codex.exe")]
    : ["/Applications/Codex.app/Contents/Resources/codex", "/Applications/ChatGPT.app/Contents/Resources/codex", path.join(HOME, "Applications", "Codex.app", "Contents", "Resources", "codex")],
  claude: () => IS_WIN ? [path.join(HOME, ".local", "bin", "claude.exe"), path.join(HOME, ".claude", "local", "claude.exe")] : [path.join(HOME, ".local", "bin", "claude"), path.join(HOME, ".claude", "local", "claude")],
  ollama: () => IS_WIN ? [path.join(LOCAL, "Programs", "Ollama", "ollama.exe")] : ["/usr/local/bin/ollama", "/Applications/Ollama.app/Contents/Resources/ollama"],
};

const cache = new Map();
function resolveBin(bin, fresh = false) {
  if (!fresh && cache.has(bin)) return cache.get(bin);
  let file = null;
  try {
    const out = execFileSync(IS_WIN ? "where" : "which", [bin], { encoding: "utf8", windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
    const lines = out.split(/\r?\n/).filter(Boolean);
    file = (IS_WIN && (lines.find((l) => /\.exe$/i.test(l)) || lines.find((l) => /\.cmd$/i.test(l)))) || lines[0] || null;
  } catch { /* not on PATH */ }
  if (!file && BUNDLED[bin]) file = newest(BUNDLED[bin]());
  cache.set(bin, file || bin);
  return file || bin;
}
const needsShell = (file) => IS_WIN && /\.(cmd|bat)$/i.test(file);
const clearCache = () => cache.clear();

module.exports = { resolveBin, needsShell, clearCache, IS_WIN };
