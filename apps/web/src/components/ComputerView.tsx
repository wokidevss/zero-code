/* Computer use, made visible. One screen component (frames that crossfade, the agent's own cursor that glides
   to where it acts, a ripple where it clicks) used for the user's computer, bots' computers and the chat.
   In the chat, consecutive computer steps become one card: what it is doing, the screen, and the steps. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ComputerIcon, StopIcon, ArrowDown01Icon, Cursor01Icon, KeyboardIcon, Globe02Icon, ViewIcon, AppWindowIcon, Search01Icon, CommandLineIcon, Cancel01Icon, ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { useStore, type Block, type Shot, type Thread } from "../store";
import { Shimmer } from "../effects";
import { spring } from "../ui";

type ToolB = Extract<Block, { k: "tool" }>;
export type Cursor = { x: number; y: number; click?: boolean } | undefined;

/* ---------------- the screen ---------------- */
/** A live screen: the newest frame fades in over the last one; the agent's cursor glides and ripples on click. */
export function LiveScreen({ src, cursor, label = "Zero", tint, working, className = "", children, onClick, fit = "contain" }: { src?: string; cursor?: Cursor; label?: string; tint?: string; working?: boolean; className?: string; children?: ReactNode; onClick?: () => void; fit?: "contain" | "cover" }) {
  const [frames, setFrames] = useState<string[]>(src ? [src] : []);
  useEffect(() => { if (src && src !== frames[frames.length - 1]) setFrames((f) => [...f.slice(-1), src]); }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ripple, setRipple] = useState(0);
  const last = useRef("");
  useEffect(() => { if (!cursor?.click) return; const k = `${cursor.x.toFixed(3)},${cursor.y.toFixed(3)}`; if (k !== last.current) { last.current = k; setRipple((n) => n + 1); } }, [cursor]);
  return (
    <div className={`lsc ${working ? "working" : ""} ${className}`} onClick={onClick} style={{ ["--lsc-tint" as string]: tint }}>
      {frames.map((f, i) => (
        <motion.img key={f} src={f} alt="" draggable={false} className={fit} initial={i === 0 && frames.length === 1 ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.22 }} />
      ))}
      {!frames.length && <div className="lsc-empty"><Shimmer>Waiting for the screen</Shimmer></div>}
      {cursor && frames.length > 0 && (
        <motion.div className="lsc-cursor" initial={false} animate={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }} transition={{ type: "spring", stiffness: 170, damping: 24, mass: 0.9 }}>
          <AnimatePresence>{ripple > 0 && <motion.span key={ripple} className="lsc-ripple" initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 1.9, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: "easeOut" }} />}</AnimatePresence>
          {/* An OS-style pointer (white, dark outline, soft shadow) that dips when it clicks. */}
          <motion.svg key={"p" + ripple} className="lsc-ptr" width="22" height="26" viewBox="0 0 22 26" aria-hidden initial={ripple ? { scale: 0.82 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 16 }}>
            <path d="M3 2.2v18.6c0 .6.7.9 1.1.5l4.3-4.2 2.9 6.6c.2.4.7.6 1.1.4l2.3-1c.4-.2.6-.7.4-1.1l-2.9-6.5 6.1-.1c.6 0 .9-.7.4-1.1L4.1 1.6C3.7 1.2 3 1.5 3 2.2z" fill="#fff" stroke="#16181d" strokeWidth="1.5" strokeLinejoin="round" />
          </motion.svg>
          <span className="lsc-tag">{label}</span>
        </motion.div>
      )}
      {children}
    </div>
  );
}

/* ---------------- step text ---------------- */
const short = (s: unknown, n = 42) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const host = (u: unknown) => { try { return new URL(String(u)).hostname.replace(/^www\./, ""); } catch { return short(u, 30); } };
export function stepOf(b: ToolB): { icon: IconData; text: string; mono?: boolean } {
  const n = b.name.replace(/^mcp__\w+?__/, "");
  const a = b.input as Record<string, unknown>;
  if (n === "bot_shell") return { icon: CommandLineIcon, text: short(a.command, 60), mono: true };
  if (n === "share_screenshot") return { icon: ViewIcon, text: a.caption ? `Shared “${short(a.caption, 40)}”` : "Shared a screenshot" };
  if (typeof a.intent === "string" && a.intent.trim()) return { icon: iconFor(String(a.action)), text: a.intent.trim() };
  const act = String(a.action ?? "");
  const t: Record<string, string> = {
    screenshot: "Looked at the screen", window_screenshot: `Looked at ${short(a.window, 28) || "a window"}`, apps: "Checked your apps", windows: "Checked open windows",
    launch: `Opened ${short(a.app || host(a.url), 30)}${a.profile ? ` (${short(a.profile, 20)})` : ""}`, focus: `Switched to ${short(a.window, 28)}`, ui: `Read ${short(a.window, 28) || "the window"}`,
    press: "Pressed a control", fill: `Filled in “${short(a.text, 24)}”`, click: "Clicked", double_click: "Double-clicked", right_click: "Right-clicked", type: `Typed “${short(a.text, 30)}”`,
    key: `Pressed ${short(a.keys ?? a.text, 20)}`, scroll: `Scrolled ${a.direction ?? "down"}`, drag: "Dragged", open: `Opened ${host(a.url)}`, wait: "Waited", zoom: "Looked closer", move: "Moved the pointer",
  };
  return { icon: iconFor(act), text: t[act] ?? (act ? act.replace(/_/g, " ") : "Used the computer") };
}
function iconFor(act: string): IconData {
  if (/click|press|move|drag/.test(act)) return Cursor01Icon;
  if (/type|fill|key/.test(act)) return KeyboardIcon;
  if (/open/.test(act)) return Globe02Icon;
  if (/launch|focus/.test(act)) return AppWindowIcon;
  if (/apps|windows/.test(act)) return Search01Icon;
  return ViewIcon;
}
export const isComputerTool = (name: string) => /(^|__)(computer|own_computer|bot_computer|bot_shell|share_screenshot)$/.test(name) || /cua_repl/.test(name);

/* ---------------- in the chat ---------------- */
/** Consecutive computer steps as one card: the screen and the steps, live while it works, folded when done. */
export function ComputerCard({ items: all0, thread, running, who }: { items: Block[]; thread: Thread; running: boolean; who?: { name: string; avatar?: ReactNode; tint?: string } }) {
  const items = all0.filter((b) => (b.k === "tool" && !/share_screenshot$/.test(b.name)) || (b.k === "text" && b.text.trim())) as (ToolB | { k: "text"; text: string })[];
  const steps = items.filter((b): b is ToolB => b.k === "tool");
  const shots = useMemo(() => steps.flatMap((b) => (b.shots ?? []).map((s) => ({ ...s, b }))), [steps]);
  const latest = shots[shots.length - 1];
  const live = running && steps.some((b) => !b.done);
  const [open, setOpen] = useState(live);
  const [all, setAll] = useState(false);
  const [view, setView] = useState<number | null>(null);
  useEffect(() => { if (live) setOpen(true); }, [live]);
  const cur = steps[steps.length - 1];
  const now = cur ? stepOf(cur).text : "";
  const where = who ? `${who.name}'s computer` : steps.some((b) => /own_computer$/.test(b.name)) ? "Zero's computer" : "your computer";
  const shown = all ? items : items.slice(-6);
  return (
    <motion.div className={`ccd ${live ? "live" : ""} ${open ? "open" : ""}`} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <button className="ccd-h" onClick={() => setOpen(!open)}>
        <span className="ccd-ic">{who?.avatar ?? <Icon i={ComputerIcon} size={15} />}</span>
        <span className="ccd-t">
          <b>{live ? `Using ${where}` : `Used ${where}`}</b>
          <span>{live ? <Shimmer>{now || "Working"}</Shimmer> : `${steps.length} step${steps.length === 1 ? "" : "s"}${latest ? "" : ""}`}</span>
        </span>
        {!open && shots.length > 0 && <span className="ccd-strip">{shots.slice(-3).map((s, i) => <img key={i} src={s.url} alt="" />)}</span>}
        {live && <span className="ccd-stop" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); useStore.getState().stop(thread.id); }}><Icon i={StopIcon} size={11} /> Stop</span>}
        <Icon i={ArrowDown01Icon} size={13} className={`ccd-chev ${open ? "up" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="ccd-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}>
            {latest && (
              <LiveScreen src={latest.url} cursor={latest.cursor} working={live} label={who?.name ?? "Zero"} tint={who?.tint} className="ccd-screen" onClick={() => setView(shots.length - 1)}>
                {live && <motion.span key={now} className="lsc-say" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>{now}</motion.span>}
              </LiveScreen>
            )}
            <ol className="ccd-steps">
              {items.length > shown.length && <li className="ccd-more"><button onClick={() => setAll(true)}>Show {items.length - shown.length} earlier</button></li>}
              {shown.map((b, n) => {
                if (b.k === "text") return <motion.li key={"n" + n + b.text.slice(0, 12)} className="ccd-note" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{b.text.trim().replace(/\s+/g, " ")}</motion.li>;
                const s = stepOf(b);
                const shot = b.shots?.[b.shots.length - 1];
                const idx = shot ? shots.findIndex((x) => x.url === shot.url) : -1;
                const active = live && !b.done;
                const failed = b.done && b.ok === false;
                return (
                  <motion.li key={b.id} className={`${active ? "on" : ""} ${failed ? "bad" : ""}`} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={spring}>
                    <span className="ccd-dot"><Icon i={s.icon} size={12} /></span>
                    <span className={`ccd-txt ${s.mono ? "mono" : ""}`}>{active ? <Shimmer>{s.text}</Shimmer> : s.text}{failed && <em> · didn't work</em>}</span>
                    {shot && <button className="ccd-th" onClick={() => setView(idx)}><img src={shot.url} alt="" /></button>}
                  </motion.li>
                );
              })}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
      {view !== null && shots[view] && <Lightbox items={shots.map((s) => ({ url: s.url, caption: stepOf(s.b).text, cursor: s.cursor }))} at={view} onClose={() => setView(null)} label={who?.name} />}
    </motion.div>
  );
}

/** A screenshot the agent chose to show (share_screenshot), or one under a browser step. */
export function ShotFigure({ url, caption }: { url: string; caption?: string }) {
  const [big, setBig] = useState(false);
  return (
    <>
      <motion.figure className="shot" initial={{ opacity: 0, y: 8, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring}>
        <button onClick={() => setBig(true)}><img src={url} alt={caption || "Screenshot"} /></button>
        {caption && <figcaption>{caption}</figcaption>}
      </motion.figure>
      {big && <Lightbox items={[{ url, caption }]} at={0} onClose={() => setBig(false)} />}
    </>
  );
}

/** Screenshots, big. Arrow keys step through them; Escape closes. */
export function Lightbox({ items, at, onClose, label }: { items: { url: string; caption?: string; cursor?: Cursor }[]; at: number; onClose: () => void; label?: string }) {
  const [i, setI] = useState(at);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1)); if (e.key === "ArrowRight") setI((n) => Math.min(items.length - 1, n + 1)); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [items.length, onClose]);
  const it = items[i];
  return createPortal(
    <motion.div className="lbx" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.div className="lbx-in" initial={{ scale: 0.97, y: 8 }} animate={{ scale: 1, y: 0 }} transition={spring}>
        <LiveScreen src={it.url} cursor={it.cursor} label={label ?? "Zero"} className="lbx-screen" />
        <div className="lbx-f">
          <span>{it.caption}</span>
          {items.length > 1 && <span className="lbx-n"><button className="ib sm" disabled={i === 0} onClick={() => setI(i - 1)}><Icon i={ArrowLeft01Icon} size={13} /></button>{i + 1} / {items.length}<button className="ib sm" disabled={i === items.length - 1} onClick={() => setI(i + 1)}><Icon i={ArrowRight01Icon} size={13} /></button></span>}
          <button className="ib sm" onClick={onClose}><Icon i={Cancel01Icon} size={13} /></button>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

