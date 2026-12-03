/* Search chats: a quiet row in the sidebar (same as its neighbours) that opens a centred dialog.
   Left: results grouped by date, the match highlighted in the title or in what was said.
   Right: a preview of the highlighted chat, scrolled to the match. Arrows move, Enter opens, Esc closes. */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Search01Icon, Message01Icon, Cancel01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import type { Thread } from "../store";

const textOf = (t: Thread) => t.turns.map((x) => (x.role === "user" ? x.text : x.blocks.filter((b) => b.k === "text").map((b) => (b as { text: string }).text).join(" "))).join(" \n ").replace(/\s+/g, " ");
const bucket = (t: number) => {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const day = 864e5;
  if (t >= d.getTime()) return "Today";
  if (t >= d.getTime() - day) return "Yesterday";
  if (t >= d.getTime() - 7 * day) return "Previous 7 days";
  if (t >= d.getTime() - 30 * day) return "Previous 30 days";
  return "Older";
};
const when = (t: number) => { const s = (Date.now() - t) / 1000; return s < 3600 ? `${Math.max(1, Math.floor(s / 60))}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : s < 7 * 86400 ? `${Math.floor(s / 86400)}d` : new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" }); };

function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

type Hit = { t: Thread; snip: string };

export function ChatSearchRow({ items, onOpen }: { items: Thread[]; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(el.tagName) && !el.isContentEditable) { e.preventDefault(); setOpen(true); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  return (
    <>
      <button className={`nav-row ${open ? "active" : ""}`} onClick={() => setOpen(true)}><Icon i={Search01Icon} size={16} /> Search chats <span className="r"><span className="kbd">/</span></span></button>
      {createPortal(<AnimatePresence>{open && <ChatSearch items={items} onOpen={(id) => { setOpen(false); onOpen(id); }} onClose={() => setOpen(false)} />}</AnimatePresence>, document.body)}
    </>
  );
}

function ChatSearch({ items, onOpen, onClose }: { items: Thread[]; onOpen: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inp = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const index = useMemo(() => items.map((t) => ({ t, body: textOf(t) })), [items]);
  const term = q.trim();
  const hits = useMemo<Hit[]>(() => {
    const s = term.toLowerCase();
    if (!s) return index.slice(0, 40).map((x) => ({ t: x.t, snip: "" }));
    return index
      .map((x) => {
        const inTitle = x.t.title.toLowerCase().includes(s);
        const at = x.body.toLowerCase().indexOf(s);
        if (!inTitle && at < 0) return null;
        const snip = at >= 0 ? (at > 42 ? "…" : "") + x.body.slice(Math.max(0, at - 42), at + s.length + 70).trim() + "…" : "";
        return { t: x.t, snip, score: (inTitle ? 2 : 0) + (at >= 0 ? 1 : 0) };
      })
      .filter((x): x is Hit & { score: number } => !!x)
      .sort((a, b) => b.score - a.score || b.t.updated - a.t.updated)
      .slice(0, 40);
  }, [term, index]);
  // Grouped by date while browsing; by relevance (one group) while searching.
  const groups = useMemo(() => {
    if (term) return [["Results", hits] as const];
    const g = new Map<string, Hit[]>();
    hits.forEach((h) => { const k = bucket(h.t.updated); g.set(k, [...(g.get(k) ?? []), h]); });
    return [...g.entries()];
  }, [hits, term]);
  useEffect(() => setSel(0), [term]);
  useEffect(() => { inp.current?.focus(); }, []);
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" }); }, [sel]);
  const cur = hits[sel]?.t;

  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((i) => Math.min(hits.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter" && cur) { e.preventDefault(); onOpen(cur.id); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };

  let n = -1;
  return (
    <motion.div className="cs-scrim" onMouseDown={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.14 } }}>
      <motion.div className="cs" role="dialog" aria-label="Search chats" onMouseDown={(e) => e.stopPropagation()} onKeyDown={key}
        initial={{ opacity: 0, y: -8, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.99, transition: { duration: 0.12 } }}
        transition={{ type: "spring", stiffness: 520, damping: 38 }}>
        <div className="cs-in">
          <Icon i={Search01Icon} size={17} />
          <input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats by title or anything that was said" spellCheck={false} />
          {q ? <button className="cs-x" aria-label="Clear" onClick={() => { setQ(""); inp.current?.focus(); }}><Icon i={Cancel01Icon} size={13} /></button> : <span className="kbd">Esc</span>}
        </div>
        <div className="cs-body">
          <div className="cs-list" ref={list}>
            {!hits.length && <div className="cs-empty">{term ? <>No chats mention “{term}”.</> : "Your chats appear here."}</div>}
            {groups.map(([label, hs]) => (
              <div key={label} className="cs-g">
                <div className="cs-gl">{label}{term && <span>{hits.length}</span>}</div>
                {hs.map((h) => {
                  const i = ++n;
                  return (
                    <button key={h.t.id} data-i={i} className={`cs-row ${i === sel ? "on" : ""}`} onMouseMove={() => i !== sel && setSel(i)} onClick={() => onOpen(h.t.id)}>
                      {i === sel && <motion.span layoutId="cs-hl" className="cs-hl" transition={{ type: "spring", stiffness: 700, damping: 46 }} />}
                      <Icon i={Message01Icon} size={14} />
                      <span className="cs-tx"><b><Mark text={h.t.title || "Untitled"} q={term} /></b>{h.snip && <small><Mark text={h.snip} q={term} /></small>}</span>
                      <span className="cs-when">{when(h.t.updated)}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="cs-pv">{cur ? <Preview t={cur} q={term} onOpen={() => onOpen(cur.id)} /> : null}</div>
        </div>
        <div className="cs-foot"><span><span className="kbd">↑</span><span className="kbd">↓</span> move</span><span><span className="kbd">Enter</span> open</span><span className="grow" />{items.length} chats</div>
      </motion.div>
    </motion.div>
  );
}

function Preview({ t, q, onOpen }: { t: Thread; q: string; onOpen: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const msgs = useMemo(() => t.turns.map((x) => ({ me: x.role === "user", text: (x.role === "user" ? x.text : x.blocks.filter((b) => b.k === "text").map((b) => (b as { text: string }).text).join("\n")).trim() })).filter((m) => m.text).slice(-12), [t]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const m = el.querySelector("mark");
    if (m) m.scrollIntoView({ block: "center" }); else el.scrollTop = 0;
  }, [t.id, q]);
  return (
    <>
      <div className="cs-pv-h"><b>{t.title || "Untitled"}</b><button className="btn ghost sm" onClick={onOpen}>Open <Icon i={ArrowRight01Icon} size={12} /></button></div>
      <div className="cs-pv-b" ref={box}>
        {msgs.length ? msgs.map((m, i) => <div key={i} className={`cs-msg ${m.me ? "mine" : ""}`}><Mark text={m.text.length > 600 ? m.text.slice(0, 600) + "…" : m.text} q={q} /></div>) : <div className="cs-empty">Nothing said yet.</div>}
      </div>
    </>
  );
}
