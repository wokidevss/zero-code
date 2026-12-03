/* Woki components in React, same markup and behaviour as the library (woki-ui.css), fed with Zero's data:
   expanding search, swipe rows, hold to delete, copy that morphs into a tick, the switch, and ripple ink. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Search01Icon, Clock01Icon, Message01Icon, Delete02Icon, PinIcon, Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import type { Thread } from "../store";

/* ---------------- ripple ---------------- */
const RIPPLE = ".ui-ripple, .ob-next, .bh-new, .mk-name button"; // primary actions only: ink everywhere is noise
function rip(b: Element, cx: number, cy: number) {
  const r = b.getBoundingClientRect(), d = Math.hypot(r.width, r.height) * 2, i = document.createElement("i");
  i.className = "ui-ink"; i.style.cssText = `width:${d}px;height:${d}px;left:${cx - r.left - d / 2}px;top:${cy - r.top - d / 2}px`;
  b.appendChild(i); setTimeout(() => i.remove(), 700);
}
/** Ink spreads from exactly where you press, on every button that opts in (and Zero's main buttons). Keyboard presses ripple from the centre. */
export function useRipple() {
  useEffect(() => {
    const down = (e: PointerEvent) => { const b = (e.target as Element)?.closest?.(RIPPLE); if (b && !(b as HTMLButtonElement).disabled) rip(b, e.clientX, e.clientY); };
    const key = (e: KeyboardEvent) => { if (e.key !== "Enter" && e.key !== " ") return; const b = (e.target as Element)?.closest?.(RIPPLE); if (!b || !(b as HTMLElement).matches("button")) return; const r = b.getBoundingClientRect(); rip(b, r.left + r.width / 2, r.top + r.height / 2); };
    document.addEventListener("pointerdown", down, true); document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", down, true); document.removeEventListener("keydown", key, true); };
  }, []);
}

/* ---------------- switch ---------------- */
export function WokiSwitch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button className="ui-sw" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={(e) => { e.stopPropagation(); onChange(!on); }}>
      <span className="ui-sw-th"><svg className="on" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" /></svg><svg className="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10" /></svg></span>
    </button>
  );
}

/* ---------------- copy that becomes a tick ---------------- */
export function CopyMorph({ text, className = "ib sm", size = 14, title = "Copy" }: { text: string; className?: string; size?: number; title?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className={`${className} ui-cpy ${done ? "done" : ""}`} title={done ? "Copied" : title} onClick={() => { void navigator.clipboard?.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400); }}>
      <span className="a"><Icon i={Copy01Icon} size={size} /></span><span className="b"><Icon i={Tick02Icon} size={size} /></span>
    </button>
  );
}

/* ---------------- hold to delete ---------------- */
/** A destructive button you can't trigger by accident: hold to fill, let go to cancel. Enter or Space work too. */
export function HoldToDelete({ label, onConfirm, ms = 1200, done = "Deleted" }: { label: string; onConfirm: () => void; ms?: number; done?: string }) {
  const [state, setState] = useState<"" | "holding" | "done">("");
  const [hint, setHint] = useState("Press and hold. Let go to cancel.");
  const t = useRef(0);
  const start = (e: React.PointerEvent | React.KeyboardEvent) => {
    if (state === "done") return;
    if ("key" in e) { if (e.repeat || !["Enter", " "].includes(e.key)) return; e.preventDefault(); }
    setState("holding"); setHint("Keep holding…");
    t.current = window.setTimeout(() => { setState("done"); setHint(""); navigator.vibrate?.(15); setTimeout(onConfirm, 280); }, ms);
  };
  const stop = () => { if (state !== "holding") return; clearTimeout(t.current); setState(""); setHint("Cancelled. Nothing was deleted."); };
  return (
    <span className="ui-hold-wrap" style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
      <button type="button" className={`ui-hold ${state}`} style={{ ["--hold" as string]: `${ms}ms` }} onPointerDown={start} onKeyDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onKeyUp={stop} onBlur={stop} onContextMenu={(e) => e.preventDefault()}>
        <Icon i={Delete02Icon} size={14} /><span>{state === "done" ? done : label}</span>
      </button>
      <span className="ui-hold-hint" aria-live="polite">{hint}</span>
    </span>
  );
}

/* ---------------- swipe rows ---------------- */
/** Swipe a row left to delete or right to pin, like mail on a phone. A clear drag commits; a short one springs back. */
export function SwipeRow({ children, onLeft, onRight, pinned, leftLabel = "Delete", rightLabel = "Pin" }: { children: ReactNode; onLeft?: () => void; onRight?: () => void; pinned?: boolean; leftLabel?: string; rightLabel?: string }) {
  const li = useRef<HTMLLIElement>(null), row = useRef<HTMLDivElement>(null);
  const st = useRef({ on: false, x0: 0, dx: 0, moved: false });
  const [cls, setCls] = useState("");
  const kill = () => {
    const el = li.current!; el.classList.add("gone"); el.style.setProperty("--out", "-110%");
    setTimeout(() => { el.style.height = el.offsetHeight + "px"; requestAnimationFrame(() => el.classList.add("collapse")); setTimeout(() => onLeft?.(), 300); }, 220);
  };
  const down = (e: React.PointerEvent) => { if (e.button !== 0) return; st.current = { on: true, x0: e.clientX, dx: 0, moved: false }; };
  const move = (e: React.PointerEvent) => {
    const s = st.current; if (!s.on) return;
    s.dx = e.clientX - s.x0;
    if (!s.moved && Math.abs(s.dx) < 8) return;
    if (!s.moved) { s.moved = true; row.current!.setPointerCapture(e.pointerId); row.current!.style.transition = "none"; }
    const dx = (s.dx > 0 && !onRight) || (s.dx < 0 && !onLeft) ? s.dx * 0.25 : s.dx;
    row.current!.style.transform = `translateX(${dx}px)`;
    const w = row.current!.offsetWidth;
    setCls(`${s.dx > 20 && onRight ? "l" : ""} ${s.dx < -20 && onLeft ? "r" : ""} ${Math.abs(s.dx) > w * 0.35 ? "arm" : ""}`);
  };
  const up = () => {
    const s = st.current; if (!s.on) return; s.on = false;
    const r = row.current!; r.style.transition = "";
    if (s.moved) {
      const w = r.offsetWidth;
      if (s.dx < -w * 0.35 && onLeft) { kill(); return; }
      if (s.dx > w * 0.35 && onRight) onRight();
      r.style.transform = "";
      setTimeout(() => setCls(""), 250);
    }
  };
  // A drag shouldn't also count as a click on the row.
  const click = (e: React.MouseEvent) => { if (st.current.moved) { e.stopPropagation(); e.preventDefault(); st.current.moved = false; } };
  return (
    <li ref={li} className={`${cls} ${pinned ? "pinned" : ""}`}>
      {onRight && <span className="ui-swl-bg l"><Icon i={PinIcon} size={14} /> {pinned ? "Unpin" : rightLabel}</span>}
      {onLeft && <span className="ui-swl-bg r">{leftLabel} <Icon i={Delete02Icon} size={14} /></span>}
      <div ref={row} className="ui-swl-row" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={click}>{children}</div>
    </li>
  );
}

/* ---------------- expanding search ---------------- */
const textOf = (t: Thread) => t.turns.map((x) => (x.role === "user" ? x.text : x.blocks.filter((b) => b.k === "text").map((b) => (b as { text: string }).text).join(" "))).join(" \n ").replace(/\s+/g, " ");
const ago = (t: number) => { const s = (Date.now() - t) / 1000; return s < 3600 ? `${Math.max(1, Math.floor(s / 60))}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return i < 0 ? <>{text}</> : <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}
/** Woki's expanding search: a circle that springs open into a field, with recent chats (or matches, with what was said) underneath. Press / anywhere. */
export function ExpandSearch({ items, onOpen, placeholder = "Search chats" }: { items: Thread[]; onOpen: (id: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [kb, setKb] = useState(0);
  const wrap = useRef<HTMLDivElement>(null), inp = useRef<HTMLInputElement>(null);
  const index = useMemo(() => (open ? items.map((t) => ({ t, body: textOf(t) })) : []), [open, items]);
  const res = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return index.slice(0, 5).map((x) => ({ t: x.t, snip: "" }));
    return index.map((x) => { const tt = x.t.title.toLowerCase().includes(s); const at = x.body.toLowerCase().indexOf(s); if (!tt && at < 0) return null; return { t: x.t, snip: at >= 0 ? (at > 36 ? "…" : "") + x.body.slice(Math.max(0, at - 36), at + s.length + 56).trim() + "…" : "", sc: (tt ? 2 : 0) + (at >= 0 ? 1 : 0) }; })
      .filter(Boolean).sort((a, b) => b!.sc - a!.sc || b!.t.updated - a!.t.updated).slice(0, 8) as { t: Thread; snip: string }[];
  }, [q, index]);
  useEffect(() => setKb(0), [q]);
  useEffect(() => { if (open) setTimeout(() => inp.current?.focus(), 150); else setQ(""); }, [open]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const el = e.target as HTMLElement; if (e.key === "/" && !open && !/INPUT|TEXTAREA/.test(el.tagName) && !el.isContentEditable) { e.preventDefault(); setOpen(true); } };
    const d = (e: MouseEvent) => { if (open && !wrap.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", k); window.addEventListener("mousedown", d);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("mousedown", d); };
  }, [open]);
  const go = (id: string) => { onOpen(id); setOpen(false); };
  return (
    <div ref={wrap} className="ui-xs-row">
      <div className={`ui-xs ${open ? "open" : ""}`} style={{ flex: open ? 1 : "none" }}>
        <div className="ui-xs-b">
          <button className="ui-xs-i" aria-label={`${placeholder}, press slash`} onClick={() => setOpen(!open)}><Icon i={Search01Icon} size={16} /></button>
          <input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} tabIndex={open ? 0 : -1}
            onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); if (e.key === "ArrowDown") { e.preventDefault(); setKb((n) => Math.min(res.length - 1, n + 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setKb((n) => Math.max(0, n - 1)); } if (e.key === "Enter" && res[kb]) go(res[kb].t.id); }} />
          <kbd>/</kbd>
        </div>
        <ul className="ui-xs-r" hidden={!open}>
          <li className="h">{q.trim() ? (res.length ? `${res.length} match${res.length === 1 ? "" : "es"}` : "no chats match") : "recent"}</li>
          {res.map((r, i) => (
            <li key={r.t.id}><button className={i === kb ? "on" : ""} onMouseMove={() => setKb(i)} onClick={() => go(r.t.id)}>
              <Icon i={q.trim() ? Message01Icon : Clock01Icon} size={14} />
              <span className="xs-tx"><b><Mark text={r.t.title} q={q.trim()} /></b>{r.snip && <em><Mark text={r.snip} q={q.trim()} /></em>}</span>
              <time>{ago(r.t.updated)}</time>
            </button></li>
          ))}
        </ul>
      </div>
      {!open && <button className="xs-l" onClick={() => setOpen(true)}>{placeholder}</button>}
    </div>
  );
}
