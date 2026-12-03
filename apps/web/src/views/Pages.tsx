import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  SparklesIcon, Search01Icon, Tick02Icon, Delete02Icon, PencilEdit02Icon, Add01Icon, BrainIcon, Globe02Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Brand } from "../brand";
import { useStore, modelOf, type Thread } from "../store";
import { memoryApi } from "../bridge";
import { TAGS } from "../data";
import { Markdown, WaveOn, Shimmer, Favicon, StreamGlow, spring } from "../effects";

/* ---------------- Document ---------------- */
export function DocView({ id }: { id: string }) {
  const doc = useStore((s) => s.docs[id]);
  const { set, draftDoc } = useStore();
  const [prompt, setPrompt] = useState("");
  const [edit, setEdit] = useState(false);
  if (!doc) return <div className="view" />;
  const patch = (p: Partial<typeof doc>) => set({ docs: { ...useStore.getState().docs, [id]: { ...doc, ...p } } });
  return (
    <div className="view">
      <div className="doc-scroll">
        <div className="doc-page">
          <input className="doc-title" value={doc.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Untitled" />
          {!doc.body && doc.status !== "writing" && (
            <motion.div className="doc-draft glow" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
              <Icon i={SparklesIcon} size={16} />
              <input className="input" style={{ boxShadow: "none", background: "transparent" }} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ask Zero to draft this document…"
                onKeyDown={(e) => e.key === "Enter" && prompt.trim() && draftDoc(id, prompt.trim())} />
              <button className="btn ink" disabled={!prompt.trim()} onClick={() => draftDoc(id, prompt.trim())}>Draft</button>
            </motion.div>
          )}
          {doc.status === "writing" && !doc.body && <div className="doc-writing"><span className="shimmer-ai">Writing your document</span><div className="ai-line" /></div>}
          <div className="doc-card">
            {edit ? (
              <textarea className="doc-edit" value={doc.body} onChange={(e) => patch({ body: e.target.value })} onBlur={() => setEdit(false)} autoFocus />
            ) : (
              <div onDoubleClick={() => doc.status !== "writing" && setEdit(true)}><Markdown text={doc.body} streaming={doc.status === "writing"} /></div>
            )}
            <WaveOn k={"doc:" + id} />
          </div>
          {doc.body && doc.status !== "writing" && !edit && <div className="muted" style={{ fontSize: "0.82rem", marginTop: 16 }}>Double-click to edit</div>}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Research ---------------- */
export function ResearchView({ id }: { id: string }) {
  const r = useStore((s) => s.research[id]);
  if (!r) return <div className="view" />;
  return (
    <div className="view">
      <div className="doc-scroll">
        <div className="rs-page">
          <motion.h1 className="rs-q" initial={{ opacity: 0, y: 8, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}>{r.query}</motion.h1>
          <div className="rs-steps">
            {r.searches.length === 0 && r.status === "running" && <div className="rs-step"><Icon i={Globe02Icon} size={14} /><Shimmer>Planning searches</Shimmer></div>}
            <AnimatePresence>
              {r.searches.map((s, i) => (
                <motion.div key={i} className="rs-step" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={spring}>
                  {s.done ? <Icon i={Tick02Icon} size={14} className="add" /> : <span className="spinner" />}
                  <Icon i={Search01Icon} size={13} className="muted" />
                  {s.done ? <span className="trunc">{s.q}</span> : <Shimmer>{s.q}</Shimmer>}
                  <span className="hosts">{s.hosts.map((h, j) => <motion.span key={h} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: j * 0.06 }}><Favicon host={h} size={16} /></motion.span>)}</span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          {r.sources.length > 0 && (
            <div className="src-grid">
              {r.sources.slice(0, 6).map((s, i) => (
                <motion.a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="src-card" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.04 }}>
                  <span className="h"><Favicon host={s.host} size={14} />{s.host}<span className="grow" /><span className="mono">{i + 1}</span></span>
                  <span className="t">{s.title}</span>
                </motion.a>
              ))}
            </div>
          )}
          <div className="doc-card">
            {r.report ? <StreamGlow active={r.status === "running"} finishWave><Markdown text={r.report} streaming={r.status === "running"} /></StreamGlow> : r.status === "running" && r.searches.some((s) => s.done) && <div className="doc-writing"><span className="shimmer-ai">Reading sources and writing</span><div className="ai-line" /></div>}

          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Tasks board ---------------- */
const COLS = [
  { id: "queued", label: "Queued", match: (t: Thread) => t.status === "idle" },
  { id: "running", label: "Running", match: (t: Thread) => t.status === "running" },
  { id: "needs", label: "Needs you", match: (t: Thread) => t.status === "needs" || t.status === "error" },
  { id: "done", label: "Done", match: (t: Thread) => t.status === "done" },
];

export function TasksView() {
  const { threads, projects, set, open, messages } = useStore();
  const [over, setOver] = useState<string | null>(null);
  const [tagOver, setTagOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [more, setMore] = useState<Record<string, number>>({});
  const colOf = (t: Thread) => t.column ?? COLS.find((c) => c.match(t))?.id ?? "queued";
  const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };
  const patch = (id: string, p: Partial<Thread>) => set({ threads: { ...useStore.getState().threads, [id]: { ...useStore.getState().threads[id], ...p } } });
  const list = Object.values(threads).filter((t) => t.projectId !== "__chat" && !t.parentId && t.column !== "archived").sort((a, b) => b.updated - a.updated);

  return (
    <div className="view">
      <div className="vhead"><div className="title">Tasks</div><span className="muted" style={{ fontSize: "0.86rem" }}>Every agent across your projects</span></div>
      <div className="tagbar">
        <span className="muted" style={{ fontSize: "0.82rem", marginRight: 4 }}>Drag a tag onto a card</span>
        {TAGS.map((tg) => (
          <span key={tg.id} className="tag-chip" draggable onDragStart={(e) => { e.dataTransfer.setData("zero/tag", tg.id); e.dataTransfer.effectAllowed = "copy"; }}>
            <span className="sw" style={{ background: tg.c }} />{tg.label}
          </span>
        ))}
      </div>
      <div className="board-wrap">
        <div className="board">
          {COLS.map((c) => {
            const all = list.filter((t) => colOf(t) === c.id);
            // Done keeps growing forever: show the last week, a few at a time, and archive the rest in one click.
            const isDone = /done|complete/i.test(c.id + c.label);
            const limit = isDone ? 6 + (more[c.id] ?? 0) : Infinity;
            const recent = isDone ? all.filter((t) => Date.now() - t.updated < 7 * 864e5) : all;
            const items = recent.slice(0, limit);
            const hidden = all.length - items.length;
            return (
              <div key={c.id} className={`col ${over === c.id ? "over" : ""}`}
                onDragOver={(e) => { if (e.dataTransfer.types.includes("zero/card")) { e.preventDefault(); setOver(c.id); } }}
                onDragLeave={() => setOver(null)}
                onDrop={(e) => { const id = e.dataTransfer.getData("zero/card"); if (id) patch(id, { column: c.id }); setOver(null); }}>
                <div className="col-h">{c.id === "running" && items.length > 0 ? <span className="run-dot" /> : null}{c.label}<span className="count">{all.length}</span>
                  {isDone && all.length > 0 && <button className="col-act" title="Archive finished tasks (they stay in the sidebar)" onClick={() => { const st = useStore.getState(); const next = { ...st.threads }; all.forEach((t) => { next[t.id] = { ...t, column: "archived" }; }); set({ threads: next }); }}>Archive all</button>}</div>
                {!all.length && <div className="col-empty">{c.id === "running" ? "Nothing running" : "Empty"}</div>}
                <AnimatePresence>
                  {items.map((t) => {
                    const todos = ([...t.turns].reverse().flatMap((x) => (x.role === "assistant" ? [...x.blocks].reverse() : [])).find((b) => b.k === "tool" && b.name === "TodoWrite") as { input: { todos?: { content: string; status: string }[] } } | undefined)?.input.todos ?? [];
                    const done = todos.filter((x) => x.status === "completed").length;
                    return (
                      <motion.div key={t.id} layout layoutId={"card-" + t.id} transition={spring}
                        className={`tcard ${dragging === t.id ? "dragging" : ""} ${tagOver === t.id ? "drop-tag" : ""}`}
                        draggable onDragStart={(e) => { (e as unknown as DragEvent).dataTransfer?.setData("zero/card", t.id); setDragging(t.id); }} onDragEnd={() => setDragging(null)}
                        onDragOver={(e) => { if ((e as unknown as DragEvent).dataTransfer?.types.includes("zero/tag")) { e.preventDefault(); setTagOver(t.id); } }}
                        onDragLeave={() => setTagOver(null)}
                        onDrop={(e) => { const tg = (e as unknown as DragEvent).dataTransfer?.getData("zero/tag"); if (tg) { e.stopPropagation(); if (!t.tags.includes(tg)) patch(t.id, { tags: [...t.tags, tg] }); } setTagOver(null); }}
                        onClick={() => open({ kind: "thread", ref: t.id })}>
                        <div className="tt">{t.status === "running" ? <Shimmer>{t.title}</Shimmer> : t.title}</div>
                        {todos.length > 0 && (
                          <div className="mini">
                            <div><span className="mbar"><i style={{ width: `${(done / todos.length) * 100}%` }} /></span>{done}/{todos.length} tasks</div>
                          </div>
                        )}
                        {t.tags.length > 0 && <div className="tags">{t.tags.map((g) => { const tg = TAGS.find((x) => x.id === g); return tg && (
                          <motion.span key={g} className="tag-chip sm" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}
                            onClick={(e) => { e.stopPropagation(); patch(t.id, { tags: t.tags.filter((x) => x !== g) }); }} title="Click to remove">
                            <span className="sw" style={{ background: tg.c }} />{tg.label}
                          </motion.span>
                        ); })}</div>}
                        <div className="tm"><span className="tago">{ago(t.updated)}</span><Brand id={modelOf(t.model).brand} size={13} /><span className="pdot" style={{ background: projects.find((p) => p.id === t.projectId)?.color }} />{projects.find((p) => p.id === t.projectId)?.name}</div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                {hidden > 0 && isDone && (
                  <button className="col-more" onClick={() => setMore((m) => ({ ...m, [c.id]: (m[c.id] ?? 0) + 10 }))}>
                    {recent.length > items.length ? `Show ${Math.min(10, recent.length - items.length)} more` : `${hidden} older than a week`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {messages.length > 0 && (
          <div className="msgs">
            <div className="col-h">Agents talking</div>
            {messages.slice(-6).reverse().map((m, i) => <div key={i} className="msg"><b>{m.fromTitle}</b> → <span className="muted">{m.to.slice(-6)}</span>: {m.text}</div>)}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Memory ---------------- */
export function MemoryView() {
  const { memories, loadMemory, projects, projectId, prefs, setPrefs } = useStore();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState("");
  useEffect(() => { loadMemory(); }, [loadMemory]);
  const p = projects.find((x) => x.id === projectId);
  const list = memories.filter((m) => !q || m.text.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="view">
      <div className="set-body">
        <div className="set-in">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <h1>Memory</h1><span className="grow" />
            <span className="muted" style={{ fontSize: "0.86rem" }}>Agents remember</span>
            <button onClick={() => setPrefs({ memory: !prefs.memory })}><span className={`switch ${prefs.memory ? "on" : ""}`} /></button>
          </div>
          <p className="lead">Durable facts your agents save and recall across sessions: preferences, decisions and conventions. Never secrets.</p>
          <div style={{ display: "flex", gap: 8 }}>
            <div className="input" style={{ display: "flex", alignItems: "center", gap: 8 }}><Icon i={Search01Icon} size={14} /><input style={{ border: 0, outline: 0, background: "transparent", flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search memory" /></div>
          </div>
          <div className="set-card">
            <div className="mem-add">
              <Icon i={Add01Icon} size={15} className="muted" />
              <input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder={`Teach agents something about ${p?.name ?? "this project"}…`}
                onKeyDown={async (e) => { if (e.key === "Enter" && adding.trim()) { await memoryApi.add({ text: adding.trim(), scope: "project", project: p?.path, source: "You" }); setAdding(""); loadMemory(); } }} />
            </div>
            <AnimatePresence initial={false}>
              {list.map((m) => (
                <motion.div key={m.id} className="mem-row" layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring}>
                  <Icon i={BrainIcon} size={15} className="muted" />
                  <div className="l">
                    {editing === m.id ? (
                      <input className="input" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={async () => { await memoryApi.update(m.id, draft); setEditing(null); loadMemory(); }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
                    ) : <div className="n">{m.text}</div>}
                    <div className="d">{m.scope === "global" ? "Everywhere" : "This project"} · from {m.source ?? "an agent"} · {new Date(m.at).toLocaleDateString()}</div>
                  </div>
                  <button className="ib sm" onClick={() => { setEditing(m.id); setDraft(m.text); }}><Icon i={PencilEdit02Icon} size={13} /></button>
                  <button className="ib sm" onClick={async () => { await memoryApi.remove(m.id); loadMemory(); }}><Icon i={Delete02Icon} size={13} /></button>
                </motion.div>
              ))}
            </AnimatePresence>
            {!list.length && <div className="mem-row"><span className="muted">Nothing remembered yet.</span></div>}
          </div>
        </div>
      </div>
    </div>
  );
}
