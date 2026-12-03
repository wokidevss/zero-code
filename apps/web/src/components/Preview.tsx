/* The Preview tab: a real browser beside the thread. It starts empty for every thread; the agent's
   dev servers and the project's run scripts sit in the empty state so one click brings a site up.
   Device switching is real emulation (viewport, touch, pixel ratio, user agent), not a narrow frame. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Globe02Icon, ArrowLeft01Icon, ArrowRight01Icon, RefreshIcon, Cancel01Icon, Cursor01Icon, PencilEdit02Icon,
  ComputerIcon, Tablet01Icon, SmartPhone01Icon, PlayIcon, ArrowUpRight01Icon, Loading03Icon, Settings02Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useCoarse, useStore, type Thread } from "../store";
import { fsApi, isDesktop } from "../bridge";
import { Wave, Favicon } from "../effects";
import { spring, Switch } from "../ui";

type WebviewEl = HTMLElement & { executeJavaScript: (s: string) => Promise<unknown>; reload: () => void; stop: () => void; goBack: () => void; goForward: () => void; getURL: () => string; loadURL: (u: string) => Promise<void>; getWebContentsId: () => number };
type Pin = { id: number; x: number; y: number; note: string };
type Bridge = { browser?: { register: (id: number) => void; emulate?: (id: number, d: string, fit?: { scale: number; height: number }) => Promise<boolean>; clear?: (id: number) => Promise<boolean>; probe?: (urls: string[]) => Promise<boolean[]> } };
const bridge = () => (window.zero as unknown as Bridge | undefined)?.browser;

const PICK_SCRIPT = `(() => {
  if (window.__zeroPick) return; window.__zeroPick = true;
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;border:1.5px solid #1f6bff;background:rgba(31,107,255,.08);border-radius:4px;transition:all .06s';
  const tag = document.createElement('div'); tag.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;background:#1f6bff;color:#fff;font:600 11px ui-monospace,monospace;padding:2px 6px;border-radius:5px';
  document.body.append(box, tag);
  const label = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList[0] ? '.' + el.classList[0] : '');
  const move = (e) => { const r = e.target.getBoundingClientRect(); Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); tag.textContent = label(e.target) + ' · ' + Math.round(r.width) + '×' + Math.round(r.height); Object.assign(tag.style, { left: r.left + 'px', top: Math.max(0, r.top - 20) + 'px' }); };
  const click = (e) => { e.preventDefault(); e.stopPropagation(); console.log('__zero_pick__' + JSON.stringify({ tag: label(e.target), text: (e.target.innerText || '').slice(0, 120) })); stop(); };
  const stop = () => { document.removeEventListener('mousemove', move, true); document.removeEventListener('click', click, true); box.remove(); tag.remove(); window.__zeroPick = false; };
  document.addEventListener('mousemove', move, true); document.addEventListener('click', click, true);
})()`;

export const DEVICES = [
  { id: "desktop", label: "Desktop", icon: ComputerIcon, size: "" },
  { id: "tablet", label: "Tablet", icon: Tablet01Icon, size: "820 × 1180" },
  { id: "mobile", label: "Phone", icon: SmartPhone01Icon, size: "390 × 844" },
] as const;

const LOCAL = /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]):(\d{2,5})[^\s"'`)\]\x1b]*/g;

/** Local servers this thread's agent started or printed, newest first. */
function serversOf(t?: Thread) {
  const seen = new Map<string, { url: string; port: string; command?: string }>();
  for (const turn of t?.turns ?? []) {
    if (turn.role !== "assistant") continue;
    for (const b of turn.blocks) {
      if (b.k !== "tool" || !/bash|shell|command|terminal|server_start/i.test(b.name)) continue;
      const cmd = String(b.input.command ?? "");
      const text = `${b.output ?? ""}\n${(b.progress ?? []).join("\n")}\n${cmd}`;
      for (const m of text.matchAll(LOCAL)) {
        const port = m[1];
        const url = m[0].replace("0.0.0.0", "localhost").replace(/[.,;:]+$/, "");
        seen.delete(port);
        seen.set(port, { url, port, command: /\b(dev|start|serve|preview|run|vite|next|http-server|python -m http)/.test(cmd) ? cmd.slice(0, 120) : undefined });
      }
    }
  }
  return [...seen.values()].reverse().slice(0, 6);
}

const GUESSES = ["http://localhost:5173", "http://localhost:3000", "http://localhost:8080", "http://localhost:4321", "http://localhost:8000", "http://localhost:4200", "http://localhost:5000", "http://localhost:3001"];
let watching = "";
/** Run a project script in a real shell, then open its page in this thread's preview once a new port answers. */
async function startScript(cmd: string, cwd: string, threadKey: string) {
  const probe = bridge()?.probe;
  const before = (await probe?.(GUESSES).catch(() => null)) ?? GUESSES.map(() => false);
  const { runInShell } = await import("./Terminal");
  runInShell(cmd, cwd);
  watching = cmd;
  useStore.getState().toast({ title: `Starting ${cmd}`, body: "The page opens in Preview as soon as the server answers." });
  for (let n = 0; n < 60 && watching === cmd; n++) {
    await new Promise((r) => setTimeout(r, 1000));
    const now = await probe?.(GUESSES).catch(() => null);
    const i = now?.findIndex((v, j) => v && !before[j]) ?? -1;
    if (i >= 0) {
      const st = useStore.getState();
      st.set({ dock: { ...st.dock, urls: { ...(st.dock.urls ?? {}), [threadKey]: GUESSES[i] } } });
      st.openDock("browser", true);
      break;
    }
  }
  if (watching === cmd) watching = "";
}

const RUNNABLE = /^(dev|start|serve|preview|storybook|docs|watch|develop)(:.*)?$/;

function EmptyPreview({ thread, threadKey, cwd, onOpen }: { thread?: Thread; threadKey: string; cwd: string; onOpen: (u: string) => void }) {
  const servers = useMemo(() => serversOf(thread), [thread]);
  const [live, setLive] = useState<Record<string, boolean>>({});
  const [scripts, setScripts] = useState<{ name: string; cmd: string }[]>([]);
  const [pm, setPm] = useState("npm");
  const [starting, setStarting] = useState("");

  // Which of the servers still answer. Re-checked every few seconds while the panel is empty.
  useEffect(() => {
    if (!servers.length) return;
    let off = false;
    const check = async () => { const r = await bridge()?.probe?.(servers.map((s) => s.url)).catch(() => null); if (!off && r) setLive(Object.fromEntries(servers.map((s, i) => [s.port, r[i]]))); };
    void check(); const t = setInterval(check, 4000);
    return () => { off = true; clearInterval(t); };
  }, [servers]);

  // The project's own run scripts, with its package manager.
  useEffect(() => {
    if (!cwd) return;
    let off = false;
    const sep = cwd.includes("\\") ? "\\" : "/";
    void (async () => {
      const r = await fsApi.read(cwd + sep + "package.json").catch(() => null);
      if (off || !r?.text) { setScripts([]); return; }
      try {
        const pkg = JSON.parse(r.text) as { scripts?: Record<string, string>; packageManager?: string };
        const all = Object.entries(pkg.scripts ?? {}).map(([name, cmd]) => ({ name, cmd }));
        setScripts([...all.filter((s) => RUNNABLE.test(s.name)), ...all.filter((s) => !RUNNABLE.test(s.name) && /build|test|lint/.test(s.name))].slice(0, 6));
        const lock = async (f: string) => Boolean((await fsApi.read(cwd + sep + f).catch(() => null))?.size);
        setPm(pkg.packageManager?.split("@")[0] ?? ((await lock("pnpm-lock.yaml")) ? "pnpm" : (await lock("bun.lockb")) || (await lock("bun.lock")) ? "bun" : (await lock("yarn.lock")) ? "yarn" : "npm"));
      } catch { setScripts([]); }
    })();
    return () => { off = true; };
  }, [cwd]);

  const start = (name: string) => { setStarting(name); setTimeout(() => setStarting(""), 5000); void startScript(`${pm} run ${name}`, cwd, threadKey); };
  const nothing = !servers.length && !scripts.length;
  return (
    <div className="pv-empty">
      <motion.div className="pv-glyph" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={spring}>
        <span className="pv-bar"><i /><i /><i /></span>
        <span className="pv-lines"><i /><i /><i /></span>
      </motion.div>
      <b>Nothing open yet</b>
      <span className="pv-sub">{nothing ? "Sites the agent opens, and dev servers it starts, show here. Type an address above to open one yourself." : "Open a server from this thread or start one from the project."}</span>
      {servers.length > 0 && (
        <div className="pv-list">
          <div className="pv-h">From this thread</div>
          {servers.map((s, i) => (
            <motion.button key={s.port} className="pv-row" onClick={() => onOpen(s.url)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.03 * i }} title={s.command}>
              <span className={`pv-dot ${live[s.port] ? "on" : live[s.port] === false ? "off" : ""}`} />
              <span className="pv-main"><span className="mono">localhost:{s.port}</span>{s.command && <span className="pv-cmd mono trunc">{s.command}</span>}</span>
              <span className="pv-state">{live[s.port] ? "Running" : live[s.port] === false ? "Stopped" : "Checking"}</span>
              <Icon i={ArrowUpRight01Icon} size={13} />
            </motion.button>
          ))}
        </div>
      )}
      {scripts.length > 0 && (
        <div className="pv-list">
          <div className="pv-h">Project scripts <span className="mono">{pm}</span></div>
          {scripts.map((s, i) => (
            <motion.button key={s.name} className="pv-row" onClick={() => start(s.name)} disabled={Boolean(starting)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.03 * (i + servers.length) }} title={s.cmd}>
              <span className="pv-ic">{starting === s.name ? <Icon i={Loading03Icon} size={12} className="spin" /> : <Icon i={PlayIcon} size={11} />}</span>
              <span className="pv-main"><span className="mono">{pm} run {s.name}</span><span className="pv-cmd mono trunc">{s.cmd}</span></span>
              <span className="pv-state">{starting === s.name ? "Starting…" : ""}</span>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Preview() {
  const { dock, set, active, threads, projects, projectId, prefs, openSettings } = useCoarse();
  const key = active.startsWith("thread:") ? active.slice(7) : "__";
  const thread = threads[key];
  const cwd = thread?.cwd || (projects.find((p) => p.id === (thread?.projectId ?? projectId))?.path ?? "");
  const cur = dock.urls?.[key] ?? "";
  const device = (dock.device as "desktop" | "tablet" | "mobile") ?? prefs.browser?.device ?? "desktop";
  const send = useStore((s) => s.send);
  const [url, setUrl] = useState(cur);
  const [mode, setMode] = useState<"" | "select" | "annotate">("");
  const [picked, setPicked] = useState<{ tag: string; text: string } | null>(null);
  const [ask, setAsk] = useState("");
  const [pins, setPins] = useState<Pin[]>([]);
  const [loading, setLoading] = useState(false);
  const [reveal, setReveal] = useState(0);
  const [ready, setReady] = useState(false);
  const wv = useRef<WebviewEl | null>(null);
  const keyRef = useRef(key); keyRef.current = key;
  const vp = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => { const el = vp.current; if (!el) return; const ro = new ResizeObserver(([e]) => setBox({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) })); ro.observe(el); return () => ro.disconnect(); }, []);
  // Phones and tablets keep their real CSS width; a narrow panel shows them scaled down, never clipped.
  const spec = device === "mobile" ? { w: 390, h: 844 } : device === "tablet" ? { w: 820, h: 1180 } : null;
  const scale = spec && box.w ? Math.min(1, (box.w - 8) / spec.w) : 1;
  const frameH = Math.max(200, box.h - (spec ? 30 : 0));
  const fitKey = spec ? `${device}:${scale.toFixed(3)}:${frameH}` : device;

  const setCur = (u: string) => { const s = useStore.getState(); s.set({ dock: { ...s.dock, urls: { ...(s.dock.urls ?? {}), [keyRef.current]: u } } }); };
  const go = (u: string) => {
    const t = u.trim(); if (!t) return;
    const full = /^[a-z]+:\/\//i.test(t) ? t : /^(localhost|127\.|\d+\.\d+\.\d+\.\d+)(:\d+)?/.test(t) ? `http://${t}` : /\s/.test(t) || !/\.[a-z]{2,}/i.test(t) ? `https://www.google.com/search?q=${encodeURIComponent(t)}` : `https://${t}`;
    setCur(full);
  };

  useEffect(() => { setUrl(cur); }, [cur]);
  useEffect(() => {
    const w = wv.current; if (!w) return;
    const start = () => setLoading(true);
    const stop = () => { setLoading(false); if (w.getURL() !== "about:blank") setReveal((r) => r + 1); };
    // Let agents drive this webview (the browser tool) so the user watches along.
    const attach = () => { try { bridge()?.register(w.getWebContentsId()); setReady(true); } catch { /* not ready */ } };
    // Anything the page or the agent navigates to becomes this thread's preview.
    const nav = (e: Event) => { const u = e as unknown as { url: string; isMainFrame?: boolean }; if (u.isMainFrame === false || !u.url || u.url.startsWith("about:")) return; setUrl(u.url); if (useStore.getState().dock.urls?.[keyRef.current] !== u.url) setCur(u.url); };
    const msg = (e: Event) => { const m = (e as unknown as { message: string }).message; if (m?.startsWith("__zero_pick__")) { setPicked(JSON.parse(m.slice(13))); setMode(""); } };
    w.addEventListener("dom-ready", attach); w.addEventListener("did-navigate", nav); w.addEventListener("did-navigate-in-page", nav);
    w.addEventListener("did-start-loading", start); w.addEventListener("did-stop-loading", stop); w.addEventListener("console-message", msg);
    return () => { w.removeEventListener("dom-ready", attach); w.removeEventListener("did-navigate", nav); w.removeEventListener("did-navigate-in-page", nav); w.removeEventListener("did-start-loading", start); w.removeEventListener("did-stop-loading", stop); w.removeEventListener("console-message", msg); };
  }, []);
  // Follow the thread: load its page, or go blank when it has none.
  useEffect(() => {
    const w = wv.current; if (!w || !ready) return;
    let now = ""; try { now = w.getURL(); } catch { return; }
    const want = cur || "about:blank";
    if (now !== want) w.loadURL(want).catch(() => {});
  }, [cur, ready, key]);
  // Real device emulation in the guest page.
  useEffect(() => {
    const w = wv.current; if (!w || !ready || (spec && !box.w)) return;
    const t = setTimeout(() => { try { void bridge()?.emulate?.(w.getWebContentsId(), device, spec ? { scale, height: Math.min(spec.h, Math.round(frameH / scale)) } : undefined); } catch { /* gone */ } }, 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, ready]);
  useEffect(() => { if (mode === "select") wv.current?.executeJavaScript(PICK_SCRIPT).catch(() => {}); }, [mode]);

  const setDevice = (d: string) => set({ dock: { ...dock, device: d } });
  const toThread = (text: string) => { if (thread) send(thread.id, text); };
  const empty = !cur;
  let host = ""; try { host = cur ? new URL(cur).hostname : ""; } catch { /* typed text */ }
  const dev = DEVICES.find((d) => d.id === device)!;

  return (
    <>
      <div className="subbar">
        <button className="ib sm" disabled={empty} onClick={() => wv.current?.goBack()} title="Back"><Icon i={ArrowLeft01Icon} size={14} /></button>
        <button className="ib sm" disabled={empty} onClick={() => wv.current?.goForward()} title="Forward"><Icon i={ArrowRight01Icon} size={14} /></button>
        <button className="ib sm" disabled={empty} onClick={() => (loading ? wv.current?.stop() : wv.current?.reload())} title={loading ? "Stop" : "Reload"}><Icon i={loading ? Cancel01Icon : RefreshIcon} size={13} /></button>
        <form className="urlbar" onSubmit={(e) => { e.preventDefault(); go(url); (document.activeElement as HTMLElement | null)?.blur(); }}>
          {host ? <Favicon host={host} size={14} /> : <Icon i={Globe02Icon} size={12} />}
          <input value={url} onChange={(e) => setUrl(e.target.value)} onFocus={(e) => e.currentTarget.select()} spellCheck={false} placeholder="Address or search" />
          {!empty && <button type="button" className="ub-x" title="Close page" onClick={() => setCur("")}><Icon i={Cancel01Icon} size={10} /></button>}
          {loading && <span className="ai-line load" />}
        </form>
        <div className="mini-seg">
          <button className={mode === "select" ? "on" : ""} disabled={empty} onClick={() => { setMode(mode === "select" ? "" : "select"); setPicked(null); }} title="Select an element"><Icon i={Cursor01Icon} size={13} /></button>
          <button className={mode === "annotate" ? "on" : ""} disabled={empty} onClick={() => setMode(mode === "annotate" ? "" : "annotate")} title="Annotate"><Icon i={PencilEdit02Icon} size={13} /></button>
        </div>
        <div className="mini-seg">
          {DEVICES.map((d) => <button key={d.id} className={device === d.id ? "on" : ""} onClick={() => setDevice(d.id)} title={d.size ? `${d.label} · ${d.size}` : d.label}><Icon i={d.icon} size={13} /></button>)}
        </div>
        <button className="ib sm" title="Browser settings" onClick={() => openSettings("browser")}><Icon i={Settings02Icon} size={13} /></button>
      </div>
      <div className={`viewport pv-vp ${device}`} ref={vp}>
        {spec && <div className="pv-size mono">{dev.label} · {dev.size}{scale < 0.99 ? ` · ${Math.round(scale * 100)}%` : ""}</div>}
        <motion.div className={`device ${device}`} layout transition={spring} style={spec ? { width: Math.round(spec.w * scale), maxWidth: "none", height: Math.min(frameH, Math.round(spec.h * scale)), flex: "none" } : undefined}>
          <div className="frame">
            {isDesktop ? (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              <webview ref={wv as any} src="about:blank" className="webview" style={{ visibility: empty ? "hidden" : "visible" }} {...(prefs.browser?.popups === false ? {} : { allowpopups: "true" } as object)} />
            ) : null}
            {mode === "annotate" && (
              <div className="annot-layer" onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); setPins((p) => [...p, { id: Date.now(), x: ((e.clientX - b.left) / b.width) * 100, y: ((e.clientY - b.top) / b.height) * 100, note: "" }]); }}>
                {pins.map((pin, n) => (
                  <motion.div key={pin.id} className="pin" style={{ left: pin.x + "%", top: pin.y + "%" }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} onClick={(e) => e.stopPropagation()}>
                    <span className="pin-n">{n + 1}</span>
                    <input className="pin-note" autoFocus={!pin.note} placeholder="Note…" value={pin.note} onChange={(e) => setPins(pins.map((x) => (x.id === pin.id ? { ...x, note: e.target.value } : x)))} />
                  </motion.div>
                ))}
              </div>
            )}
            {reveal > 0 && !empty && <Wave key={reveal} />}
            <AnimatePresence>
              {empty && (
                <motion.div className="pv-cover" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, filter: "blur(4px)" }} transition={{ duration: 0.2 }}>
                  <EmptyPreview thread={thread} threadKey={key} cwd={cwd} onOpen={(u) => setCur(u)} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
      <AnimatePresence>
        {picked && (
          <motion.div className="br-ask" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={spring}>
            <span className="chip ac">{picked.tag}</span>
            <input autoFocus value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="What should change here?" onKeyDown={(e) => { if (e.key === "Enter" && ask.trim()) { toThread(`In the preview at ${cur}, the element ${picked.tag} ("${picked.text}"): ${ask.trim()}`); setAsk(""); setPicked(null); } }} />
            <button className="ib sm" onClick={() => setPicked(null)}><Icon i={Cancel01Icon} size={12} /></button>
          </motion.div>
        )}
        {mode === "annotate" && pins.length > 0 && (
          <motion.div className="br-ask" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={spring}>
            <span className="muted" style={{ fontSize: "0.86rem" }}>{pins.length} {pins.length === 1 ? "note" : "notes"}</span><span className="grow" />
            <button className="btn ghost" onClick={() => setPins([])}>Clear</button>
            <button className="btn ink" onClick={() => { toThread(`Feedback on the preview at ${cur} (${device}):\n${pins.map((x, n) => `${n + 1}. at ${Math.round(x.x)}% across, ${Math.round(x.y)}% down: ${x.note || "(no note)"}`).join("\n")}`); setPins([]); setMode(""); }}>Send to agent</button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** Settings › Browser. */
export function BrowserSettings() {
  const s = useCoarse();
  const b = s.prefs.browser ?? {};
  const setB = (x: Partial<typeof b>) => s.setPrefs({ browser: { ...b, ...x } });
  const [cleared, setCleared] = useState(false);
  const clear = async () => {
    const el = document.querySelector("webview") as unknown as WebviewEl | null;
    if (el) { try { await bridge()?.clear?.(el.getWebContentsId()); } catch { /* not mounted */ } }
    setCleared(true); setTimeout(() => setCleared(false), 2000);
  };
  return (
    <>
      <div className="set-title"><h1>Browser</h1></div>
      <p className="lead">The Preview panel is a real browser beside each thread. Agents drive it with a visible cursor so you can watch, and each thread keeps its own page.</p>
      <div className="set-card">
        <div className="set-row"><div className="l"><div className="n">Default device</div><div className="d">Phone and tablet are real emulation: viewport, touch, pixel ratio and user agent.</div></div>
          <div className="mini-seg lg">{DEVICES.map((d) => <button key={d.id} className={(b.device ?? "desktop") === d.id ? "on" : ""} onClick={() => { setB({ device: d.id }); s.set({ dock: { ...s.dock, device: d.id } }); }}><Icon i={d.icon} size={13} /> {d.label}</button>)}</div></div>
        <div className="set-row"><div className="l"><div className="n">Open the preview when a server starts</div><div className="d">When the agent starts a dev server, its page opens beside the thread.</div></div><Switch on={s.prefs.autoDock} onChange={(v) => s.setPrefs({ autoDock: v })} /></div>
        <div className="set-row"><div className="l"><div className="n">Browse without asking</div><div className="d">Agents open pages, click and type without an approval each time. Off, they ask before using the browser.</div></div><Switch on={Boolean(s.tools.browser)} onChange={(v) => s.set({ tools: { ...s.tools, browser: v } })} /></div>
        <div className="set-row"><div className="l"><div className="n">Allow pop-up windows</div><div className="d">Sign-in and payment flows often open one.</div></div><Switch on={b.popups !== false} onChange={(v) => setB({ popups: v })} /></div>
      </div>
      <div className="set-sec">
        <div className="h">Data</div>
        <div className="set-card">
          <div className="set-row"><div className="l"><div className="n">Clear browsing data</div><div className="d">Cookies, storage and cache for the Preview browser. Sites you signed in to will sign you out.</div></div>
            <button className="btn sm" onClick={clear}>{cleared ? "Cleared" : "Clear data"}</button></div>
        </div>
      </div>
    </>
  );
}
