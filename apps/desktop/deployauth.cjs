// Whether the deploy CLIs are signed in, read from the credentials they save. Never runs a CLI:
// `vercel whoami` and `netlify status` start a browser login when signed out, which must only happen
// when the user asks.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const home = os.homedir();
const appData = process.env.APPDATA || path.join(home, "AppData", "Roaming");
const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
const xdg = process.env.XDG_CONFIG_HOME || path.join(home, ".config");
const read = (files) => { for (const f of files) { try { return { file: f, text: fs.readFileSync(f, "utf8") }; } catch { /* next */ } } return null; };

function vercel() {
  const r = read([
    path.join(appData, "com.vercel.cli", "Data", "auth.json"), path.join(localAppData, "com.vercel.cli", "Data", "auth.json"), path.join(appData, "com.vercel.cli", "auth.json"),
    path.join(home, "Library", "Application Support", "com.vercel.cli", "auth.json"), path.join(home, ".local", "share", "com.vercel.cli", "auth.json"), path.join(xdg, "com.vercel.cli", "auth.json"),
  ]);
  try { return { in: Boolean(r && JSON.parse(r.text).token) }; } catch { return { in: false }; }
}
function cloudflare() {
  const r = read([path.join(home, ".wrangler", "config", "default.toml"), path.join(appData, "xdg.config", ".wrangler", "config", "default.toml"), path.join(xdg, ".wrangler", "config", "default.toml"), path.join(home, "Library", "Preferences", ".wrangler", "config", "default.toml")]);
  return { in: Boolean(r && /oauth_token\s*=|api_token\s*=/.test(r.text)) || Boolean(process.env.CLOUDFLARE_API_TOKEN) };
}
function netlify() {
  const r = read([path.join(appData, "netlify", "Config", "config.json"), path.join(xdg, "netlify", "config.json"), path.join(home, "Library", "Preferences", "netlify", "config.json"), path.join(home, ".netlify", "config.json")]);
  try {
    const j = JSON.parse(r?.text || "{}");
    const u = Object.values(j.users || {}).find((x) => x?.auth?.token);
    return { in: Boolean(u) || Boolean(process.env.NETLIFY_AUTH_TOKEN), who: u?.email || u?.name };
  } catch { return { in: false }; }
}
function github() {
  const r = read([path.join(appData, "GitHub CLI", "hosts.yml"), path.join(xdg, "gh", "hosts.yml")]);
  const who = r && /user:\s*(\S+)/.exec(r.text)?.[1];
  return { in: Boolean(r && /github\.com:/.test(r.text)) || Boolean(process.env.GH_TOKEN || process.env.GITHUB_TOKEN), who };
}

const status = () => ({ vercel: vercel(), cloudflare: cloudflare(), netlify: netlify(), github: github() });
module.exports = { status };
