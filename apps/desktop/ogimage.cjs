// The main image of a web page (product photos for cards that came without one).
// 1. A quick fetch through Chromium's network stack: og:image, twitter:image, JSON-LD "image", first large <img>.
// 2. If the store blocks that or renders with JavaScript, a hidden browser window loads the page and reads the
//    same tags from the live DOM, then the largest visible image. Two pages at a time, 15 s each, cached.
const cache = new Map();
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function fromHtml(html, base) {
  const meta = (p) => new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']+)`, "i").exec(html)?.[1] || new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${p}["']`, "i").exec(html)?.[1];
  let out = meta("og:image") || meta("og:image:url") || meta("og:image:secure_url") || meta("twitter:image") || meta("twitter:image:src") || "";
  if (!out) {
    for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      try { out = ldImage(JSON.parse(m[1])); if (out) break; } catch { /* bad json */ }
    }
  }
  if (!out) out = /<img[^>]+src=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["'][^>]*(?:width=["']?(?:[3-9]\d\d|\d{4}))/i.exec(html)?.[1] || "";
  try { return out ? new URL(out.replace(/&amp;/g, "&"), base).href : ""; } catch { return ""; }
}
function ldImage(x) {
  if (!x) return "";
  if (typeof x === "string") return /^https?:|^\//.test(x) ? x : "";
  if (Array.isArray(x)) { for (const y of x) { const r = ldImage(y); if (r) return r; } return ""; }
  if (x.image) return ldImage(x.image);
  if (x["@type"] === "ImageObject") return x.url || x.contentUrl || "";
  if (x["@graph"]) return ldImage(x["@graph"]);
  return "";
}
const looksLikeLogo = (u) => /logo|favicon|sprite|placeholder|default[-_]?image|blank\.|pixel\./i.test(u);

async function quick(url) {
  let f = globalThis.fetch;
  try { f = require("electron").net.fetch; } catch { /* plain node */ }
  const r = await f(url, { headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-AU,en;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(8000) });
  if (!r.ok) return "";
  const out = fromHtml((await r.text()).slice(0, 1500000), r.url || url);
  return looksLikeLogo(out) ? "" : out;
}

// Hidden browser fallback, two at a time.
let running = 0; const waiting = [];
const slot = () => new Promise((res) => { if (running < 2) { running++; res(); } else waiting.push(res); });
const release = () => { const n = waiting.shift(); if (n) n(); else running--; };
const READ = `(() => {
  const m = (p) => document.querySelector('meta[property="' + p + '"],meta[name="' + p + '"]')?.content || "";
  let u = m("og:image") || m("og:image:url") || m("twitter:image");
  if (!u) for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { const f = (x) => !x ? "" : typeof x === "string" ? x : Array.isArray(x) ? x.map(f).find(Boolean) || "" : x.image ? f(x.image) : x["@graph"] ? f(x["@graph"]) : x.url && x["@type"] === "ImageObject" ? x.url : ""; u = f(JSON.parse(s.textContent)); if (u) break; } catch {}
  }
  if (!u) { let best = 0; for (const i of document.images) { const r = i.getBoundingClientRect(); const a = r.width * r.height; if (a > best && r.width >= 160 && r.height >= 160 && r.top < 1400 && !/logo|sprite/i.test(i.currentSrc)) { best = a; u = i.currentSrc || i.src; } } }
  try { return u ? new URL(u, location.href).href : ""; } catch { return ""; }
})()`;
async function rendered(url) {
  let BrowserWindow;
  try { ({ BrowserWindow } = require("electron")); } catch { return ""; }
  await slot();
  const w = new BrowserWindow({ show: false, width: 1280, height: 1400, webPreferences: { offscreen: true, javascript: true, sandbox: true, partition: "zero-ogimage" } });
  w.webContents.setAudioMuted(true);
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  try {
    w.webContents.setUserAgent(UA);
    await Promise.race([w.loadURL(url).catch(() => {}), new Promise((r) => setTimeout(r, 12000))]);
    for (let i = 0; i < 6; i++) {
      const u = await w.webContents.executeJavaScript(READ, true).catch(() => "");
      if (u && !looksLikeLogo(u)) return u;
      await new Promise((r) => setTimeout(r, 600));
    }
    return "";
  } finally { if (!w.isDestroyed()) w.destroy(); release(); }
}

async function ogImage(url) {
  if (!/^https?:\/\//.test(url || "")) return "";
  if (cache.has(url)) return cache.get(url);
  const p = (async () => {
    let out = "";
    try { out = await quick(url); } catch { out = ""; }
    if (!out) { try { out = await rendered(url); } catch { out = ""; } }
    return out.replace(/^http:\/\//, "https://");
  })();
  cache.set(url, p);
  const out = await p;
  if (!out) setTimeout(() => cache.delete(url), 10 * 60 * 1000); // retry later, not every render
  return out;
}
module.exports = { ogImage };
