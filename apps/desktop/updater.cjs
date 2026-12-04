/* Updates from GitHub Releases. electron-updater reads the latest.yml / latest-mac.yml / latest-linux.yml that
   electron-builder publishes with each release, so nothing else has to be hosted.

   Flow: check shortly after launch and every few hours → tell the window an update exists → the person presses
   Update → download (with progress) → Restart to install. A downloaded update also installs on the next quit.
   Where the app can't replace itself (unsigned macOS builds, .deb installs) the window offers the release page
   instead. Dev runs never check unless ZERO_UPDATE_FAKE=<version> is set, which simulates the whole flow. */
const { app, ipcMain, shell } = require("electron");

const RELEASES = "https://github.com/wokidevss/zero-code/releases";
const EVERY = 4 * 60 * 60 * 1000;

let win = null;
let state = { status: "idle", current: app.getVersion() };
let updater = null;
let notified = "";

const FAKE = process.env.ZERO_UPDATE_FAKE;
// macOS replaces the app only when it's code-signed, and a .deb belongs to the package manager.
const manual = process.platform === "darwin" || (process.platform === "linux" && !process.env.APPIMAGE);

function send(patch) {
  state = { ...state, ...patch };
  if (win && !win.isDestroyed()) win.webContents.send("update:state", state);
}

/** Release notes arrive as HTML (GitHub) or a list; the card shows one plain line. */
function notesOf(n) {
  const raw = Array.isArray(n) ? n.map((x) => x.note || "").join("\n") : String(n || "");
  return raw.replace(/<[^>]+>/g, "\n").split("\n").map((l) => l.replace(/^[-*#\s]+/, "").trim()).find(Boolean)?.slice(0, 160) || "";
}

function load() {
  if (updater) return updater;
  ({ autoUpdater: updater } = require("electron-updater"));
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  updater.logger = null;
  updater.on("checking-for-update", () => send({ status: "checking" }));
  updater.on("update-available", (i) => {
    send({ status: "available", version: i.version, notes: notesOf(i.releaseNotes), url: `${RELEASES}/tag/v${i.version}`, manual });
    if (notified !== i.version && win && !win.isFocused()) {
      notified = i.version;
      try { const { Notification } = require("electron"); new Notification({ title: `Zero Code ${i.version} is out`, body: "Open Zero Code to update." }).show(); } catch { /* no notifications */ }
    }
  });
  updater.on("update-not-available", () => send({ status: "latest", checkedAt: Date.now() }));
  updater.on("download-progress", (p) => send({ status: "downloading", percent: Math.round(p.percent || 0) }));
  updater.on("update-downloaded", (i) => send({ status: "ready", version: i.version, percent: 100 }));
  updater.on("error", (e) => {
    // Offline or GitHub down: go quiet and try again next round, unless the person is waiting on a download.
    const wasDownloading = state.status === "downloading";
    send({ status: wasDownloading ? "available" : state.version ? "available" : "idle", error: wasDownloading ? String(e?.message || e).slice(0, 200) : undefined });
  });
  return updater;
}

async function check() {
  if (FAKE) {
    send({ status: "checking" });
    setTimeout(() => send({ status: "available", version: FAKE, notes: "A simulated update for testing the update card.", url: RELEASES, manual }), 800);
    return state;
  }
  if (!app.isPackaged) { send({ status: "latest", checkedAt: Date.now() }); return state; }
  if (["downloading", "ready"].includes(state.status)) return state;
  try { await load().checkForUpdates(); } catch { /* reported through the error event */ }
  return state;
}

async function download() {
  if (state.manual) { shell.openExternal(state.url || RELEASES); return state; }
  send({ status: "downloading", percent: 0, error: undefined });
  if (FAKE) {
    let p = 0;
    const t = setInterval(() => { p = Math.min(100, p + 9); send({ percent: p }); if (p >= 100) { clearInterval(t); send({ status: "ready" }); } }, 250);
    return state;
  }
  try { await load().downloadUpdate(); } catch { /* reported through the error event */ }
  return state;
}

function install() {
  if (FAKE) { send({ status: "idle", version: undefined }); return; }
  if (state.status !== "ready") return;
  // Silent: the installer reuses the existing install folder, then relaunches Zero.
  setImmediate(() => load().quitAndInstall(true, true));
}

function init(window) {
  win = window;
  ipcMain.handle("update:state", () => state);
  ipcMain.handle("update:check", () => check());
  ipcMain.handle("update:download", () => download());
  ipcMain.handle("update:install", () => install());
  ipcMain.handle("update:open", () => shell.openExternal(state.url || RELEASES));
  if (!app.isPackaged && !FAKE) return;
  setTimeout(check, FAKE ? 3000 : 15000);
  setInterval(check, EVERY).unref?.();
}

/** The main window can be recreated (macOS activate); keep sending to the live one. */
function attach(window) { win = window; }

module.exports = { init, attach };
