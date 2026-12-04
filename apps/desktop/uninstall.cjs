/* Uninstall from inside Zero: remove the app and everything it keeps on this computer.

   Files Zero has open can't be deleted while it runs, so the work happens in a small script that starts
   detached, waits for Zero to exit, deletes the folders and then runs the platform's uninstaller (Windows),
   removes the app bundle (macOS) or the AppImage (Linux). A .deb install can only be removed by the package
   manager, so there the data goes and the person is told the command. In dev runs nothing is deleted: the
   plan is returned so the dialog can be tested. */
const { app } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const WIN = process.platform === "win32", MAC = process.platform === "darwin", LINUX = process.platform === "linux";
const home = os.homedir();
const exists = (p) => { try { return fs.existsSync(p); } catch { return false; } };

/** electron-updater's download cache: its folder name is in the app-update.yml the installer ships. */
function updaterCache() {
  try {
    const yml = fs.readFileSync(path.join(process.resourcesPath, "app-update.yml"), "utf8");
    const name = /updaterCacheDirName:\s*['"]?([^'"\n]+)/.exec(yml)?.[1]?.trim();
    if (!name) return null;
    const base = WIN ? (process.env.LOCALAPPDATA || path.join(home, "AppData", "Local")) : MAC ? path.join(home, "Library", "Caches") : (process.env.XDG_CACHE_HOME || path.join(home, ".cache"));
    return path.join(base, name);
  } catch { return null; }
}

/** What the app itself is, and how it gets removed. */
function appTarget() {
  if (!app.isPackaged) return { kind: "dev" };
  if (WIN) { const u = path.join(path.dirname(process.execPath), "Uninstall Zero Code.exe"); return exists(u) ? { kind: "nsis", path: u, dir: path.dirname(process.execPath) } : { kind: "folder", path: path.dirname(process.execPath) }; }
  if (MAC) { const bundle = process.execPath.replace(/\/Contents\/MacOS\/[^/]+$/, ""); return bundle.endsWith(".app") ? { kind: "bundle", path: bundle } : { kind: "none" }; }
  if (LINUX && process.env.APPIMAGE) return { kind: "appimage", path: process.env.APPIMAGE };
  return { kind: "package" };
}

function plan() {
  const data = [
    { path: app.getPath("userData"), label: "Settings, threads, sign-ins Zero saved, API keys and logs" },
    { path: path.join(app.getPath("appData"), "@zero", "desktop"), label: "Data from older versions" },
    { path: path.join(home, ".zero"), label: "Apps, bots, attachments, screenshots and memory" },
    { path: updaterCache(), label: "Downloaded updates" },
  ];
  const files = [
    { path: path.join(app.getPath("documents"), "Zero"), label: "Files from chats" },
    { path: path.join(app.getPath("documents"), "Zero Bots"), label: "Bot workspaces" },
  ];
  // Never a top-level folder: whatever goes wrong in a path, home, Documents or AppData itself is never deleted.
  const roots = new Set([home, app.getPath("documents"), app.getPath("appData"), app.getPath("desktop"), path.parse(home).root, process.env.LOCALAPPDATA].filter(Boolean).map((r) => path.resolve(r).toLowerCase()));
  const safe = (p) => { const r = path.resolve(p); return !roots.has(r.toLowerCase()) && r.split(/[\\/]+/).filter(Boolean).length >= 3; };
  const seen = new Set();
  const keep = (l) => l.filter((x) => x.path && safe(x.path) && !seen.has(x.path) && seen.add(x.path) && exists(x.path));
  const target = appTarget();
  return {
    data: keep(data), files: keep(files), app: target.kind,
    dev: target.kind === "dev",
    manual: target.kind === "package" ? "Zero's data will be removed. To remove the app itself, run: sudo apt remove zero-code" : target.kind === "none" ? "Zero's data will be removed. Delete the app itself from where you keep it." : null,
  };
}

/** The detached cleanup script, for this platform. */
function script(pid, paths, target) {
  if (WIN) {
    const q = (p) => `'${p.replace(/'/g, "''")}'`;
    return {
      cmd: "powershell.exe",
      args: ["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-Command", [
        `try { Wait-Process -Id ${pid} -Timeout 60 -ErrorAction SilentlyContinue } catch {}`,
        "Start-Sleep -Milliseconds 800",
        ...paths.map((p) => `Remove-Item -LiteralPath ${q(p)} -Recurse -Force -ErrorAction SilentlyContinue`),
        // The NSIS uninstaller removes the program, its shortcuts and its registry entry; /S runs it silently.
        target.kind === "nsis" ? `Start-Process -FilePath ${q(target.path)} -ArgumentList '/S' -Wait; Start-Sleep -Seconds 2; Remove-Item -LiteralPath ${q(target.dir)} -Recurse -Force -ErrorAction SilentlyContinue` : "",
        target.kind === "folder" ? `Remove-Item -LiteralPath ${q(target.path)} -Recurse -Force -ErrorAction SilentlyContinue` : "",
      ].filter(Boolean).join("; ")],
    };
  }
  const q = (p) => `'${p.replace(/'/g, "'\\''")}'`;
  const gone = ["bundle", "appimage"].includes(target.kind) ? [target.path] : [];
  return {
    cmd: "/bin/sh",
    args: ["-c", `while kill -0 ${pid} 2>/dev/null; do sleep 0.3; done; sleep 0.5; rm -rf ${[...paths, ...gone].map(q).join(" ")}`],
  };
}

/** Bots' Linux accounts inside WSL belong to Zero too; remove them while Zero can still talk to WSL. */
async function removeBots() {
  if (!WIN) return;
  let ids = [];
  try { ids = Object.keys(JSON.parse(fs.readFileSync(path.join(home, ".zero", "sandboxes.json"), "utf8"))); } catch { return; }
  if (!ids.length) return;
  const sandbox = require("./sandbox.cjs");
  await Promise.race([Promise.all(ids.map((id) => sandbox.remove(id).catch(() => {}))), new Promise((r) => setTimeout(r, 20000))]);
}

async function run({ files = false } = {}) {
  const p = plan();
  const paths = [...p.data, ...(files ? p.files : [])].map((x) => x.path);
  if (p.dev) return { ok: true, dryRun: true, paths };
  await removeBots();
  try { await require("./system.cjs").cleanup(); } catch { /* best effort */ }
  const s = script(process.pid, paths, appTarget());
  const child = spawn(s.cmd, s.args, { detached: true, stdio: "ignore", windowsHide: true, cwd: os.tmpdir() });
  child.unref();
  setTimeout(() => app.exit(0), 300);
  return { ok: true, paths };
}

module.exports = { plan, run };
