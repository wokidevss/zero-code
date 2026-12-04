// How Zero fits into the computer: start at sign-in, shortcuts, the app menu entry, and "Open with Zero Code"
// on folders. Each option reads the real state (the shortcut file, the login item, the registry key), so the
// switches in Settings always match what's actually there, including what the installer created.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { execFile } = require("node:child_process");
const { app, shell } = require("electron");

const WIN = process.platform === "win32", MAC = process.platform === "darwin", LINUX = process.platform === "linux";
const DEV = !app.isPackaged;
const NAME = DEV ? "Zero Code (dev)" : "Zero Code";
// Windows takes the taskbar icon from the Start Menu shortcut carrying this id. Dev runs get their own id, so a
// dev shortcut (pointing at electron.exe) can never be the one Windows picks for the installed app.
const APP_ID = DEV ? "dev.zerocode.desktop.dev" : "dev.zerocode.desktop";
const OUR_IDS = ["dev.zerocode.desktop", "dev.zerocode.desktop.dev"];
const MINIMIZED = "--minimized";

/** The command that starts Zero: the installed app, or electron.exe plus the app folder in dev. */
const exe = () => (LINUX && process.env.APPIMAGE) || process.execPath;
const devArgs = () => (DEV ? [app.getAppPath()] : []);
const quoted = (args) => args.map((a) => `"${a}"`).join(" ");
const iconPath = () => path.join(__dirname, WIN ? "icon.ico" : "icon.png");

const prefsFile = () => path.join(app.getPath("userData"), "system.json");
const readPrefs = () => { try { return JSON.parse(fs.readFileSync(prefsFile(), "utf8")); } catch { return {}; } };
const writePrefs = (p) => { try { fs.writeFileSync(prefsFile(), JSON.stringify({ ...readPrefs(), ...p }, null, 2)); } catch { /* read-only profile */ } };

/* ---------------- Windows shortcuts ---------------- */
const startMenuLnk = () => path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", `${NAME}.lnk`);
const desktopLnk = () => path.join(app.getPath("desktop"), `${NAME}.lnk`);
function writeLnk(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  return shell.writeShortcutLink(file, fs.existsSync(file) ? "replace" : "create", { target: exe(), args: quoted(devArgs()), appUserModelId: APP_ID, icon: DEV ? iconPath() : exe(), iconIndex: 0, description: "Zero Code", cwd: path.dirname(exe()) });
}
const rm = (f) => { try { fs.unlinkSync(f); } catch { /* already gone */ } };

/* ---------------- Linux .desktop entries ---------------- */
const desktopEntry = (extra = "") => `[Desktop Entry]
Type=Application
Name=${NAME}
Comment=One desktop app for the coding agents you already pay for
Exec="${exe()}" ${quoted(devArgs())} ${extra}%U
Icon=${iconPath()}
Terminal=false
Categories=Development;
StartupWMClass=Zero Code
`;
const appsEntry = () => path.join(os.homedir(), ".local", "share", "applications", "zero-code.desktop");
const autostartEntry = () => path.join(os.homedir(), ".config", "autostart", "zero-code.desktop");
const linuxDesktopEntry = () => path.join(app.getPath("desktop"), "zero-code.desktop");
function writeEntry(file, extra) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, desktopEntry(extra), { mode: 0o755 }); }

/* ---------------- Windows Explorer: "Open with Zero Code" on folders ---------------- */
const REG_KEYS = ["HKCU\\Software\\Classes\\Directory\\shell\\ZeroCode", "HKCU\\Software\\Classes\\Directory\\Background\\shell\\ZeroCode"];
const reg = (args) => new Promise((res) => execFile("reg.exe", args, { windowsHide: true }, (e, out) => res(e ? null : String(out))));
async function folderMenuOn() { return Boolean(await reg(["query", REG_KEYS[0]])); }
async function setFolderMenu(on) {
  for (const [i, key] of REG_KEYS.entries()) {
    if (!on) { await reg(["delete", key, "/f"]); continue; }
    const target = i === 0 ? "%1" : "%V"; // the folder clicked, or the folder whose background was clicked
    await reg(["add", key, "/ve", "/d", "Open with Zero Code", "/f"]);
    await reg(["add", key, "/v", "Icon", "/d", DEV ? iconPath() : exe(), "/f"]);
    await reg(["add", `${key}\\command`, "/ve", "/d", `"${exe()}" ${quoted(devArgs())} "${target}"`.replace(/\s+/g, " "), "/f"]);
  }
}

/* ---------------- start at sign-in ---------------- */
function setLogin(on, minimized) {
  if (LINUX) { if (on) writeEntry(autostartEntry(), minimized ? `${MINIMIZED} ` : ""); else rm(autostartEntry()); return; }
  // Windows keys the login item by path + args, so clear the other variant before writing this one.
  if (WIN) app.setLoginItemSettings({ openAtLogin: false, path: exe(), args: [...devArgs(), minimized ? "" : MINIMIZED].filter(Boolean) });
  app.setLoginItemSettings({ openAtLogin: on, openAsHidden: MAC && minimized, path: exe(), args: [...devArgs(), ...(minimized ? [MINIMIZED] : [])] });
}

/** Everything the System settings show, read from the computer itself. */
async function state() {
  const p = readPrefs();
  const minimized = p.loginMinimized !== false;
  const login = LINUX ? fs.existsSync(autostartEntry()) : app.getLoginItemSettings(WIN ? { path: exe(), args: [...devArgs(), ...(minimized ? [MINIMIZED] : [])] } : {}).openAtLogin;
  return {
    platform: process.platform, dev: DEV,
    login, loginMinimized: minimized,
    desktopShortcut: WIN ? fs.existsSync(desktopLnk()) : LINUX ? fs.existsSync(linuxDesktopEntry()) : null,
    menuEntry: WIN ? fs.existsSync(startMenuLnk()) : LINUX ? fs.existsSync(appsEntry()) : null,
    folderMenu: WIN ? await folderMenuOn() : null,
    inApplications: MAC ? app.isInApplicationsFolder() : null,
  };
}

async function set(key, on) {
  const p = readPrefs();
  switch (key) {
    case "login": setLogin(on, p.loginMinimized !== false); break;
    case "loginMinimized": { const was = (await state()).login; writePrefs({ loginMinimized: on }); if (was) setLogin(true, on); break; }
    case "desktopShortcut": if (WIN) { if (on) writeLnk(desktopLnk()); else rm(desktopLnk()); } else if (LINUX) { if (on) writeEntry(linuxDesktopEntry()); else rm(linuxDesktopEntry()); } break;
    case "menuEntry": writePrefs({ menuEntry: on }); if (WIN) { if (on) writeLnk(startMenuLnk()); else rm(startMenuLnk()); } else if (LINUX) { if (on) writeEntry(appsEntry()); else rm(appsEntry()); } break;
    case "folderMenu": if (WIN) await setFolderMenu(on); break;
    case "moveToApplications": if (MAC && !app.isInApplicationsFolder()) { try { app.moveToApplicationsFolder(); } catch (e) { return { error: e.message }; } } break;
    default: return { error: "Unknown option" };
  }
  return state();
}

/** Keeps the taskbar icon Zero's own. Windows picks the icon from a Start Menu shortcut with our app id, so:
 *  remove our-id shortcuts that would show the wrong icon (target gone, or bare electron.exe with no icon), and make
 *  sure our own entry exists and points at this copy, unless the user turned the menu entry off. */
function ensureShortcut() {
  if (!WIN) return;
  const read = (f) => { try { return shell.readShortcutLink(f); } catch { return null; } };
  try {
    const dir = path.dirname(startMenuLnk());
    for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
      if (!name.toLowerCase().endsWith(".lnk")) continue;
      const file = path.join(dir, name), l = read(file);
      if (!l || !OUR_IDS.includes(l.appUserModelId) || file === startMenuLnk()) continue;
      const gone = !l.target || !fs.existsSync(l.target);
      const bareElectron = /electron\.exe$/i.test(l.target || "") && !(l.icon && fs.existsSync(l.icon));
      const devHoldingAppId = l.appUserModelId === OUR_IDS[0] && /electron\.exe$/i.test(l.target || ""); // old dev links used the installed app's id
      if (gone || bareElectron || devHoldingAppId) rm(file);
    }
    if (readPrefs().menuEntry === false) return;
    const have = read(startMenuLnk());
    if (!have || have.target !== exe() || have.appUserModelId !== APP_ID || (have.args || "") !== quoted(devArgs()) || (DEV && have.icon !== iconPath())) writeLnk(startMenuLnk());
  } catch (e) { console.warn("shortcut:", e.message); }
}

/** A folder passed on the command line ("Open with Zero Code", or `zero-code .`), if any. */
function folderArg(argv) {
  const args = argv.slice(DEV ? 2 : 1).filter((a) => !a.startsWith("-"));
  for (const a of args) { try { if (fs.statSync(a).isDirectory() && path.resolve(a) !== path.resolve(app.getAppPath())) return path.resolve(a); } catch { /* not a path */ } }
  return null;
}
const startedMinimized = (argv) => argv.includes(MINIMIZED);

/** Uninstall: take Zero out of the computer's startup, menus and shortcuts before its files go. */
async function cleanup() {
  try { setLogin(false, false); setLogin(false, true); } catch { /* no login item */ }
  if (WIN) { await setFolderMenu(false); rm(startMenuLnk()); rm(desktopLnk()); }
  if (LINUX) { rm(appsEntry()); rm(autostartEntry()); rm(linuxDesktopEntry()); }
}

module.exports = { APP_ID, state, set, ensureShortcut, folderArg, startedMinimized, cleanup };
