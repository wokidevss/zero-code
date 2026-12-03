// Agent browser: drives the webview in Zero's side panel, so the user watches every step.
// Clicks and typing are real input events at the element's position (not synthetic el.click()),
// with a visible cursor and highlight. Human-verification checks are never solved here: the agent
// is told to hand them to the user.
const { webContents } = require("electron");

let wcId = null;
const waiters = new Set();
const pageLog = { console: [], network: [] };
const watched = new WeakSet();
function watch(wc) {
  if (!wc || watched.has(wc)) return;
  watched.add(wc);
  wc.on("did-start-navigation", (_e, _url, inPage, isMain) => { if (isMain && !inPage) { pageLog.console = []; pageLog.network = []; } });
  wc.on("console-message", (...args) => {
    const e = args[0]; const level = e?.level ?? args[1]; const message = e?.message ?? args[2]; const line = e?.lineNumber ?? args[3]; const src = e?.sourceId ?? args[4];
    const lv = typeof level === "number" ? ["log", "warning", "error", "error"][level] ?? "log" : String(level);
    if (lv === "warning" || lv === "error") pageLog.console.push({ level: lv, message: String(message).slice(0, 400), at: src ? `${String(src).split("/").pop()}:${line}` : undefined });
    if (pageLog.console.length > 60) pageLog.console.shift();
  });
  wc.on("did-fail-load", (_e, code, desc, url, isMain) => { pageLog.network.push({ url, error: desc, code, main: isMain }); });
  try {
    wc.session.webRequest.onCompleted({ urls: ["*://*/*"] }, (d) => { if (d.webContentsId === wc.id && d.statusCode >= 400) { pageLog.network.push({ url: d.url.slice(0, 200), status: d.statusCode }); if (pageLog.network.length > 60) pageLog.network.shift(); } });
  } catch { /* session hooks unavailable */ }
}
function register(id) { wcId = id; watch(current()); for (const w of waiters) w(); waiters.clear(); }
const current = () => { const wc = wcId != null ? webContents.fromId(wcId) : null; return wc && !wc.isDestroyed() ? wc : null; };

async function ensure(request) {
  if (current()) return current();
  await request("browser_show", {});
  await new Promise((resolve, reject) => { const t = setTimeout(() => { waiters.delete(done); reject(new Error("The browser panel didn't open. Open a thread in Zero and try again.")); }, 10000); const done = () => { clearTimeout(t); resolve(); }; waiters.add(done); });
  return current();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = (wc, ms = 8000) => new Promise((resolve) => {
  if (!wc.isLoading()) { setTimeout(resolve, 300); return; }
  const t = setTimeout(resolve, ms);
  wc.once("did-stop-loading", () => { clearTimeout(t); setTimeout(resolve, 350); });
});

// Numbers every visible interactive element, reports scroll progress and human-verification walls.
const READ = `(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0" && r.bottom > -innerHeight && r.top < innerHeight * 2.5; };
  document.querySelectorAll("[data-zero-ref]").forEach((e) => e.removeAttribute("data-zero-ref"));
  const els = [...document.querySelectorAll("a[href], button, input:not([type=hidden]), textarea, select, [role=button], [role=link], [role=tab], [role=menuitem], [role=checkbox], [role=option], [contenteditable=true], summary, [onclick]")].filter(vis).slice(0, 220);
  const refs = els.map((e, i) => {
    e.setAttribute("data-zero-ref", String(i + 1));
    const tag = e.tagName.toLowerCase();
    const label = (e.getAttribute("aria-label") || e.innerText || e.value || e.placeholder || e.title || e.name || e.alt || "").replace(/\\s+/g, " ").trim().slice(0, 80);
    const kind = tag === "a" ? "link" : tag === "input" ? "input:" + (e.type || "text") : tag === "select" ? "select[" + [...e.options].slice(0, 6).map((o) => o.text.trim()).join("|") + "]" : (e.getAttribute("role") || tag);
    const inView = (() => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })();
    return "[" + (i + 1) + "] " + kind + (label ? " \\"" + label + "\\"" : "") + (e.checked ? " (checked)" : "") + (e.disabled ? " (disabled)" : "") + (tag === "a" ? " -> " + e.href.slice(0, 120) : "") + (inView ? "" : " (offscreen)");
  });
  const frames = [...document.querySelectorAll("iframe")].map((f) => f.src || "").join(" ");
  const body = document.body?.innerText || "";
  const captcha = /recaptcha|hcaptcha|challenges\\.cloudflare|turnstile|arkoselabs|funcaptcha/i.test(frames) || /verify (that )?you are (a )?human|are you a robot|press (and|&) hold|unusual traffic|complete the security check/i.test(body.slice(0, 4000));
  return { url: location.href, title: document.title, scroll: Math.round(scrollY) + "/" + Math.max(0, document.documentElement.scrollHeight - innerHeight) + "px", text: body.replace(/\\n{3,}/g, "\\n\\n").slice(0, 9000), elements: refs.join("\\n"), captcha };
})()`;

// Checks a person would make looking at the page: overflow, broken media, tiny targets, contrast, labels, type and colour.
const AUDIT = `(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const label = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (e.classList[0] ? "." + e.classList[0] : "") + ((e.innerText || e.alt || "").trim() ? ' "' + (e.innerText || e.alt).trim().slice(0, 30) + '"' : "");
  const lum = (c) => { const m = c.match(/[\\d.]+/g); if (!m) return 1; const [r, g, b] = m.map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (c && !/rgba\\(0, 0, 0, 0\\)|transparent/.test(c)) return c; } return "rgb(255, 255, 255)"; };
  const issues = [];
  const over = document.documentElement.scrollWidth - innerWidth;
  if (over > 1) { const wide = [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map(label); issues.push({ kind: "horizontal overflow", detail: over + "px wider than the viewport", elements: wide }); }
  const imgs = [...document.images].filter((i) => i.complete && !i.naturalWidth); if (imgs.length) issues.push({ kind: "broken images", elements: imgs.slice(0, 5).map((i) => i.src.slice(0, 100)) });
  const noAlt = [...document.images].filter((i) => !i.hasAttribute("alt")); if (noAlt.length) issues.push({ kind: "images without alt", count: noAlt.length });
  const taps = [...document.querySelectorAll("a, button, input, select, [role=button]")].filter(vis).filter((e) => { const r = e.getBoundingClientRect(); return r.height < 32 || r.width < 32; });
  if (innerWidth < 700 && taps.length) issues.push({ kind: "small tap targets on a phone", elements: taps.slice(0, 5).map(label) });
  const texts = [...document.querySelectorAll("p, span, a, li, h1, h2, h3, h4, button, label, td")].filter(vis).filter((e) => e.childElementCount === 0 && (e.innerText || "").trim().length > 1).slice(0, 400);
  const low = texts.filter((e) => { const a = lum(getComputedStyle(e).color), b = lum(bgOf(e)); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); const big = parseFloat(getComputedStyle(e).fontSize) >= 24; return ratio < (big ? 3 : 4.5); });
  if (low.length) issues.push({ kind: "low contrast text", count: low.length, elements: low.slice(0, 5).map(label) });
  const unlabeled = [...document.querySelectorAll("input:not([type=hidden]), select, textarea")].filter((e) => !e.labels?.length && !e.getAttribute("aria-label") && !e.getAttribute("placeholder"));
  if (unlabeled.length) issues.push({ kind: "form fields without labels", count: unlabeled.length });
  const iconBtns = [...document.querySelectorAll("button, a")].filter(vis).filter((e) => !(e.innerText || "").trim() && !e.getAttribute("aria-label") && !e.title);
  if (iconBtns.length) issues.push({ kind: "icon buttons without an accessible name", count: iconBtns.length });
  const fonts = new Set(texts.map((e) => getComputedStyle(e).fontFamily.split(",")[0].replace(/["']/g, "").trim()));
  const sizes = new Set(texts.map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize))));
  const colors = new Set(texts.map((e) => getComputedStyle(e).color));
  const radii = new Set([...document.querySelectorAll("button, a, input, [class]")].filter(vis).slice(0, 300).map((e) => getComputedStyle(e).borderTopLeftRadius).filter((r) => r !== "0px"));
  const grads = [...document.querySelectorAll("body *")].filter((e) => /gradient/.test(getComputedStyle(e).backgroundImage)).length;
  const headings = [...document.querySelectorAll("h1, h2, h3")].filter(vis).map((h) => h.tagName.toLowerCase() + ": " + h.innerText.trim().slice(0, 60));
  return { url: location.href, viewport: innerWidth + "x" + innerHeight, pageHeight: document.documentElement.scrollHeight, issues, system: { fonts: [...fonts].slice(0, 6), fontSizes: [...sizes].sort((a, b) => a - b), textColors: colors.size, radii: [...radii].slice(0, 8), gradients: grads }, outline: headings.slice(0, 20) };
})()`;

const STYLES = (sel) => `(() => { const e = ${sel}; if (!e) return null; const s = getComputedStyle(e), r = e.getBoundingClientRect(); const pick = ["font-family","font-size","font-weight","line-height","letter-spacing","color","background-color","background-image","border","border-radius","box-shadow","padding","margin","display","gap","width","height","opacity","transition"]; return { element: e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\\s+/).slice(0, 3).join(".") : ""), box: { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }, styles: Object.fromEntries(pick.map((p) => [p, s.getPropertyValue(p)]).filter(([, v]) => v && v !== "none" && v !== "normal" && v !== "0px")) }; })()`;

// A visible cursor that glides to the target, and a ring around what is being used.
const POINTER = (x, y) => `(() => {
  let c = document.getElementById("__zero_cursor");
  if (!c) { c = document.createElement("div"); c.id = "__zero_cursor"; c.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;width:18px;height:18px;margin:-3px 0 0 -3px;transition:transform .35s cubic-bezier(.2,.8,.2,1);transform:translate(" + (innerWidth/2) + "px," + (innerHeight/2) + "px)"; c.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M4 3l7 17 2.5-7L20.5 10.5z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'; document.documentElement.appendChild(c); }
  c.style.transform = "translate(${x}px, ${y}px)";
  return true;
})()`;
const RING = (sel) => `(() => { const e = ${sel}; if (!e) return false; const r = e.getBoundingClientRect(); const d = document.createElement("div"); d.style.cssText = "position:fixed;z-index:2147483646;pointer-events:none;border-radius:8px;box-shadow:0 0 0 2px #1f6bff,0 0 0 6px rgba(31,107,255,.18);transition:opacity .4s;left:" + (r.left - 3) + "px;top:" + (r.top - 3) + "px;width:" + (r.width + 6) + "px;height:" + (r.height + 6) + "px"; document.documentElement.appendChild(d); setTimeout(() => { d.style.opacity = "0"; setTimeout(() => d.remove(), 400); }, 650); return true; })()`;

const KEY = { enter: "Enter", return: "Enter", tab: "Tab", escape: "Escape", esc: "Escape", backspace: "Backspace", delete: "Delete", up: "Up", down: "Down", left: "Left", right: "Right", home: "Home", end: "End", pageup: "PageUp", pagedown: "PageDown", space: "Space" };

async function act(a, request) {
  const wc = await ensure(request);
  if (!wc) throw new Error("No browser available.");
  const js = (code) => wc.executeJavaScript(code, true);
  const byRef = (ref) => `document.querySelector('[data-zero-ref="${Number(ref)}"]')`;
  const target = a.ref != null ? byRef(a.ref) : a.text ? `(() => { const t = ${JSON.stringify(String(a.text).toLowerCase())}; return [...document.querySelectorAll("a, button, [role=button], [role=link], [role=tab], [role=menuitem], input[type=submit], input[type=button], summary, label")].find((x) => (x.innerText || x.value || x.getAttribute("aria-label") || "").toLowerCase().includes(t)); })()` : null;
  // Scroll the element into view, then return its centre in page coordinates.
  const locate = async (sel) => js(`(() => { const e = ${sel}; if (!e) return null; e.scrollIntoView({ block: "center", inline: "center", behavior: "instant" }); const r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
  const read = async (extra = {}) => {
    const r = await js(READ);
    if (r.captcha) {
      request("browser_captcha", { url: r.url }).catch(() => {});
      return { ...r, ...extra, captcha: true, note: "A human-verification check (CAPTCHA) is showing. Do not try to solve or bypass it. Ask the user with ask_user to complete it in the browser panel, wait for their reply, then call read again." };
    }
    return { ...r, ...extra };
  };
  const click = async (sel, opts = {}) => {
    const p = await locate(sel);
    if (!p) throw new Error("Element not found. Call read again for fresh refs.");
    await js(POINTER(p.x, p.y)); await js(RING(sel)); await sleep(380);
    const button = opts.right ? "right" : "left";
    wc.sendInputEvent({ type: "mouseMove", x: p.x, y: p.y });
    wc.sendInputEvent({ type: "mouseDown", x: p.x, y: p.y, button, clickCount: opts.double ? 2 : 1 });
    wc.sendInputEvent({ type: "mouseUp", x: p.x, y: p.y, button, clickCount: opts.double ? 2 : 1 });
    return p;
  };

  switch (a.action) {
    case "open": {
      let url = String(a.url || "").trim();
      if (!/^https?:\/\//i.test(url)) url = (/^localhost|^\d+\.\d+/.test(url) ? "http://" : "https://") + url;
      await wc.loadURL(url).catch(() => { /* navigation errors surface in read */ });
      await settle(wc);
      return read();
    }
    case "read": return read();
    case "click": case "double_click": case "right_click": {
      if (!target) throw new Error("Give a ref (from read) or the visible text to click.");
      await click(target, { double: a.action === "double_click", right: a.action === "right_click" });
      await sleep(250); await settle(wc, 6000);
      return read();
    }
    case "hover": {
      const p = await locate(target);
      if (!p) throw new Error("Element not found.");
      await js(POINTER(p.x, p.y)); wc.sendInputEvent({ type: "mouseMove", x: p.x, y: p.y }); await sleep(500);
      return read();
    }
    case "type": {
      if (a.ref == null) throw new Error("type needs the ref of a field from read.");
      await click(byRef(a.ref));
      if (a.clear !== false) await js(`(() => { const e = ${byRef(a.ref)}; if (!e) return; if (e.isContentEditable) e.textContent = ""; else if ("value" in e) { const set = Object.getOwnPropertyDescriptor(e.__proto__, "value")?.set; set ? set.call(e, "") : (e.value = ""); e.dispatchEvent(new Event("input", { bubbles: true })); } })()`);
      // Real key input so sites that listen to keystrokes behave.
      wc.insertText(String(a.text ?? ""));
      if (a.submit) { await sleep(120); wc.sendInputEvent({ type: "keyDown", keyCode: "Enter" }); wc.sendInputEvent({ type: "char", keyCode: "\r" }); wc.sendInputEvent({ type: "keyUp", keyCode: "Enter" }); await settle(wc, 7000); }
      return read();
    }
    case "press": {
      const parts = String(a.keys || "").split("+").map((x) => x.trim()).filter(Boolean);
      const mods = parts.slice(0, -1).map((m) => ({ ctrl: "control", control: "control", cmd: "meta", meta: "meta", alt: "alt", shift: "shift" }[m.toLowerCase()])).filter(Boolean);
      const k = parts[parts.length - 1] || ""; const keyCode = KEY[k.toLowerCase()] || (k.length === 1 ? k : k);
      wc.sendInputEvent({ type: "keyDown", keyCode, modifiers: mods });
      if (keyCode.length === 1 && !mods.length) wc.sendInputEvent({ type: "char", keyCode, modifiers: mods });
      wc.sendInputEvent({ type: "keyUp", keyCode, modifiers: mods });
      await sleep(200); await settle(wc, 5000);
      return read();
    }
    case "select": {
      const ok = await js(`(() => { const e = ${byRef(a.ref)}; if (!e || e.tagName !== "SELECT") return false; const v = ${JSON.stringify(String(a.value ?? ""))}.toLowerCase(); const o = [...e.options].find((x) => x.value.toLowerCase() === v || x.text.trim().toLowerCase() === v) || [...e.options].find((x) => x.text.toLowerCase().includes(v)); if (!o) return false; e.value = o.value; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); return true; })()`);
      if (!ok) throw new Error("No matching option. Check the options listed by read.");
      await js(RING(byRef(a.ref)));
      return read();
    }
    case "scroll": {
      if (a.ref != null) await locate(byRef(a.ref));
      else { const dy = (a.direction === "up" ? -1 : 1) * Math.round((Number(a.amount) || 0.85) * 900); wc.sendInputEvent({ type: "mouseWheel", x: 400, y: 400, deltaX: 0, deltaY: -dy }); await sleep(450); }
      return read();
    }
    case "wait": {
      const until = Date.now() + Math.min(20, Number(a.seconds ?? 2)) * 1000;
      if (a.text) { while (Date.now() < until) { if (await js(`document.body.innerText.toLowerCase().includes(${JSON.stringify(String(a.text).toLowerCase())})`)) break; await sleep(400); } }
      else await sleep(until - Date.now());
      return read();
    }
    case "find": {
      const q = String(a.text || "").toLowerCase();
      const r = await read();
      return { url: r.url, matches: r.elements.split("\n").filter((l) => l.toLowerCase().includes(q)).slice(0, 30), textHits: r.text.split("\n").filter((l) => l.toLowerCase().includes(q)).slice(0, 20) };
    }
    case "extract": {
      return js(`(() => {
        const tables = [...document.querySelectorAll("table")].slice(0, 8).map((t) => [...t.rows].slice(0, 200).map((r) => [...r.cells].map((c) => c.innerText.trim().replace(/\\s+/g, " "))));
        const links = [...document.querySelectorAll("a[href]")].slice(0, 300).map((a) => ({ text: a.innerText.trim().replace(/\\s+/g, " ").slice(0, 100), href: a.href })).filter((l) => l.text);
        const meta = Object.fromEntries([...document.querySelectorAll("meta[property^='og:'], meta[name='description']")].map((m) => [m.getAttribute("property") || m.getAttribute("name"), m.content]));
        const jsonld = [...document.querySelectorAll('script[type="application/ld+json"]')].slice(0, 5).map((s) => { try { return JSON.parse(s.textContent); } catch { return null; } }).filter(Boolean);
        return { url: location.href, title: document.title, tables, links, meta, structured: jsonld };
      })()`);
    }
    case "back": if (wc.navigationHistory?.canGoBack()) wc.navigationHistory.goBack(); await settle(wc); return read();
    case "forward": if (wc.navigationHistory?.canGoForward()) wc.navigationHistory.goForward(); await settle(wc); return read();
    case "reload": wc.reload(); await settle(wc); return read();
    case "audit": {
      const r = await js(AUDIT);
      return { ...r, console: pageLog.console.slice(-15), failedRequests: pageLog.network.slice(-15) };
    }
    case "console": return { console: pageLog.console.slice(-40), failedRequests: pageLog.network.slice(-40) };
    case "styles": {
      if (!target) throw new Error("Give a ref (from read) or text to inspect.");
      const r = await js(STYLES(target));
      if (!r) throw new Error("Element not found.");
      return r;
    }
    case "screenshot": {
      if (a.full || a.ref != null) {
        const dbg = wc.debugger;
        try { if (!dbg.isAttached()) dbg.attach("1.3"); } catch { /* devtools open */ }
        let clip;
        if (a.ref != null) {
          const box = await js(`(() => { const e = ${byRef(a.ref)}; if (!e) return null; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; })()`);
          if (!box) throw new Error("Element not found. Call read again for fresh refs.");
          clip = { x: Math.max(0, box.x - 8), y: Math.max(0, box.y - 8), width: box.width + 16, height: box.height + 16, scale: 1 };
        } else {
          const m = await dbg.sendCommand("Page.getLayoutMetrics");
          const size = m.cssContentSize || m.contentSize;
          clip = { x: 0, y: 0, width: Math.min(size.width, 2400), height: Math.min(size.height, 9000), scale: 1 };
        }
        const shot = await dbg.sendCommand("Page.captureScreenshot", { format: "jpeg", quality: 72, captureBeyondViewport: true, clip });
        return { image: shot.data, mime: "image/jpeg", url: wc.getURL(), note: a.full ? "Full page, top to bottom" : `Element ${a.ref}` };
      }
      // Optional numbered markers over interactive elements, so the image and refs line up.
      if (a.marks) { await js(READ); await js(`(() => { document.querySelectorAll(".__zero_mark").forEach((m) => m.remove()); document.querySelectorAll("[data-zero-ref]").forEach((e) => { const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const m = document.createElement("div"); m.className = "__zero_mark"; m.textContent = e.getAttribute("data-zero-ref"); m.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;font:600 10px/14px system-ui;padding:0 3px;border-radius:3px;background:#1f6bff;color:#fff;left:" + Math.max(0, r.left) + "px;top:" + Math.max(0, r.top - 14) + "px"; document.documentElement.appendChild(m); }); })()`); }
      const img = await wc.capturePage();
      if (a.marks) await js(`document.querySelectorAll(".__zero_mark").forEach((m) => m.remove())`);
      const small = img.getSize().width > 1280 ? img.resize({ width: 1280 }) : img;
      return { image: small.toJPEG(75).toString("base64"), mime: "image/jpeg", url: wc.getURL() };
    }
    case "device": {
      // Switch the panel to a phone, tablet or desktop viewport (real emulation), then report the page.
      const device = ["mobile", "tablet", "desktop"].includes(a.device) ? a.device : "desktop";
      await request("browser_device", { device });
      await sleep(500); await settle(wc);
      const r = await read({ device });
      const overflow = await js("Math.max(0, document.documentElement.scrollWidth - innerWidth)").catch(() => 0);
      return { ...r, device, viewport: await js("innerWidth + 'x' + innerHeight").catch(() => ""), horizontalOverflow: overflow ? overflow + "px wider than the screen" : "none" };
    }
    default: throw new Error(`Unknown browser action ${a.action}`);
  }
}

// Real device emulation: a phone or tablet viewport, touch, its pixel ratio and user agent.
const DEVICES = {
  mobile: { w: 390, h: 844, dpr: 3, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  tablet: { w: 820, h: 1180, dpr: 2, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
};
let defaultUA = null;
async function emulate(id, device, fit = {}) {
  const wc = id != null ? webContents.fromId(id) : current();
  if (!wc || wc.isDestroyed()) return false;
  if (defaultUA == null) defaultUA = wc.getUserAgent();
  const d = DEVICES[device];
  let changed = false;
  const dbg = wc.debugger;
  try { if (!dbg.isAttached()) dbg.attach("1.3"); } catch { /* devtools open */ }
  const cdp = (m, p) => (dbg.isAttached() ? dbg.sendCommand(m, p).catch(() => {}) : Promise.resolve());
  if (d) {
    const scale = Math.min(1, Math.max(0.3, Number(fit.scale) || 1));
    const height = Math.round(Number(fit.height) || d.h);
    await cdp("Emulation.setDeviceMetricsOverride", { width: d.w, height, deviceScaleFactor: d.dpr, mobile: true, scale, screenWidth: d.w, screenHeight: d.h });
    await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await cdp("Emulation.setEmitTouchEventsForMouse", { enabled: true, configuration: "mobile" });
    if (wc.getUserAgent() !== d.ua) { wc.setUserAgent(d.ua); changed = true; }
  } else {
    await cdp("Emulation.clearDeviceMetricsOverride", {});
    await cdp("Emulation.setTouchEmulationEnabled", { enabled: false });
    await cdp("Emulation.setEmitTouchEventsForMouse", { enabled: false });
    if (wc.getUserAgent() !== defaultUA) { wc.setUserAgent(defaultUA); changed = true; }
  }
  const u = wc.getURL();
  if (changed && u && !u.startsWith("about:")) wc.reload();
  return true;
}

module.exports = { register, act, emulate };
