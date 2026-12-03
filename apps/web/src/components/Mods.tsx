/* Mods: packages that restyle Zero (tokens, CSS, animated backgrounds, fonts). Anyone can turn
   built-in mods on; creating, editing and agent-made mods need Developer mode. */
import { useEffect, useRef, useState , useMemo} from "react";
import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import { Add01Icon, Delete02Icon, PencilEdit02Icon, Copy01Icon, MagicWand01Icon, PuzzleIcon, Cancel01Icon, CommandLineIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore } from "../store";
import { derive, audit, type Palette } from "../modtheme";
import { native } from "../bridge";
import { Switch, spring } from "../ui";

export type ModBackground = { kind: "none" | "gradient" | "image" | "grid" | "aurora" | "stars" | "waves"; colors?: string[]; speed?: number; opacity?: number; image?: string };
/** Art a mod adds to the app: hand-made SVG, a full HTML/CSS/JS page, or a three.js scene. Each runs in
    its own sandboxed frame (no access to Zero), never takes clicks, and sits behind or above the UI. */
export type ModLayer = { id?: string; kind: "svg" | "html" | "three"; code: string; placement?: "background" | "overlay"; opacity?: number; blend?: string };
export type Mod = { id: string; name: string; description?: string; author?: "zero" | "you" | "agent"; palette?: Palette; tokens?: Record<string, string>; css?: string; background?: ModBackground; layers?: ModLayer[]; font?: string; version?: number };

const THEME = () => { const cs = getComputedStyle(document.documentElement); const v = (n: string) => cs.getPropertyValue(n).trim(); return { bg: v("--bg"), panel: v("--panel"), ink: v("--ink"), accent: v("--ac"), dark: /dark|graphite|midnight/.test(document.documentElement.dataset.theme ?? "") }; };
/** The page a layer runs in: transparent, full size, with the theme colours and (for three) a ready scene. */
export function layerPage(l: ModLayer) {
  const theme = `<script>window.ZERO_THEME=${JSON.stringify(THEME())};</script>`;
  const base = `<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}</style>`;
  if (l.kind === "svg") return `<!doctype html><html><head><meta charset="utf-8">${base}<style>svg{position:fixed;inset:0;width:100%;height:100%}</style></head><body>${l.code}</body></html>`;
  if (l.kind === "three") return `<!doctype html><html><head><meta charset="utf-8">${base}${theme}
<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.169.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.169.0/examples/jsm/"}}</script></head><body>
<script type="module">
import * as THREE from "three";
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); renderer.setClearColor(0x000000, 0); // ambient art: 1x pixels are plenty
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 1000); camera.position.set(0, 0, 6);
const clock = new THREE.Clock(); const frames = [];
const onFrame = (fn) => frames.push(fn);
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
try {
${l.code}
} catch (e) { console.error(e); }
// About 30 fps, and nothing at all while Zero is hidden or in the background, so the art never slows the app.
let paused = false, last = -1;
addEventListener("message", (e) => { if (e.data && typeof e.data.zeroPaused === "boolean") paused = e.data.zeroPaused; });
renderer.setAnimationLoop(() => {
  if (paused || document.hidden) return;
  const t = clock.getElapsedTime(); if (last >= 0 && t - last < 1 / 30) return; last = t;
  if (!reduce) for (const f of frames) f(t);
  renderer.render(scene, camera);
});
</script></body></html>`;
  return /<html[\s>]/i.test(l.code) ? l.code.replace(/<head([^>]*)>/i, `<head$1>${theme}`) : `<!doctype html><html><head><meta charset="utf-8">${base}${theme}</head><body>${l.code}</body></html>`;
}
/** Tell art frames to pause while Zero isn't the focused window (three layers honour it; html layers may). */
function usePauseWhenBlurred(ref: React.RefObject<HTMLIFrameElement | null>) {
  useEffect(() => {
    const send = (p: boolean) => ref.current?.contentWindow?.postMessage({ zeroPaused: p }, "*");
    const blur = () => send(true), focus = () => send(false);
    addEventListener("blur", blur); addEventListener("focus", focus);
    return () => { removeEventListener("blur", blur); removeEventListener("focus", focus); };
  }, [ref]);
}
function Layer({ l, z }: { l: ModLayer; z: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  usePauseWhenBlurred(frame);
  const src = useMemo(() => (l.kind === "svg" ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(l.code)}` : ""), [l]);
  const page = useMemo(() => (l.kind === "svg" ? "" : layerPage(l)), [l]);
  const style = { opacity: l.opacity ?? 1, mixBlendMode: (l.blend as React.CSSProperties["mixBlendMode"]) ?? undefined, zIndex: z };
  return l.kind === "svg"
    ? <img className={`mod-layer ${l.placement ?? "background"}`} src={src} alt="" style={{ ...style, objectFit: "cover" }} draggable={false} />
    : <iframe ref={frame} className={`mod-layer ${l.placement ?? "background"}`} sandbox="allow-scripts" srcDoc={page} title="" tabIndex={-1} aria-hidden style={style} />;
}

/** Every token a mod sets: the full set derived from its palette, then any explicit overrides. */
export const tokensOf = (m: Mod): Record<string, string> => ({ ...(m.palette ? derive(m.palette) : {}), ...(m.tokens ?? {}) });

export const BUILTIN: Mod[] = [
  { id: "zero.horizon", name: "Horizon Grid", author: "zero", description: "Deep navy with a slow 3D grid running to the horizon.", palette: { base: "dark", bg: "#0a0e1a", side: "#070a13", accent: "#6ea8ff" }, background: { kind: "grid", colors: ["#4a7bff"], speed: 0.8, opacity: 0.55 } },
  { id: "zero.aurora", name: "Night Aurora", author: "zero", description: "Soft green and violet light drifting behind a near-black workspace.", palette: { base: "dark", bg: "#0b0e11", accent: "#4fd6aa" }, background: { kind: "aurora", colors: ["#16b98f", "#2f6bff", "#8b5cf6"], speed: 0.5, opacity: 0.5 } },
  { id: "zero.space", name: "Deep Space", author: "zero", description: "Black with a quiet starfield you drift through.", palette: { base: "dark", bg: "#05070d", ink: "#e8ecf6", accent: "#8fb4ff" }, background: { kind: "stars", colors: ["#ffffff", "#9fb8ff"], speed: 0.45, opacity: 0.85 } },
  { id: "zero.tide", name: "Tide", author: "zero", description: "Cool light theme with layered waves along the bottom.", palette: { base: "light", bg: "#f7fafc", accent: "#0e7490" }, background: { kind: "waves", colors: ["#0e7490", "#38bdf8"], speed: 0.45, opacity: 0.12 } },
  { id: "zero.paper", name: "Paper & Ink", author: "zero", description: "Warm paper, serif headings and deep ink.", palette: { base: "light", bg: "#f6f1e7", surface: "#fbf8f1", side: "#efe8da", ink: "#1f1b16", accent: "#b4532a" }, css: ".md h1, .md h2, .md h3, .set-in h1, .chat-hero h1, .home h1 { font-family: 'Iowan Old Style', 'Palatino Linotype', Georgia, serif; font-weight: 600; letter-spacing: -0.01em; }" },
  { id: "zero.graphite", name: "Graphite", author: "zero", description: "Neutral charcoal with a single warm accent. No background effect.", palette: { base: "dark", bg: "#18181b", side: "#131316", accent: "#f59e0b" } },
];

const uid = () => "mod." + Math.random().toString(36).slice(2, 8);
const NONE: string[] = [];
/** Keep mod CSS from breaking out of its <style> block. */
const safeCss = (s = "") => s.replace(/<\/?style/gi, "");
const allMods = (user: Mod[] = []) => [...BUILTIN, ...user];

/* ---------------- backgrounds (2D canvas; paused when hidden or reduced motion) ---------------- */
function Background({ bg }: { bg: ModBackground }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useStore((s) => s.appearance.reduceMotion);
  useEffect(() => {
    const c = ref.current; if (!c || ["none", "gradient", "image"].includes(bg.kind)) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    let raf = 0, t = 0, last = 0;
    const cols = bg.colors?.length ? bg.colors : ["#6ea8ff", "#111"];
    const speed = bg.speed ?? 1;
    const stars = Array.from({ length: 420 }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() }));
    const size = () => { c.width = Math.round(innerWidth * 0.75); c.height = Math.round(innerHeight * 0.75); };
    size(); addEventListener("resize", size);
    const draw = (now: number, once = false) => {
      if (!once) { raf = requestAnimationFrame(draw); if (document.hidden || !document.hasFocus() || now - last < 33) return; } // ~30fps is plenty for ambience
      last = now; if (!reduce) t += 0.016 * speed;
      const W = c.width, H = c.height;
      ctx.clearRect(0, 0, W, H);
      if (bg.kind === "grid") {
        const hz = H * 0.42; ctx.strokeStyle = cols[0]; ctx.lineWidth = 1;
        for (let i = -24; i <= 24; i++) { ctx.globalAlpha = 0.5 - Math.abs(i) / 60; ctx.beginPath(); ctx.moveTo(W / 2 + i * 6, hz); ctx.lineTo(W / 2 + i * W * 0.09, H); ctx.stroke(); }
        for (let j = 0; j < 22; j++) { const p = ((j + (t * 2) % 1) / 22); const y = hz + Math.pow(p, 2.2) * (H - hz); ctx.globalAlpha = Math.min(0.6, p * 0.9); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        const g = ctx.createLinearGradient(0, hz - 60, 0, hz + 40); g.addColorStop(0, "transparent"); g.addColorStop(1, cols[0]); ctx.globalAlpha = 0.25; ctx.fillStyle = g; ctx.fillRect(0, hz - 60, W, 100);
      } else if (bg.kind === "stars") {
        for (const s of stars) {
          s.z -= 0.0025 * speed * (reduce ? 0 : 1); if (s.z <= 0.02) { s.z = 1; s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; }
          const x = W / 2 + (s.x / s.z) * W * 0.4, y = H / 2 + (s.y / s.z) * H * 0.4; if (x < 0 || x > W || y < 0 || y > H) continue;
          ctx.globalAlpha = Math.min(1, (1 - s.z) * 1.4); ctx.fillStyle = s.z < 0.3 ? cols[1] ?? cols[0] : cols[0];
          const r = (1 - s.z) * 1.8; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
        }
      } else if (bg.kind === "aurora") {
        cols.forEach((col, i) => {
          const g = ctx.createRadialGradient(W * (0.3 + 0.4 * Math.sin(t * 0.3 + i * 2)), H * (0.25 + 0.15 * Math.cos(t * 0.25 + i)), 0, W * 0.5, H * 0.3, W * 0.6);
          g.addColorStop(0, col); g.addColorStop(1, "transparent"); ctx.globalAlpha = 0.45; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        });
      } else if (bg.kind === "waves") {
        cols.forEach((col, i) => {
          ctx.globalAlpha = 0.9; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 8) ctx.lineTo(x, H * (0.78 + i * 0.06) + Math.sin(x / (140 + i * 40) + t * (1 + i * 0.4)) * 14);
          ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
        });
      }
      ctx.globalAlpha = 1;
    };
    // Paint a first frame right away (even if the window is in the background), then animate.
    draw(performance.now(), true);
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); };
  }, [bg, reduce]);
  const style: React.CSSProperties = { opacity: bg.opacity ?? 0.6 };
  if (bg.kind === "gradient") style.background = `linear-gradient(135deg, ${(bg.colors ?? ["#1f6bff", "#8b5cf6"]).join(", ")})`;
  if (bg.kind === "image" && bg.image) { style.backgroundImage = `url("${bg.image.replace(/"/g, "")}")`; style.backgroundSize = "cover"; style.backgroundPosition = "center"; }
  return <div className="mod-bg" style={style} aria-hidden>{!["none", "gradient", "image"].includes(bg.kind) && <canvas ref={ref} />}</div>;
}

/** Applies every enabled mod: tokens and CSS in order, the last background wins. */
export function ModHost() {
  const on = useStore((s) => s.prefs.modsOn) ?? NONE;
  const user = useStore((s) => s.prefs.mods);
  const active = allMods(user).filter((m) => on.includes(m.id));
  const bg = [...active].reverse().find((m) => m.background && m.background.kind !== "none")?.background;
  const font = [...active].reverse().find((m) => m.font)?.font;
  const css = active.map((m) => { const t = tokensOf(m); return `/* ${m.name} */\n${Object.keys(t).length ? `:root, :root[data-theme] { ${Object.entries(t).filter(([k]) => /^--[\w-]+$/.test(k) || k === "color-scheme").map(([k, v]) => `${k}: ${String(v).replace(/[;{}<>]/g, "")};`).join(" ")} }` : ""}\n${safeCss(m.css)}`; }).join("\n") + (font ? `\nbody, .window { font-family: ${font.replace(/[;{}<>]/g, "")}, var(--font); }` : "");
  // Native window controls follow the mod's light or dark base, and return to the app theme after.
  // The window buttons follow the mod (its base and sidebar colour). Runs after App's own theme effect on the
  // next tick, so the app theme never paints them back to light under a dark mod.
  const themed = [...active].reverse().find((m) => m.palette);
  const base = themed?.palette?.base, side = themed ? tokensOf(themed)["--side"] : undefined;
  const appTheme = useStore((s) => s.appearance.theme);
  useEffect(() => {
    if (!base) return;
    const t = setTimeout(() => native?.setTheme(base, side), 0);
    return () => { clearTimeout(t); native?.setTheme(appTheme); };
  }, [base, side, appTheme]);
  const layers = active.flatMap((m) => m.layers ?? []);
  const behind = layers.filter((l) => (l.placement ?? "background") === "background");
  const above = layers.filter((l) => l.placement === "overlay");
  useEffect(() => { document.documentElement.classList.toggle("has-mod-bg", Boolean(bg) || behind.length > 0); }, [bg, behind.length]);
  // Escape hatch for a mod that makes Zero unreadable: Ctrl+Alt+M turns every mod off, and again brings them back.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !e.altKey || e.key.toLowerCase() !== "m") return;
      e.preventDefault();
      const st = useStore.getState(); const cur = st.prefs.modsOn ?? [];
      if (cur.length) { sessionStorage.setItem("zero.modsOff", JSON.stringify(cur)); st.setPrefs({ modsOn: [] }); st.toast({ title: "Mods turned off", body: "Press Ctrl+Alt+M again to bring them back.", tone: "ok" }); }
      else { const prev = JSON.parse(sessionStorage.getItem("zero.modsOff") ?? "[]") as string[]; if (prev.length) { st.setPrefs({ modsOn: prev }); sessionStorage.removeItem("zero.modsOff"); } }
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  // Art goes straight into <body>, outside .window. Inside it, a positioned layer paints over every
  // non-positioned element of the app (most of the UI), which hid chats and made views look stuck.
  return (
    <>
      <style id="zero-mods">{css}</style>
      {createPortal(
        <>
          {bg && <Background bg={bg} />}
          {behind.map((l, i) => <Layer key={(l.id ?? "") + i + l.code.length} l={l} z={0} />)}
          {above.map((l, i) => <Layer key={(l.id ?? "") + i + l.code.length} l={{ ...l, opacity: Math.min(l.opacity ?? 0.25, 0.35) }} z={190} />)}
        </>,
        document.body,
      )}
    </>
  );
}

/* ---------------- settings ---------------- */
function Swatch({ m }: { m: Mod }) {
  const t = tokensOf(m);
  const c = m.background?.colors ?? [];
  return (
    <div className="mod-sw" style={{ background: m.background?.kind === "gradient" ? `linear-gradient(135deg, ${c.join(",")})` : t["--bg"] ?? "var(--sunk)" }}>
      {m.background && m.background.kind !== "none" && <span className={`mod-sw-fx ${m.background.kind}`} style={{ ["--c1" as string]: c[0] ?? "#6ea8ff", ["--c2" as string]: c[1] ?? c[0] ?? "#9b5cff" }} />}
      <span className="mod-sw-side" style={{ background: t["--side"] ?? "transparent" }} />
      <span className="mod-sw-panel" style={{ background: t["--panel"] ?? "var(--panel)" }}><i style={{ background: t["--ink"] ?? "var(--ink)" }} /><i style={{ background: t["--ac"] ?? "var(--ac)" }} /></span>
    </div>
  );
}

export function ModsSettings() {
  const s = useStore();
  const dev = Boolean(s.prefs.devMode);
  const on = s.prefs.modsOn ?? [];
  const user = s.prefs.mods ?? [];
  const [edit, setEdit] = useState<{ text: string; id?: string; err?: string } | null>(null);
  const toggle = (id: string, v: boolean) => s.setPrefs({ modsOn: v ? [...on.filter((x) => x !== id), id] : on.filter((x) => x !== id) });
  const save = () => {
    try {
      const m = JSON.parse(edit!.text) as Mod;
      if (!m.name) throw new Error("A mod needs a name.");
      const id = edit!.id && !edit!.id.startsWith("zero.") ? edit!.id : m.id && !m.id.startsWith("zero.") ? m.id : uid();
      s.setPrefs({ mods: [...user.filter((x) => x.id !== id), { ...m, id, author: m.author === "agent" ? "agent" : "you" }] });
      toggle(id, true);
      setEdit(null);
    } catch (e) { setEdit((x) => x && { ...x, err: (e as Error).message }); }
  };
  const create = () => { s.setMode("chat"); setTimeout(() => s.newChat("Create a Zero mod for me: "), 50); };
  return (
    <>
      <div className="set-title"><h1>Mods</h1>
        {dev && <button className="btn" onClick={() => setEdit({ text: JSON.stringify({ name: "My mod", description: "", palette: { base: "dark", bg: "#0e1117", accent: "#6ea8ff" }, background: { kind: "aurora", colors: ["#3a7bff", "#9b5cff"], speed: 0.5, opacity: 0.35 } }, null, 2) })}><Icon i={Add01Icon} size={13} /> New mod</button>}
      </div>
      <p className="lead">Mods restyle Zero: colours for every surface, chat and sidebar, fonts, custom CSS and animated backgrounds. Turn several on; later ones win.</p>
      {!dev && (
        <div className="mod-dev">
          <Icon i={CommandLineIcon} size={18} />
          <div className="l"><b>Developer mode is off</b><span>You can use the built-in mods. Turn on Developer mode to create and edit mods, and to let agents build them for you.</span></div>
          <button className="btn ink" onClick={() => s.openSettings("experimental")}>Turn it on</button>
        </div>
      )}
      {dev && (
        <button className="mod-agent" onClick={create}>
          <span className="ico"><Icon i={MagicWand01Icon} size={16} /></span>
          <span className="l"><b>Describe a mod and an agent builds it</b><span>“A cosy dark theme with amber accents and slow drifting stars”</span></span>
        </button>
      )}
      <div className="mod-grid">
        {allMods(user).map((m, i) => (
          <motion.div key={m.id} className={`mod-card ${on.includes(m.id) ? "on" : ""}`} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.03 }}>
            <Swatch m={m} />
            <div className="mod-tx">
              <div className="mod-h"><b className="trunc">{m.name}</b><Switch on={on.includes(m.id)} onChange={(v) => toggle(m.id, v)} /></div>
              <span className="mod-d">{m.description || "No description"}</span>
              <div className="mod-f">
                <span className="mod-by">{m.author === "zero" ? "Built in" : m.author === "agent" ? "Made by an agent" : "Yours"}</span>
                <span className="grow" />
                {dev && <button className="ib sm" title={m.author === "zero" ? "Duplicate and edit" : "Edit"} onClick={() => setEdit({ text: JSON.stringify({ ...m, id: undefined, author: undefined }, null, 2), id: m.author === "zero" ? undefined : m.id })}><Icon i={m.author === "zero" ? Copy01Icon : PencilEdit02Icon} size={13} /></button>}
                {m.author !== "zero" && <button className="ib sm" title="Delete" onClick={() => { s.setPrefs({ mods: user.filter((x) => x.id !== m.id), modsOn: on.filter((x) => x !== m.id) }); }}><Icon i={Delete02Icon} size={13} /></button>}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      <AnimatePresence>
        {edit && (
          <motion.div className="scrim" onMouseDown={() => setEdit(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="mod-edit" onMouseDown={(e) => e.stopPropagation()} initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={spring}>
              <div className="mod-edit-h"><Icon i={PuzzleIcon} size={15} /><b>{edit.id ? "Edit mod" : "New mod"}</b><span className="grow" /><button className="ib sm" onClick={() => setEdit(null)}><Icon i={Cancel01Icon} size={14} /></button></div>
              <p className="fld-help">JSON with <code>name</code>, <code>description</code>, <code>tokens</code> (CSS variables such as --bg, --panel, --ink, --ac, --side), <code>css</code>, <code>font</code> and <code>background</code> (kind: grid, aurora, stars, waves, gradient or image, plus colors, speed, opacity).</p>
              <textarea className="input mono mod-json" spellCheck={false} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value, err: undefined })} />
              {edit.err && <div className="ac-err">{edit.err}</div>}
              <div className="mod-edit-f"><button className="btn ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn ink" onClick={save}>Save and apply</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export function ExperimentalSettings() {
  const s = useStore();
  return (
    <>
      <div className="set-title"><h1>Experimental</h1></div>
      <p className="lead">Early features. They work, but they may change.</p>
      <div className="set-card">
        <div className="set-row"><div className="l"><div className="n">Developer mode</div><div className="d">Create and edit mods, and let agents build and apply mods for you.</div></div><Switch on={Boolean(s.prefs.devMode)} onChange={(v) => { s.setPrefs({ devMode: v }); if (v) s.toast({ title: "Developer mode is on", body: "Agents can now create and apply mods.", tone: "ok" }); }} /></div>
        <div className="set-row"><div className="l"><div className="n">Entity pages</div><div className="d">Important names in replies get a dotted underline; click one for a short page with images and key facts, written live.</div></div><Switch on={s.prefs.entities !== false} onChange={(v) => s.setPrefs({ entities: v })} /></div>
        <div className="set-row"><div className="l"><div className="n">Automatic context compaction</div><div className="d">Summarise long conversations before they fill the model’s context, then continue from the summary.</div></div><Switch on={s.prefs.autoCompact !== false} onChange={(v) => s.setPrefs({ autoCompact: v })} /></div>
      </div>
    </>
  );
}

/** Agent requests (mod_list, mod_save, mod_toggle, mod_remove), gated on Developer mode. */
export function handleModRequest(p: { op: string; mod?: Mod; id?: string; on?: boolean }) {
  const s = useStore.getState();
  if (p.op === "guide") return { guide: MOD_GUIDE, builtIns: BUILTIN.map((m) => ({ name: m.name, palette: m.palette, background: m.background })) };
  if (p.op === "view") {
    const v = (p as { view?: string }).view;
    const st = useStore.getState();
    if (v === "back") { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); return { ok: true }; }
    if (v === "settings") st.openSettings("appearance");
    else if (v === "home") st.open({ kind: "home", ref: "" });
    else if (v === "menu") { const b = document.querySelector<HTMLButtonElement>(".cbtn .m-name")?.closest("button"); b?.click(); }
    else { const t = Object.values(st.threads).sort((a, b) => b.updated - a.updated)[0]; if (t) st.open({ kind: "thread", ref: t.id }); }
    return { ok: true };
  }
  const user0 = s.prefs.mods ?? [];
  const on0 = s.prefs.modsOn ?? [];
  if (p.op === "list") return { devMode: Boolean(s.prefs.devMode), mods: allMods(user0).map((m) => ({ id: m.id, name: m.name, description: m.description, on: on0.includes(m.id), author: m.author, palette: m.palette, background: m.background?.kind })) };
  if (p.op === "toggle" && p.id) {
    if (!allMods(user0).some((m) => m.id === p.id)) return { error: "No mod with that id. Call mod_list." };
    s.setPrefs({ modsOn: p.on === false ? on0.filter((x) => x !== p.id) : [...on0.filter((x) => x !== p.id), p.id] });
    return { ok: true, on: p.on !== false };
  }
  if (!s.prefs.devMode) {
    s.toast({ title: "An agent wants to change Zero's look", body: "Mods need Developer mode. Click to open Settings › Experimental.", tone: "ask", tab: { kind: "settings", ref: "" } });
    s.set({ settingsSection: "experimental" } as never);
    return { needsDevMode: true, message: "Developer mode is off, so mods can't be changed. Tell the user to turn on Developer mode in Settings › Experimental (Zero has shown them a shortcut), and ask them to reply when it's on so you can continue." };
  }
  const user = s.prefs.mods ?? [];
  const on = s.prefs.modsOn ?? [];
  if (p.op === "list") return allMods(user).map((m) => ({ id: m.id, name: m.name, description: m.description, on: on.includes(m.id), author: m.author }));
  if (p.op === "save") {
    const m = p.mod; if (!m?.name) return { error: "A mod needs at least a name." };
    const id = m.id && !m.id.startsWith("zero.") && user.some((x) => x.id === m.id) ? m.id : uid();
    s.setPrefs({ mods: [...user.filter((x) => x.id !== id), { ...m, id, author: "agent" }], modsOn: [...on.filter((x) => x !== id), id] });
    s.toast({ title: `Mod applied: ${m.name}`, body: "Ctrl+Alt+M turns all mods off. Manage them in Settings › Mods.", tone: "ok" });
    const problems = [...audit(tokensOf(m)), ...auditArt(m)];
    return { id, applied: true, problems, next: problems.length ? "Fix these, save again, then check with mod_preview." : "Check it with mod_preview (screenshots of Zero) and fix anything that looks off." };
  }
  if (p.op === "toggle" && p.id) { s.setPrefs({ modsOn: p.on === false ? on.filter((x) => x !== p.id) : [...on.filter((x) => x !== p.id), p.id] }); return { ok: true }; }
  if (p.op === "remove" && p.id) { if (p.id.startsWith("zero.")) return { error: "Built-in mods can only be turned off." }; s.setPrefs({ mods: user.filter((x) => x.id !== p.id), modsOn: on.filter((x) => x !== p.id) }); return { ok: true }; }
  return { error: "Unknown mod operation" };
}

/** Art that tends to drown the interface: loud backgrounds, heavy overlays, scenes that ignore the palette. */
function auditArt(m: Mod): string[] {
  const out: string[] = [];
  const p = m.palette;
  for (const l of m.layers ?? []) {
    const what = `The ${l.kind} layer`;
    if (l.placement === "overlay" && (l.opacity ?? 1) > 0.3) out.push(`${what} is an overlay at opacity ${l.opacity ?? 1}; overlays cover text. Use 0.1 to 0.3 and keep the art to edges or corners (Zero caps it at 0.35).`);
    if ((l.placement ?? "background") === "background" && (l.opacity ?? 1) > 0.85) out.push(`${what} is at full strength behind the UI. Lower its opacity to 0.5 to 0.8, keep bright shapes away from the centre where chats and the composer sit, and check with mod_preview.`);
    if (l.kind === "three" && !/ZERO_THEME|0x[0-9a-f]{6}/i.test(l.code)) out.push(`${what} doesn't use the palette. Read window.ZERO_THEME (bg, panel, ink, accent) so the scene matches the app.`);
    if (l.kind === "three" && p?.base === "dark" && /0x(f[0-9a-f]|e[8-9a-f])[0-9a-f]{4}/i.test(l.code)) out.push(`${what} uses near-white materials on a dark theme. Large bright shapes (snow, sky, moon) glare behind text: darken them toward the bg colour or keep them small and low in the frame.`);
  }
  if (m.background?.kind === "image" && (m.background.opacity ?? 0.6) > 0.45) out.push("The image background is strong; use opacity 0.2 to 0.4 so text stays readable.");
  return out;
}

/** Everything an agent needs to make a good mod, returned by the mod_guide tool. */
export const MOD_GUIDE = `Zero mods restyle the whole app. Start from a palette; Zero derives every colour token from it so hover, borders, muted text, shadows and code colours all match.

Layers (for real art, not just colours): "layers": [{ "kind": "svg" | "html" | "three", "code": "…", "placement": "background" | "overlay", "opacity"?: 0-1, "blend"?: "screen" | "multiply" | … }]
- svg: a complete <svg> you draw by hand (gradients, patterns, illustrations), scaled to cover the window.
- html: a full page (HTML, CSS and JS) rendered full-window, e.g. animated canvas, CSS art, particles.
- three: JavaScript run inside a ready three.js scene. You get THREE, scene, camera (at z 6), renderer (transparent), clock and onFrame(t => …) for animation. Add meshes, lights and fog; keep it light (under ~5k triangles) and slow-moving.
- window.ZERO_THEME = { bg, panel, ink, accent, dark } is available in html and three layers, so art follows the palette.
- Background layers sit behind the interface (panels become slightly see-through); overlay layers sit above it and must stay subtle (opacity 0.1 to 0.3, edges or corners only), because they cover text.
- Layers never receive clicks and cannot reach Zero, files or the network beyond public CDNs.
- Respect reduced motion; three layers stop animating automatically when it is on.
- After saving, always check with mod_preview on home, chat and settings: text must stay readable over the art.
- The chat column, composer and sidebar sit in the middle and on the left. Keep busy or bright parts of a scene (snow fields, moons, glowing buildings, planets) low, small or at the edges, and darken everything toward bg: think "wallpaper behind a document", not a poster.
- Background panels are about 75% opaque over art, cards and the composer are solid. Bright art still shows through as a glare, so match the art's brightness to the base: on dark bases keep it dim, on light bases keep it pale.
- three: set renderer.toneMappingExposure low (0.6 to 0.9), use fog in the bg colour, avoid full-white materials, and keep the camera still or slow.
- Never cover the whole window with a solid shape (a backdrop plane, a ground that fills the frame): leave the bg colour to show.
- Ctrl+Alt+M turns every mod off. Tell the user about it when you apply a bold mod.

Shape:
{ "name": "…", "description": "one line",
  "palette": { "base": "dark" | "light", "bg": "#hex", "accent": "#hex", "ink"?: "#hex", "surface"?: "#hex (cards, composer)", "side"?: "#hex (sidebar)" },
  "tokens"?: { "--token": "value" }   // only to override a derived token
  "css"?: "extra CSS",                  // optional, keep it small
  "font"?: "CSS font-family",
  "background"?: { "kind": "grid" | "aurora" | "stars" | "waves" | "gradient" | "image", "colors": ["#hex", …], "speed": 0.2-1.5, "opacity": 0-1, "image"?: "https url" } }

Tokens Zero derives (override sparingly): --bg page, --side sidebar and title bar, --panel cards/composer/menus, --raise popovers and dialogs, --sunk/--sunk-2 wells and code blocks, --hover/--press interaction fills, --line/--line-2 borders, --ink/--ink-2/--ink-3/--ink-4 text from strongest to faintest, --on-ink text on --ink buttons, --ac/--ac-2 accent, --add/--del/--warn status colours, --sh-1/--sh-2/--sh-pop shadows, --code-* syntax colours.

Useful selectors for css: .titlebar, .side (sidebar), .tabs/.tab, .main, .composer, .msg-user (user bubbles), .msg-ai, .md (rendered replies), .step-row (tool steps), .dock (right panel), .set-in (settings), .btn, .btn.ink (primary buttons), .pop (menus), .ui-toast.

Rules for a mod people will actually keep:
1. Pick base first. Dark: bg between #05070d and #1c1c22; light: bg between #f2f2f2 and #ffffff. Don't set ink unless you need a tint; the default reads well.
2. One accent. It must read on bg (Zero nudges it if not) and suit the mood. Avoid neon on light bases.
3. Backgrounds sit behind the UI at low strength: grid/aurora 0.3-0.45, stars 0.6-0.9, waves 0.08-0.15 on light. Text must stay readable everywhere; surfaces become slightly translucent automatically.
4. Never hard-code white or black text in css; use var(--ink) and var(--on-ink) so the mod survives every state.
5. Check edge cases: menus and popovers (--raise), selected tabs and sidebar rows (--press), code blocks (--sunk), toasts, approval cards, settings, the composer while an agent runs, and both empty and busy chats.
6. Fonts: only system fonts or ones that already ship (Inter, JetBrains Mono); otherwise the fallback shows.
7. mod_save returns "problems": fix every one before you finish. Then call mod_preview to see Zero with the mod applied, look for problems (low contrast, mismatched panels, glaring backgrounds), fix them, and save again. Two or three passes is normal.`;
