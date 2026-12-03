// While an agent uses the computer: a click-through layer over every display with a spectrum glow
// around the edge of the screen, the agent's own cursor (it glides to what the agent is working on, even
// when the real mouse isn't moved), and a status pill saying what it is doing right now.
const { BrowserWindow, screen } = require("electron");

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;overflow:hidden;background:transparent;font-family:Inter,system-ui,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
@property --a{syntax:"<angle>";initial-value:0deg;inherits:false}
.glow{position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .5s}
.glow.on{opacity:1}
.glow::before{content:"";position:absolute;inset:0;padding:3px;background:conic-gradient(from var(--a),#ff5f6d,#ffc371,#47e891,#3ec5ff,#8b5cf6,#ff5f6d);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;animation:spin 4s linear infinite;filter:saturate(1.1)}
.glow::after{content:"";position:absolute;inset:0;box-shadow:inset 0 0 28px 6px rgba(80,140,255,.28),inset 0 0 70px 10px rgba(160,90,255,.14);animation:breathe 3s ease-in-out infinite}
@keyframes spin{to{--a:360deg}} @keyframes breathe{0%,100%{opacity:.7}50%{opacity:1}}
.cur{position:fixed;left:0;top:0;width:28px;height:28px;transform:translate(-100px,-100px);transition:transform .55s cubic-bezier(.2,.8,.2,1),opacity .3s;opacity:0;pointer-events:none;filter:drop-shadow(0 3px 8px rgba(0,0,0,.35))}
.cur.on{opacity:1}
.cur .tag{position:absolute;left:24px;top:22px;height:22px;padding:0 9px;border-radius:999px;background:#0a0a0a;color:#fff;font-size:11px;font-weight:600;line-height:22px;white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.18)}
.ring{position:fixed;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;border:2px solid #3ec5ff;opacity:0;pointer-events:none}
.ring.go{animation:ring .55s ease-out}
@keyframes ring{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(1.5)}}
.pill{position:fixed;left:50%;top:14px;transform:translate(-50%,-12px);display:flex;align-items:center;gap:10px;height:38px;padding:0 16px 0 10px;border-radius:999px;background:rgba(12,12,14,.92);color:#fff;font-size:13px;font-weight:500;box-shadow:0 12px 32px rgba(0,0,0,.3),0 0 0 1px rgba(255,255,255,.1);opacity:0;transition:opacity .3s,transform .35s cubic-bezier(.2,.8,.2,1);max-width:70vw}
.pill.on{opacity:1;transform:translate(-50%,0)}
.pill .mark{width:22px;height:22px;border-radius:7px;background:#fff;display:grid;place-items:center;flex:none}
.pill .tx{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pill .tx span{display:inline-block;animation:in .3s ease-out}
@keyframes in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
.pill .dots{display:inline-flex;gap:3px;margin-left:2px}.pill .dots i{width:4px;height:4px;border-radius:50%;background:#fff;opacity:.4;animation:d 1s infinite}.pill .dots i:nth-child(2){animation-delay:.15s}.pill .dots i:nth-child(3){animation-delay:.3s}
@keyframes d{40%{opacity:1}}
</style></head><body>
<div class="glow" id="g"></div>
<div class="pill" id="p"><span class="mark"><svg width="16" height="16" viewBox="0 0 32 32"><rect x="9.5" y="6.5" width="13" height="19" rx="6.5" fill="none" stroke="#0a0a0a" stroke-width="2.8"/><rect x="14.8" y="11.5" width="2.4" height="9" rx="1.2" fill="#2563eb"/></svg></span><span class="tx" id="t"><span>Working</span></span><span class="dots"><i></i><i></i><i></i></span></div>
<div class="cur" id="c"><svg width="28" height="28" viewBox="0 0 24 24"><path d="M4 2.5l14.5 9.2-6.6 1.3 3.9 6.9-2.6 1.5-3.9-6.9-4.8 4.6z" fill="#0a0a0a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg><span class="tag">Zero</span></div>
<div class="ring" id="r"></div>
<script>
const g=document.getElementById("g"),p=document.getElementById("p"),t=document.getElementById("t"),c=document.getElementById("c"),r=document.getElementById("r");
window.zeroOverlay={
  show(on){g.classList.toggle("on",on);p.classList.toggle("on",on);if(!on)c.classList.remove("on")},
  say(text){if(!text)return;t.innerHTML="";const s=document.createElement("span");s.textContent=text;t.appendChild(s)},
  pill(on){p.style.display=on?"":"none"},
  cursor(x,y,click){c.classList.add("on");c.style.transform="translate("+(x-4)+"px,"+(y-3)+"px)";if(click){setTimeout(()=>{r.style.left=x+"px";r.style.top=y+"px";r.classList.remove("go");void r.offsetWidth;r.classList.add("go")},500)}}
};
</script></body></html>`;

const wins = new Map(); // display id -> window
let hideTimer = null;
let visible = false;

function ensure() {
  for (const d of screen.getAllDisplays()) {
    if (wins.has(d.id) && !wins.get(d.id).win.isDestroyed()) continue;
    const w = new BrowserWindow({
      x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
      transparent: true, frame: false, focusable: false, skipTaskbar: true, resizable: false, movable: false, hasShadow: false,
      alwaysOnTop: true, show: false, fullscreenable: false, backgroundColor: "#00000000",
      webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false },
    });
    w.setAlwaysOnTop(true, "screen-saver");
    w.setIgnoreMouseEvents(true);
    w.setVisibleOnAllWorkspaces?.(true, { visibleOnFullScreen: true });
    w.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(PAGE));
    wins.set(d.id, { win: w, display: d });
  }
  return [...wins.values()];
}
const js = (w, code) => w.win.isDestroyed() ? null : w.win.webContents.executeJavaScript(code, true).catch(() => {});

/** The agent is working: show the glow and the pill on every display, and say what it is doing. */
function activity(text) {
  const all = ensure();
  for (const w of all) { if (!w.win.isVisible()) w.win.showInactive(); js(w, `zeroOverlay.show(true);zeroOverlay.say(${JSON.stringify(text || "Working")});zeroOverlay.pill(${w.display.id === screen.getPrimaryDisplay().id})`); }
  visible = true;
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hide, 8000);
}
/** Glide the agent's cursor to a point in physical screen pixels (and pulse a click there). */
function cursor(px, py, click) {
  for (const w of ensure()) {
    const d = w.display; const k = d.scaleFactor || 1;
    const x = px / k - d.bounds.x, y = py / k - d.bounds.y;
    if (x >= 0 && y >= 0 && x <= d.bounds.width && y <= d.bounds.height) js(w, `zeroOverlay.cursor(${Math.round(x)},${Math.round(y)},${click ? "true" : "false"})`);
  }
}
function hide() {
  visible = false;
  for (const w of wins.values()) { js(w, "zeroOverlay.show(false)"); setTimeout(() => { if (!visible && !w.win.isDestroyed()) w.win.hide(); }, 600); }
}
/** Keep the overlay out of the agent's own screenshots. */
async function hiddenFor(fn) {
  const was = visible;
  if (was) for (const w of wins.values()) if (!w.win.isDestroyed()) w.win.setOpacity(0);
  try { return await fn(); } finally { if (was) for (const w of wins.values()) if (!w.win.isDestroyed()) w.win.setOpacity(1); }
}
function dispose() { for (const w of wins.values()) if (!w.win.isDestroyed()) w.win.destroy(); wins.clear(); }

module.exports = { activity, cursor, hide, hiddenFor, dispose };
