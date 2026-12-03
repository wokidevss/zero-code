// app_check: open a running app in a hidden window, the way a person would first look at it.
// Returns console errors, failed requests, the design/QA audit and screenshots at desktop and phone size.
const { BrowserWindow } = require("electron");

async function check(url) {
  const win = new BrowserWindow({ show: false, width: 1280, height: 800, webPreferences: { offscreen: false, sandbox: true, partition: "zero-appcheck" } });
  const consoleLog = [], failed = [];
  win.webContents.on("console-message", (...args) => {
    const e = args[0]; const level = e?.level ?? args[1]; const message = e?.message ?? args[2];
    const lv = typeof level === "number" ? ["log", "warning", "error", "error"][level] ?? "log" : String(level);
    if (lv === "warning" || lv === "error") consoleLog.push({ level: lv, message: String(message).slice(0, 300) });
  });
  win.webContents.session.webRequest.onCompleted({ urls: ["*://*/*"] }, (d) => { if (d.webContentsId === win.webContents.id && d.statusCode >= 400) failed.push({ url: d.url.slice(0, 160), status: d.statusCode }); });
  win.webContents.on("did-fail-load", (_e, code, desc, u) => failed.push({ url: u, error: desc, code }));
  const settle = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    await win.loadURL(url).catch(() => {});
    await settle(1800);
    const src = require("node:fs").readFileSync(require("node:path").join(__dirname, "browser.cjs"), "utf8");
    const AUDIT = eval(/const AUDIT = (`[\s\S]*?`);\n/.exec(src)[1]); // eslint-disable-line no-eval
    const desktop = await win.webContents.executeJavaScript(AUDIT, true).catch((e) => ({ error: String(e.message || e) }));
    const shotD = (await win.webContents.capturePage()).resize({ width: 1100 }).toJPEG(72).toString("base64");
    win.setContentSize(390, 844);
    await settle(900);
    const mobile = await win.webContents.executeJavaScript(AUDIT, true).catch(() => null);
    const shotM = (await win.webContents.capturePage()).toJPEG(72).toString("base64");
    const errors = consoleLog.filter((c) => c.level === "error");
    return {
      url,
      verdict: errors.length || failed.length || desktop?.issues?.length || mobile?.issues?.length ? "needs fixes" : "clean",
      consoleErrors: errors.slice(0, 15), warnings: consoleLog.filter((c) => c.level === "warning").slice(0, 8), failedRequests: failed.slice(0, 15),
      desktop: { issues: desktop?.issues, system: desktop?.system, outline: desktop?.outline },
      mobile: { issues: mobile?.issues },
      images: [{ data: shotD, mime: "image/jpeg", label: "desktop 1280px" }, { data: shotM, mime: "image/jpeg", label: "phone 390px" }],
    };
  } finally { win.destroy(); }
}

module.exports = { check };
