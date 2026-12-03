/* Compaction UI: a quiet divider where the conversation was folded, and a context pill that
   appears only when the context is getting full. */
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowShrink02Icon, ArrowDown01Icon, AlertCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Select } from "../ui";
import { Markdown, Shimmer } from "../effects";
import { useStore, modelOf, type Thread } from "../store";
import { contextTokens, windowOf, type Compaction } from "../compact";

const k = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n));

/** Three lines folding into one while the summary is written. */
function Fold({ on }: { on: boolean }) {
  return (
    <span className={`fold ${on ? "on" : ""}`} aria-hidden>
      <i /><i /><i />
    </span>
  );
}

export function CompactDivider({ c, threadId }: { c: Compaction; threadId: string }) {
  const [open, setOpen] = useState(false);
  const retry = () => useStore.getState().compactThread(threadId);
  return (
    <motion.div className={`cmp ${c.status}`} initial={{ opacity: 0, scaleX: 0.6 }} animate={{ opacity: 1, scaleX: 1 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}>
      <div className="cmp-line">
        <span className="cmp-rule" />
        <button className="cmp-chip" onClick={() => c.status === "done" && setOpen((o) => !o)} disabled={c.status !== "done"}>
          {c.status === "running" ? <Fold on /> : c.status === "error" ? <Icon i={AlertCircleIcon} size={13} /> : <Icon i={ArrowShrink02Icon} size={13} />}
          {c.status === "running" ? <Shimmer>Compacting context…</Shimmer>
            : c.status === "error" ? <span>Couldn’t compact</span>
            : <span>Context compacted{c.auto ? " automatically" : ""} · <b>{k(c.before)}</b> → <b>{k(c.after ?? 0)}</b> tokens</span>}
          {c.status === "done" && <Icon i={ArrowDown01Icon} size={11} className={`cmp-chev ${open ? "open" : ""}`} />}
        </button>
        {c.status === "error" && <button className="lnk" onClick={retry}>Try again</button>}
        <span className="cmp-rule" />
      </div>
      <AnimatePresence initial={false}>
        {(open || c.status === "running") && c.summary && (
          <motion.div className="cmp-sum" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
            <Markdown text={c.summary} streaming={c.status === "running"} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** Shown above the composer once the context passes half the window. */
export function ContextPill({ thread }: { thread: Thread }) {
  if (thread.compact?.status === "running") return null;
  const used = contextTokens(thread);
  const win = windowOf(modelOf(thread.model).provider);
  const pct = Math.min(100, Math.round((used / win) * 100));
  if (pct < 50) return null;
  return (
    <motion.div className={`ctx-pill ${pct >= 70 ? "warn" : ""}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <span className="ctx-bar"><i style={{ width: `${pct}%` }} /></span>
      Context {pct}% full
      <button className="lnk" onClick={() => useStore.getState().compactThread(thread.id)} disabled={thread.status === "running"}>Compact now</button>
    </motion.div>
  );
}

/** Where the context goes, as estimated tokens per part. The fixed parts split Zero's measured overhead. */
export function contextBreakdown(thread: Thread, memoryChars = 0) {
  const from = thread.compact?.status === "done" ? thread.compact.upto : 0;
  let msgs = 0, tools = 0, files = 0;
  for (const t of thread.turns.slice(from)) {
    if (t.role === "user") { msgs += t.text.length; files += (t.files?.length ?? 0) * 1600; }
    else for (const b of t.blocks) { if (b.k === "tool") tools += Math.min(JSON.stringify(b.input).length, 400) + (b.output?.length ?? 0); else if (b.k === "text" || b.k === "thinking") msgs += b.text.length; }
  }
  const tok = (c: number) => Math.round(c / 3.5);
  return [
    { key: "msgs", label: "Messages", n: tok(msgs), color: "var(--ctx-1)" },
    { key: "tools", label: "Tool calls and results", n: tok(tools), color: "var(--ctx-2)" },
    ...(files ? [{ key: "files", label: "Attachments", n: tok(files), color: "var(--ctx-3)" }] : []),
    ...(thread.compact?.status === "done" ? [{ key: "sum", label: "Summary of earlier turns", n: tok(thread.compact.summary.length), color: "var(--ctx-4)" }] : []),
    { key: "sys", label: "System prompt and rules", n: 4_000, color: "var(--ctx-5)" },
    { key: "builtin", label: "Agent tools", n: 6_000, color: "var(--ctx-6)" },
    { key: "zero", label: "Zero tools", n: 4_000, color: "var(--ctx-7)" },
    { key: "skills", label: "Skills index", n: 1_000, color: "var(--ctx-8)" },
    ...(memoryChars ? [{ key: "mem", label: "Memory", n: Math.min(tok(memoryChars), 4_000), color: "var(--ctx-9)" }] : []),
  ];
}
const K = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${+(n / 1000).toFixed(1)}K` : String(n));
const COMPACT_OPTS = [
  { value: "70", label: "Auto (70%)" }, { value: "50", label: "50%" }, { value: "60", label: "60%" }, { value: "80", label: "80%" }, { value: "90", label: "90%" }, { value: "off", label: "Never" },
];

/** Top right of a chat: how full the model's context window is, what fills it, and when it compacts. */
export function ContextMeter({ threadId }: { threadId: string }) {
  const thread = useStore((s) => s.threads[threadId]);
  const prefs = useStore((s) => s.prefs);
  const memChars = useStore((s) => s.memories.reduce((n, m) => n + (m.text?.length ?? 0), 0));
  const [open, setOpen] = useState(false);
  if (!thread) return null;
  const m = modelOf(thread.model);
  const win = windowOf(m.provider);
  const parts = contextBreakdown(thread, prefs.memory ? memChars : 0);
  const used = parts.reduce((n, p) => n + p.n, 0);
  const pct = Math.min(100, (used / win) * 100);
  const at = prefs.autoCompact === false ? "off" : String(prefs.compactAt ?? 70);
  const tone = pct >= 90 ? "hot" : pct >= (at === "off" ? 80 : Number(at) - 5) ? "warn" : "";
  const R = 7, C = 2 * Math.PI * R;
  const setAt = (v: string) => useStore.getState().setPrefs(v === "off" ? { autoCompact: false } : { autoCompact: true, compactAt: Number(v) });
  return (
    <div className="ctxm-wrap">
      <button className={`ctxm ${tone} ${open ? "on" : ""}`} onClick={() => setOpen(!open)} title={`Context: ${Math.round(pct)}% used`}>
        <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden>
          <circle cx="9" cy="9" r={R} className="ctxm-track" />
          <motion.circle cx="9" cy="9" r={R} className="ctxm-fill" strokeDasharray={C} initial={false} animate={{ strokeDashoffset: C * (1 - Math.max(pct, 2) / 100) }} transition={{ type: "spring", stiffness: 120, damping: 20 }} transform="rotate(-90 9 9)" />
        </svg>
        <span>{Math.round(pct)}%</span>
      </button>
      <AnimatePresence>
        {open && (
          <>
            <div className="ctxm-scrim" onMouseDown={() => setOpen(false)} />
            <motion.div className="ctxm-pop" initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.99 }} transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}>
              <div className="ctxm-h"><b>Context</b><span>{m.name}</span></div>
              <div className="ctxm-top"><b>{Math.round(pct)}% used</b><span>{K(used)} / {K(win)}</span></div>
              <div className="ctxm-seg" role="img" aria-label={`${Math.round(pct)}% of the context window used`}>
                {parts.filter((p) => p.n / win > 0.002).map((p, i) => (
                  <motion.i key={p.key} style={{ background: p.color }} initial={{ width: 0 }} animate={{ width: `${(p.n / win) * 100}%` }} transition={{ duration: 0.45, delay: i * 0.03, ease: [0.2, 0.8, 0.2, 1] }} />
                ))}
                {at !== "off" && <span className="ctxm-mark" style={{ left: `${at}%` }} title={`Compacts at ${at}%`} />}
              </div>
              <div className="ctxm-at">
                <span>Auto-compact at</span>
                <Select width={128} value={at} onChange={setAt} options={COMPACT_OPTS} />
              </div>
              <p className="ctxm-note">{at === "off" ? "Zero won't summarise on its own. Once the window is full, the agent drops the oldest turns." : `When the context passes ${at}%, Zero summarises older turns so the agent keeps going. Lower keeps each message cheaper; higher keeps more detail.`}</p>
              <div className="ctxm-rows">
                {parts.map((p) => (
                  <div key={p.key}><i style={{ background: p.color }} /><span>{p.label}</span><b>{K(p.n)}</b><em>{((p.n / win) * 100).toFixed(1)}%</em></div>
                ))}
                <div className="free"><i /><span>Free space</span><b>{K(Math.max(0, win - used))}</b><em>{Math.max(0, 100 - pct).toFixed(1)}%</em></div>
              </div>
              <div className="ctxm-foot">
                <span>Estimates</span>
                <button className="btn sm" disabled={thread.status === "running" || thread.turns.length < 2} onClick={() => { setOpen(false); useStore.getState().compactThread(thread.id); }}><Icon i={ArrowShrink02Icon} size={12} /> Compact now</button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
