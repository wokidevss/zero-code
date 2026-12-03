/* Artifacts: self-contained things an agent makes for you to see and use (HTML or React apps,
   widgets, charts, SVG, diagrams, documents). Rendered in a sandboxed frame, versioned, kept in a library. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CodeIcon, ViewIcon, Download04Icon, Copy01Icon, Maximize01Icon, StarIcon, Delete02Icon, ArrowLeft01Icon, ArrowRight01Icon,
  Wrench01Icon, AiContentGenerator01Icon, AppWindowIcon, Search01Icon, Cancel01Icon, RefreshIcon, ArrowDown01Icon, ArrowShrink02Icon, AlertCircleIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Markdown, CodeBlock, Shimmer } from "../effects";
import { EntityPanel } from "./Entity";
import { AppPanel } from "./AppPanel";
import { useStore } from "../store";
import { spring } from "../ui";

export type ArtifactKind = "html" | "react" | "svg" | "markdown" | "mermaid" | "app";
export type Artifact = { id: string; title: string; kind: ArtifactKind; versions: { code: string; at: number; note?: string }[]; cur: number; threadId?: string; at: number; starred?: boolean; starredAt?: number; app?: { path: string; url?: string; status?: string; appKind?: string } };

const KIND_LABEL: Record<ArtifactKind, string> = { html: "HTML", react: "React", svg: "SVG", markdown: "Document", mermaid: "Diagram", app: "App" };
const EXT: Record<ArtifactKind, string> = { html: "html", react: "jsx", svg: "svg", markdown: "md", mermaid: "mmd", app: "txt" };

/* ---------- building the sandboxed page ---------- */
const BRIDGE = `<script>
window.addEventListener("error", (e) => parent.postMessage({ __zeroArtifact: true, error: String(e.message || e.error) }, "*"));
window.addEventListener("unhandledrejection", (e) => parent.postMessage({ __zeroArtifact: true, error: String(e.reason && e.reason.message || e.reason) }, "*"));
// Report the content height so small artifacts can sit inline in the chat at their natural size.
addEventListener("load", () => { let last = 0; const send = () => { const r = document.getElementById("root"); const h = Math.ceil(r ? r.scrollHeight : Math.max(0, ...Array.from(document.body ? document.body.children : []).map((e) => e.getBoundingClientRect().bottom + scrollY))); if (Math.abs(h - last) > 2) { last = h; parent.postMessage({ __zeroArtifact: true, height: h }, "*"); } }; new ResizeObserver(send).observe(document.documentElement); setTimeout(send, 400); setTimeout(send, 1500); });
</script>`;
/** Artifacts up to this tall render live in the chat; taller ones show a preview card. */
const INLINE_MAX = 560;
const BASE_CSS = `<style>html,body{margin:0;min-height:100%;font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;-webkit-font-smoothing:antialiased}</style>`;

/** React source as Claude artifacts write it (imports + default export) turned into a runnable page. */
/** Icons from any set (Hugeicons, Phosphor, Fluent, Solar, Tabler...) as <iconify-icon icon="hugeicons:home-01">. */
const ICONIFY = `<script crossorigin src="https://cdn.jsdelivr.net/npm/iconify-icon@2.1.0/dist/iconify-icon.min.js"></script>`;

/* React artifacts compile with Babel's own module transform, so every import and export form works
   (multi-line imports, `export const`, `export { App as default }`, namespaces). Imports resolve to the
   libraries loaded on the page; anything else gets a clear error the agent can act on. */
function reactPage(src: string) {
  // Supply React and the common hooks when the artifact uses them without importing (a frequent slip).
  const HOOKS = ["useState", "useEffect", "useRef", "useMemo", "useCallback", "useReducer", "useContext", "createContext", "Fragment", "useLayoutEffect", "useId", "useTransition", "useDeferredValue"];
  // Only names the code itself declares are skipped (imports are rewritten by Babel and never clash).
  const free = HOOKS.filter((n) => !new RegExp(`(?:const|let|var|function|class)\\s+${n}\\b|\\{[^}]*\\b${n}\\b[^}]*\\}\\s*=`).test(src));
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${BRIDGE}${BASE_CSS}
<script src="https://cdn.tailwindcss.com"></script>
<script crossorigin src="https://unpkg.com/react@18.3.1/umd/react.production.min.js"></script>
<script crossorigin src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"></script>
<script crossorigin src="https://unpkg.com/prop-types@15.8.1/prop-types.min.js"></script>
<script crossorigin src="https://unpkg.com/recharts@2.13.3/umd/Recharts.js"></script>
<script>window.react = window.React; window["react-dom"] = window.ReactDOM;</script>
<script crossorigin src="https://unpkg.com/lucide-react@0.468.0/dist/umd/lucide-react.min.js"></script>
<script crossorigin src="https://unpkg.com/framer-motion@11.11.17/dist/framer-motion.js"></script>
${ICONIFY}
<script crossorigin src="https://unpkg.com/@babel/standalone@7.26.4/babel.min.js"></script>
</head><body><div id="root"></div>
<script>
(function () {
  const fail = (e) => { const m = String((e && e.message) || e); parent.postMessage({ __zeroArtifact: true, error: m }, "*"); document.body.innerHTML = '<pre style="color:#c33;padding:16px;white-space:pre-wrap;font:12px ui-monospace,monospace">' + m.replace(/</g, "&lt;") + "</pre>"; };
  window.addEventListener("error", (e) => fail(e.error || e.message));
  window.addEventListener("unhandledrejection", (e) => fail(e.reason));
  try {
    const src = ${JSON.stringify(src)};
    const out = Babel.transform(src, {
      filename: "artifact.tsx",
      presets: [["react", { runtime: "classic" }], ["typescript", { isTSX: true, allExtensions: true }]],
      plugins: ["transform-modules-commonjs"],
    }).code;
    const R = window.React, D = window.ReactDOM;
    const mods = { react: R, "react-dom": D, "react-dom/client": D, "lucide-react": window.LucideReact || {}, recharts: window.Recharts || {}, "framer-motion": window.Motion || {}, "motion/react": window.Motion || {} };
    const req = (n) => { if (n in mods) return mods[n]; if (/\\.css$/.test(n)) return {}; throw new Error('"' + n + '" is not available in artifacts. Use react, recharts, framer-motion, lucide-react, or <iconify-icon icon="set:name"> for icons.'); };
    const module = { exports: {} };
    const free = ${JSON.stringify(free)};
    new Function("require", "module", "exports", "React", ...free, out)(req, module, module.exports, R, ...free.map((n) => R[n]));
    const ex = module.exports;
    const App = ex.default || ex.App || Object.values(ex).find((v) => typeof v === "function");
    if (!App) throw new Error("The artifact needs to export a component: export default function App() { ... }");
    D.createRoot(document.getElementById("root")).render(R.createElement(App));
  } catch (e) { fail(e); }
})();
</script></body></html>`;
}

export function artifactPage(kind: ArtifactKind, code: string) {
  if (kind === "react") return reactPage(code);
  if (kind === "svg") return `<!doctype html><html><head><meta charset="utf-8">${BRIDGE}<style>html,body{margin:0;height:100%;display:grid;place-items:center;background:#fff}svg{max-width:100%;max-height:100vh}</style></head><body>${code}</body></html>`;
  if (kind === "mermaid") return `<!doctype html><html><head><meta charset="utf-8">${BRIDGE}${BASE_CSS}<script crossorigin src="https://unpkg.com/mermaid@11.4.1/dist/mermaid.min.js"></script></head><body style="display:grid;place-items:center;padding:24px"><pre class="mermaid">${code.replace(/</g, "&lt;")}</pre><script>mermaid.initialize({ startOnLoad: true, theme: "neutral" });</script></body></html>`;
  // HTML: full documents as-is, fragments wrapped.
  return /<html[\s>]/i.test(code) ? code.replace(/<head([^>]*)>/i, `<head$1>${BRIDGE}`) : `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${BRIDGE}${BASE_CSS}</head><body>${code}</body></html>`;
}

/** Render an artifact off screen for a few seconds and return its first error, or null if it ran cleanly. */
/** Layout problems a person would spot at a glance, posted back from inside the frame. */
const LAYOUT_PROBE = `<script>addEventListener("load", () => setTimeout(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0"; };
  const name = (e) => (e.innerText || e.getAttribute("aria-label") || e.tagName).trim().split(String.fromCharCode(10)).join(" ").slice(0, 30);
  const issues = [];
  const over = document.documentElement.scrollWidth - innerWidth;
  if (over > 1) issues.push("page is " + over + "px wider than the screen (sideways scroll)");
  const ctrls = [...document.querySelectorAll("a, button, input, select, textarea, [role=button]")].filter(vis);
  const rects = ctrls.map((e) => e.getBoundingClientRect());
  for (let i = 0; i < ctrls.length && issues.length < 8; i++) for (let j = i + 1; j < ctrls.length; j++) {
    if (ctrls[i].contains(ctrls[j]) || ctrls[j].contains(ctrls[i])) continue;
    const a = rects[i], b = rects[j];
    const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ix > 4 && iy > 4) { issues.push('"' + name(ctrls[i]) + '" overlaps "' + name(ctrls[j]) + '"'); break; }
  }
  const broken = [...document.images].filter((i) => i.complete && !i.naturalWidth).length;
  if (broken) issues.push(broken + " image(s) failed to load");
  const tiny = innerWidth < 500 ? ctrls.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 32; }).length : 0;
  if (tiny > 2) issues.push(tiny + " controls are under 32px tall on a phone");
  parent.postMessage({ __zeroArtifact: true, layout: issues }, "*");
}, 900));</script>`;

/** Render an artifact off screen at desktop and phone width; return its first error and any layout problems. */
export async function checkArtifact(kind: ArtifactKind, code: string, ms = 7000): Promise<string | null> {
  if (kind === "markdown" || kind === "app" || typeof document === "undefined") return null;
  const once = (width: number) => new Promise<{ error?: string; layout?: string[] }>((resolve) => {
    const f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts");
    f.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:${width < 500 ? 844 : 700}px;border:0;visibility:hidden`;
    const out: { error?: string; layout?: string[] } = {};
    let done = false;
    const fin = () => { if (done) return; done = true; window.removeEventListener("message", on); f.remove(); resolve(out); };
    const on = (e: MessageEvent) => {
      if (e.source !== f.contentWindow || !e.data?.__zeroArtifact) return;
      if (e.data.error && !out.error) { out.error = String(e.data.error).slice(0, 600); fin(); }
      if (Array.isArray(e.data.layout)) { out.layout = e.data.layout; fin(); }
    };
    window.addEventListener("message", on);
    const page = artifactPage(kind, code);
    f.srcdoc = /<\/body>/i.test(page) ? page.replace(/<\/body>/i, `${LAYOUT_PROBE}</body>`) : page + LAYOUT_PROBE;
    document.body.appendChild(f);
    setTimeout(fin, ms);
  });
  const [desk, phone] = await Promise.all([once(1100), once(390)]);
  const err = desk.error ?? phone.error;
  if (err) return err;
  const problems = [...(desk.layout ?? []).map((x) => `desktop: ${x}`), ...(phone.layout ?? []).map((x) => `phone (390px): ${x}`)];
  return problems.length ? `It renders, but has layout problems:\n- ${problems.join("\n- ")}` : null;
}

/* ---------- the artifact glyph: a canvas with a spark, not a generic cube ---------- */
/** Star an artifact: it fills with a small pop, moves to the top of the library and shows under Starred in the sidebar. */
export function toggleStar(id: string) {
  const st = useStore.getState(); const a = st.artifacts[id]; if (!a) return;
  useStore.setState({ artifacts: { ...st.artifacts, [id]: { ...a, starred: !a.starred, starredAt: !a.starred ? Date.now() : undefined } } });
  st.toast({ title: a.starred ? "Removed from Starred" : "Starred", tone: "ok" });
}
export function StarButton({ id, size = 13 }: { id?: string; size?: number }) {
  const on = useStore((s) => Boolean(id && s.artifacts[id]?.starred));
  if (!id) return null;
  return (
    <button className={`ib sm star-btn ${on ? "on" : ""}`} title={on ? "Unstar" : "Star"} aria-pressed={on} onClick={(e) => { e.stopPropagation(); toggleStar(id); }}>
      <motion.span key={String(on)} initial={on ? { scale: 0.4, rotate: -30 } : false} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 520, damping: 14 }} style={{ display: "grid" }}><Icon i={StarIcon} size={size} /></motion.span>
      {on && <motion.i className="star-burst" initial={{ scale: 0.3, opacity: 0.8 }} animate={{ scale: 1.8, opacity: 0 }} transition={{ duration: 0.5 }} />}
    </button>
  );
}
export function ArtifactGlyph({ size = 16 }: { size?: number }) {
  return <Icon i={AiContentGenerator01Icon} size={size} />;
}

/** Open an artifact in its own panel beside the conversation (or the library when no thread is open). */
export function openArtifact(id: string) {
  const s = useStore.getState();
  const cur = s.tabs.find((t) => t.id === s.active);
  if (cur?.kind !== "thread" && cur?.kind !== "agent") { s.open({ kind: "artifacts", ref: "" }); window.dispatchEvent(new CustomEvent("zero:open-artifact", { detail: id })); return; }
  const want = Math.min(900, Math.max(s.dock.width, Math.round(window.innerWidth * 0.46)));
  s.set({ dock: { ...s.dock, open: true, artifact: id, width: want } });
}

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" }); };

/* ---------- frame ---------- */
function Frame({ a, code, onError }: { a: Artifact; code: string; onError?: (e: string) => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const page = useMemo(() => artifactPage(a.kind, code), [a.kind, code]);
  useEffect(() => {
    const h = (e: MessageEvent) => { if (e.source === ref.current?.contentWindow && e.data?.__zeroArtifact && e.data.error) onError?.(e.data.error); };
    window.addEventListener("message", h); return () => window.removeEventListener("message", h);
  }, [onError]);
  if (a.kind === "markdown") return <div className="art-md"><Markdown text={code} /></div>;
  // No same-origin: the artifact can't touch Zero, its storage or the desktop bridge.
  return (
    <>
      <iframe ref={ref} className={`art-frame ${ready ? "ready" : ""}`} onLoad={() => setTimeout(() => setReady(true), 60)} sandbox="allow-scripts allow-popups allow-forms allow-modals allow-downloads" srcDoc={page} title={a.title} />
      {!ready && <div className="art-loading"><span /><span /><span /></div>}
    </>
  );
}

/** Version picker: every revision the agent made, newest first, with its note. */
function Versions({ a, i, onPick }: { a: Artifact; i: number; onPick: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  if (a.versions.length < 2) return null;
  return (
    <div className="art-vers">
      <button className={`art-vbtn ${open ? "on" : ""}`} onClick={() => setOpen(!open)}>v{i + 1}<span className="muted">/{a.versions.length}</span><Icon i={ArrowDown01Icon} size={10} /></button>
      <AnimatePresence>
        {open && (
          <>
            <div className="art-vscrim" onMouseDown={() => setOpen(false)} />
            <motion.div className="art-vpop" initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.14 }}>
              {[...a.versions].map((v, n) => ({ v, n })).reverse().map(({ v, n }) => (
                <button key={n} className={n === i ? "on" : ""} onClick={() => { onPick(n); setOpen(false); }}>
                  <span className="vn">v{n + 1}</span>
                  <span className="vt"><span className="trunc">{v.note || (n === 0 ? "First version" : "Revision")}</span><span className="muted">{ago(v.at)}</span></span>
                  {n === a.versions.length - 1 && <span className="vlatest">Latest</span>}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/** While an agent writes an artifact: its code streams in, then the finished artifact takes over. */
function LiveBuild({ refStr, onClose }: { refStr: string; onClose?: () => void }) {
  const [, threadId, toolId] = refStr.split(":");
  const tool = useStore((s) => s.threads[threadId]?.turns.flatMap((t) => (t.role === "assistant" ? t.blocks : [])).find((b) => b.k === "tool" && b.id === toolId)) as { input: Record<string, unknown>; done?: boolean; ok?: boolean } | undefined;
  const box = useRef<HTMLDivElement>(null);
  const code = String(tool?.input.code ?? "");
  const kind = (String(tool?.input.kind ?? "react") as ArtifactKind);
  useEffect(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; }, [code.length]);
  const failed = tool?.done && tool.ok === false;
  return (
    <div className="art-view live">
      <div className="art-bar">
        <span className="art-mark building"><ArtifactGlyph size={15} /></span>
        <div className="art-title">
          <b className="trunc">{String(tool?.input.title ?? "") || "New artifact"}</b>
          <span>{failed ? "Couldn't create it" : <Shimmer>{`Writing ${KIND_LABEL[kind] ?? "code"} · ${code.split("\n").length} lines`}</Shimmer>}</span>
        </div>
        {onClose && <button className="ib sm" title="Close" onClick={onClose}><Icon i={Cancel01Icon} size={13} /></button>}
      </div>
      <div className="art-progress"><i /></div>
      <div className="art-body code">
        <div className="art-code live" ref={box}><CodeBlock lang={kind === "react" ? "jsx" : kind} code={code || " "} /></div>
      </div>
    </div>
  );
}

export function ArtifactView({ id, onClose }: { id: string; onClose?: () => void }) {
  if (id.startsWith("live:")) return <LiveBuild refStr={id} onClose={onClose} />;
  if (id.startsWith("entity:")) return <EntityPanel k={id.slice(7)} onClose={onClose} />;
  return <FinishedArtifact id={id} onClose={onClose} />;
}

function FinishedArtifact({ id, onClose }: { id: string; onClose?: () => void }) {
  const isApp = useStore((s) => s.artifacts[id]?.kind === "app");
  if (isApp) return <AppPanel id={id} onClose={onClose} />;
  return <WidgetArtifact id={id} onClose={onClose} />;
}

function WidgetArtifact({ id, onClose }: { id: string; onClose?: () => void }) {
  const a = useStore((s) => s.artifacts[id]);
  const [mode, setMode] = useState<"preview" | "code">("preview");
  const [ver, setVer] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [full, setFull] = useState(false);
  const [nonce, setNonce] = useState(0);
  useEffect(() => { setVer(null); setErr(""); }, [id, a?.versions.length]);
  useEffect(() => { if (!full) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [full]);
  if (!a) return <div className="media-empty">This artifact isn't available.</div>;
  const i = ver ?? a.versions.length - 1;
  const code = a.versions[i]?.code ?? "";
  const s = useStore.getState();
  const lines = code.split("\n").length;
  const download = () => { const b = new Blob([a.kind === "html" ? artifactPage("html", code) : code], { type: "text/plain" }); const u = URL.createObjectURL(b); const l = document.createElement("a"); l.href = u; l.download = `${a.title.replace(/[^\w -]+/g, "").trim() || "artifact"}.${EXT[a.kind]}`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); };
  const fix = () => { const t = a.threadId && s.threads[a.threadId]; if (t) { s.open({ kind: "thread", ref: t.id }); s.send(t.id, `The artifact "${a.title}" shows this error. Please fix it with artifact_update (id ${a.id}):\n\n${err}`); } };
  const body = (
    <>
      <div className="art-bar">
        <span className="art-mark"><ArtifactGlyph size={15} /></span>
        <div className="art-title">
          <b className="trunc">{a.title}</b>
          <span>{KIND_LABEL[a.kind]} · {lines} lines · {ago(a.versions[i]?.at ?? a.at)}</span>
        </div>
        <Versions a={a} i={i} onPick={setVer} />
        <div className="art-seg">
          {(["preview", "code"] as const).map((m) => (
            <button key={m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>
              {mode === m && <motion.span layoutId={`art-seg-${id}-${full}`} className="bg" transition={spring} />}
              <Icon i={m === "preview" ? ViewIcon : CodeIcon} size={13} /><span>{m === "preview" ? "Preview" : "Code"}</span>
            </button>
          ))}
        </div>
        <span className="art-sep" />
        {mode === "preview" && a.kind !== "markdown" && <button className="ib sm" title="Reload" onClick={() => { setErr(""); setNonce((n) => n + 1); }}><Icon i={RefreshIcon} size={13} /></button>}
        <StarButton id={id} />
        <button className="ib sm" title="Copy code" onClick={() => { void navigator.clipboard?.writeText(code); s.toast({ title: "Code copied", tone: "ok" }); }}><Icon i={Copy01Icon} size={13} /></button>
        <button className="ib sm" title="Download" onClick={download}><Icon i={Download04Icon} size={13} /></button>
        <button className="ib sm" title={full ? "Exit full screen (Esc)" : "Full screen"} onClick={() => setFull(!full)}><Icon i={full ? ArrowShrink02Icon : Maximize01Icon} size={13} /></button>
        {onClose && !full && <button className="ib sm" title="Close" onClick={onClose}><Icon i={Cancel01Icon} size={13} /></button>}
      </div>
      <AnimatePresence>
        {err && mode === "preview" && (
          <motion.div className="art-err" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <Icon i={AlertCircleIcon} size={13} /><span className="trunc">{err}</span>{a.threadId && <button className="btn sm" onClick={fix}><Icon i={Wrench01Icon} size={12} /> Fix it</button>}
          </motion.div>
        )}
      </AnimatePresence>
      <div className={`art-body ${mode}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={mode + i + nonce} className="art-pane" initial={{ opacity: 0, scale: 0.995 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            {mode === "preview" ? <Frame a={a} code={code} onError={setErr} /> : <div className="art-code"><CodeBlock lang={a.kind === "react" ? "jsx" : a.kind === "mermaid" ? "text" : a.kind} code={code} /></div>}
          </motion.div>
        </AnimatePresence>
      </div>
    </>
  );
  return full
    ? <motion.div className="art-full" initial={{ opacity: 0, scale: 0.99 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.18 }}><div className="art-view">{body}</div></motion.div>
    : <div className="art-view">{body}</div>;
}

/* ---------- card in the conversation: a live thumbnail you click to open ---------- */
export function ArtifactCard({ id, title, kind, running, code, version }: { id?: string; title: string; kind?: string; running?: boolean; code?: string; version?: number }) {
  const a = useStore((s) => (id ? s.artifacts[id] : undefined));
  const openId = useStore((s) => s.dock.open ? s.dock.artifact : undefined);
  const latest = a?.versions[a.versions.length - 1]?.code;
  const k = (a?.kind ?? kind ?? "html") as ArtifactKind;
  const building = running || !a;
  const lines = (latest ?? code ?? "").split("\n").length;
  const frame = useRef<HTMLIFrameElement>(null);
  // Artifact frames are heavy (React, Babel, Tailwind): only load one when it comes near the screen.
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => { const el = box.current; if (!el || near) return; const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "600px 0px" }); io.observe(el); return () => io.disconnect(); }, [near, building]);
  // Small artifacts live right in the chat; tall ones show a preview card that opens the panel.
  const [h, setH] = useState<number | null>(null);
  const [mode, setMode] = useState<"" | "inline" | "card">("");
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source === frame.current?.contentWindow && e.data?.__zeroArtifact && e.data.error) setFailed(String(e.data.error).slice(0, 160));
    if (e.source === frame.current?.contentWindow && e.data?.__zeroArtifact && typeof e.data.height === "number" && e.data.height > 0) { const v = e.data.height as number; setH(v); setMode((m) => m || (v <= INLINE_MAX ? "inline" : "card")); } };
    window.addEventListener("message", on); return () => window.removeEventListener("message", on);
  }, []);
  const page = useMemo(() => (latest && k !== "markdown" ? artifactPage(k, latest) : ""), [k, latest]);
  const inline = mode === "inline";
  const isOpen = Boolean(id && openId === id);

  if (building) return (
    <motion.div className="art-card busy" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <span className="art-card-thumb">
        {code ? <span className="art-card-tail">{code.split("\n").slice(-7).join("\n")}</span>
          : <span className="art-card-build">{[70, 92, 54, 80, 38].map((w, n) => <i key={n} style={{ width: `${w}%`, animationDelay: `${n * 0.12}s` }} />)}</span>}
      </span>
      <span className="art-card-tx">
        <b className="chat-busy">{a?.title ?? title}</b>
        <span>{code ? `Writing ${KIND_LABEL[k] ?? "artifact"} · ${lines} lines` : "Building…"}</span>
      </span>
      <span className="art-card-go"><span className="spinner" /></span>
    </motion.div>
  );

  const latestN = a?.versions.length ?? 0;
  if (version && a && version < latestN) return (
    <motion.button className="art-old" onClick={() => id && openArtifact(id)} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <span className="art-inline-ic"><ArtifactGlyph size={13} /></span><span className="trunc"><b>{a.title}</b> v{version}</span><span className="muted">Newer version below</span>
    </motion.button>
  );
  return (
    <motion.div ref={box} className={`art-inline ${inline ? "live" : "card"} ${isOpen ? "open" : ""}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <div className="art-inline-stage" style={inline ? { height: Math.min(h ?? 200, 720) } : undefined} onClick={inline ? undefined : () => id && openArtifact(id)}>
        {k === "markdown" ? <div className="art-inline-md"><Markdown text={(latest ?? "").slice(0, 900)} /></div>
          : !near ? <div className="art-inline-wait" /> : <iframe ref={frame} className={`${inline ? "" : "thumb"} ${loaded ? "ready" : ""}`} onLoad={() => setTimeout(() => setLoaded(true), 350)} tabIndex={inline ? 0 : -1} sandbox="allow-scripts allow-popups allow-forms allow-modals" srcDoc={page} title={a?.title ?? title} />}
        {k !== "markdown" && !loaded && <span className="art-inline-load"><i /><i /><i /></span>}
        {failed && <span className="art-inline-err">Couldn't render: {failed}</span>}
        {!inline && <span className="art-inline-hover"><span>Open</span></span>}
      </div>
      <div className="art-inline-foot">
        <span className="art-inline-ic"><ArtifactGlyph size={14} /></span>
        <span className="art-inline-tx"><b className="trunc">{a?.title ?? title}</b><span>{KIND_LABEL[k] ?? "Artifact"}{a && a.versions.length > 1 ? ` · v${a.versions.length}` : ""}</span></span>
        <StarButton id={a ? id : undefined} />
        <button className="art-inline-btn" onClick={() => id && openArtifact(id)}>{isOpen ? "Opened" : inline ? "Expand" : "Open"}</button>
      </div>
    </motion.div>
  );
}

/* ---------- library tab ---------- */
export function ArtifactsLibrary() {
  const all = useStore((s) => s.artifacts);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | ArtifactKind | "starred">("all");
  const list = Object.values(all).filter((a) => (!q || a.title.toLowerCase().includes(q.toLowerCase())) && (kind === "all" || (kind === "starred" ? a.starred : a.kind === kind))).sort((x, y) => Number(Boolean(y.starred)) - Number(Boolean(x.starred)) || y.at - x.at);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => { const h = (e: Event) => setOpenId((e as CustomEvent<string>).detail); window.addEventListener("zero:open-artifact", h); return () => window.removeEventListener("zero:open-artifact", h); }, []);
  const s = useStore.getState();
  return (
    <div className="art-lib">
      <div className="art-lib-h">
        <h1>Artifacts</h1>
        <div className="chat-search art-search"><Icon i={Search01Icon} size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search artifacts" /></div>
      </div>
      <div className="cx-cats">
        {(["all", "starred", "app", "react", "html", "svg", "mermaid", "markdown"] as const).map((k) => (
          <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}>{kind === k && <motion.span layoutId="art-cat" className="bg" transition={spring} />}{k === "all" ? "All" : k === "starred" ? "Starred" : KIND_LABEL[k]}</button>
        ))}
      </div>
      {!list.length && <div className="dock-empty"><ArtifactGlyph size={24} /><b>No artifacts yet</b><span>Ask for something to look at or use, like a dashboard, a weather card, a chart or a game, and it lands here.</span></div>}
      <div className="art-grid">
        <AnimatePresence initial={false}>
          {list.map((a, n) => (
            <motion.div key={a.id} layout className="art-tile" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ ...spring, delay: n * 0.02 }}>
              <button className="art-thumb" onClick={() => (a.kind === "app" ? openArtifact(a.id) : setOpenId(a.id))}>
                {a.kind === "app" ? <div className="art-thumb-app"><Icon i={AppWindowIcon} size={26} /><span>{a.app?.status === "running" ? "Running" : "App"}</span></div> : a.kind === "markdown" ? <div className="art-thumb-md"><Markdown text={a.versions[a.versions.length - 1].code.slice(0, 600)} /></div> : <iframe tabIndex={-1} sandbox="allow-scripts" srcDoc={artifactPage(a.kind, a.versions[a.versions.length - 1].code)} title={a.title} loading="lazy" />}
              </button>
              <div className="art-tile-f">
                <div className="l"><b className="trunc">{a.title}</b><span>{KIND_LABEL[a.kind]} · {new Date(a.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span></div>
                <StarButton id={a.id} />
                <button className="ib sm" title="Delete" onClick={() => { useStore.setState((st) => { const n2 = { ...st.artifacts }; delete n2[a.id]; return { artifacts: n2 }; }); s.toast({ title: "Artifact deleted", tone: "ok" }); }}><Icon i={Delete02Icon} size={13} /></button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {openId && (
          <motion.div className="scrim" onMouseDown={() => setOpenId(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="art-modal" onMouseDown={(e) => e.stopPropagation()} initial={{ opacity: 0, y: 14, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={spring}>
              <ArtifactView id={openId} onClose={() => setOpenId(null)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Agent requests: create, update, list. */
export function handleArtifactRequest(p: { op: string; id?: string; title?: string; kind?: string; code?: string; note?: string; runThread?: string }) {
  const s = useStore.getState();
  const kinds: ArtifactKind[] = ["html", "react", "svg", "markdown", "mermaid"];
  if (p.op === "list") return Object.values(s.artifacts).filter((a) => a.kind !== "app").sort((a, b) => b.at - a.at).slice(0, 40).map((a) => ({ id: a.id, title: a.title, kind: a.kind, versions: a.versions.length }));
  if (p.op === "get" && p.id) { const a = s.artifacts[p.id]; return a ? { id: a.id, title: a.title, kind: a.kind, code: a.versions[a.versions.length - 1].code } : { error: "No artifact with that id." }; }
  if (!p.code?.trim()) return { error: "An artifact needs code." };
  if (p.op === "update" && p.id) {
    const a = s.artifacts[p.id];
    if (!a) return { error: "No artifact with that id. Call artifact_list." };
    useStore.setState((st) => ({ artifacts: { ...st.artifacts, [a.id]: { ...a, title: p.title || a.title, versions: [...a.versions, { code: p.code!, at: Date.now(), note: p.note }], at: Date.now() } } }));
    return { id: a.id, version: a.versions.length + 1 };
  }
  const kind = (kinds.includes(p.kind as ArtifactKind) ? p.kind : /^\s*</.test(p.code) ? (/^\s*<svg/i.test(p.code) ? "svg" : "html") : "react") as ArtifactKind;
  const id = "art_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  useStore.setState((st) => ({ artifacts: { ...st.artifacts, [id]: { id, title: p.title || "Untitled", kind, versions: [{ code: p.code!, at: Date.now() }], cur: 0, threadId: p.runThread, at: Date.now() } } }));
  return { id, kind, version: 1 };
}
