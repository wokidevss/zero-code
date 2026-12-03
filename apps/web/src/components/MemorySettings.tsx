/* Settings › Memory: what agents remember between chats.
   Facts (things you or an agent saved), per-project notes Zero keeps after each run, and rules learned from
   your ratings. One list with filters, an add bar, and readable notes instead of raw Markdown. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search01Icon, Delete02Icon, PencilEdit02Icon, Folder01Icon, Globe02Icon, ArrowDown01Icon, Add01Icon, ThumbsUpIcon, ThumbsDownIcon, SparklesIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Select, Segmented, Switch, spring } from "../ui";
import { useStore } from "../store";
import { memoryApi, type Memory } from "../bridge";
import { useBots } from "./Bots";

type FbStats = { count: number; up: number; down: number; pending: number; rules: string[]; at: number };
type FbApi = { stats: () => Promise<FbStats>; review: () => Promise<FbStats>; clear: () => Promise<FbStats> };
const fb = () => (window.zero as unknown as { feedback?: FbApi } | undefined)?.feedback;

const NOTES = "project-notes";
const base = (p?: string) => (p ? p.split(/[\\/]/).filter(Boolean).pop() ?? p : "");
/** A readable name for a note's folder: the bot it belongs to, or the folder name without its date prefix. */
function placeName(p?: string) {
  if (!p) return "Project";
  const bot = Object.values(useBots.getState().bots).find((b) => b.folder && b.folder.toLowerCase() === p.toLowerCase() || p.toLowerCase().endsWith("\\" + ("zb_" + b.id.toLowerCase().replace(/[^a-z0-9]/g, "")).slice(0, 30)));
  if (bot) return `${bot.name} (bot)`;
  return base(p).replace(/^\d{4}-\d{2}-\d{2}\s+/, "") || p;
}
const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const EMPTY = /^\(?\s*(no changes|none( yet)?|n\/a|nothing( yet)?)\s*\)?\.?$/i;

/** "## Heading\n- a\n- b" → sections with bullets, without placeholder sections. */
function sections(md: string) {
  return md.split(/^##\s+/m).map((chunk) => {
    const [head, ...rest] = chunk.split("\n");
    const lines = rest.map((l) => l.trim()).filter(Boolean).map((l) => l.replace(/^[-*]\s+/, ""));
    return { title: head.trim(), lines: lines.filter((l) => !EMPTY.test(l)) };
  }).filter((s) => s.title && s.lines.length && !EMPTY.test(s.title));
}

export function MemorySettings() {
  const { memories, loadMemory, projects, projectId, prefs, setPrefs } = useStore();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "facts" | "notes">("all");
  useEffect(() => { loadMemory(); }, [loadMemory]);
  const facts = memories.filter((m) => m.source !== NOTES);
  const notes = memories.filter((m) => m.source === NOTES);
  const s = q.trim().toLowerCase();
  const match = (m: Memory) => !s || m.text.toLowerCase().includes(s) || base(m.project).toLowerCase().includes(s);
  const shownFacts = tab === "notes" ? [] : facts.filter(match).sort((a, b) => b.at - a.at);
  const shownNotes = tab === "facts" ? [] : notes.filter(match).sort((a, b) => b.at - a.at);
  const p = projects.find((x) => x.id === projectId);
  const off = !prefs.memory;

  return (
    <>
      <div className="set-title"><h1>Memory</h1><Switch on={prefs.memory} onChange={(v) => setPrefs({ memory: v })} label="Memory on" /></div>
      <p className="lead">What agents remember between chats: your preferences, decisions and each project's state. It stays on this computer and never holds secrets.</p>

      <div className={`mx ${off ? "off" : ""}`}>
        <div className="set-card mx-set">
          <div className="mx-opt">
            <span><b>Save automatically</b><small>Agents keep what matters (your name, stack, decisions) without being asked. Each save shows in the chat with a Forget button.</small></span>
            <Switch on={prefs.memory && prefs.autoMemory !== false} onChange={(v) => setPrefs({ autoMemory: v })} />
          </div>
          <Learn />
        </div>

        <div className="mx-bar">
          <label className="mx-search"><Icon i={Search01Icon} size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search memory" /></label>
          <Segmented id="mx-tab" value={tab} onChange={setTab} options={[{ value: "all", label: <>All <em className="mx-n">{facts.length + notes.length}</em></> }, { value: "facts", label: <>Facts <em className="mx-n">{facts.length}</em></> }, { value: "notes", label: <>Project notes <em className="mx-n">{notes.length}</em></> }]} />
        </div>

        {tab !== "notes" && <AddFact project={p?.path} projectName={p?.name} onAdded={loadMemory} />}

        <AnimatePresence mode="popLayout" initial={false}>
          {shownFacts.length > 0 && (
            <motion.section key="facts" layout className="mx-sec" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {tab === "all" && <h3 className="mx-h">Facts</h3>}
              <div className="mx-list">
                <AnimatePresence initial={false}>{shownFacts.map((m) => <Fact key={m.id} m={m} q={s} onChange={loadMemory} />)}</AnimatePresence>
              </div>
            </motion.section>
          )}
          {shownNotes.length > 0 && (
            <motion.section key="notes" layout className="mx-sec" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {tab === "all" && <h3 className="mx-h">Project notes <span>Zero updates these after each run, so the next chat picks up where the last one stopped.</span></h3>}
              <div className="mx-notes">
                <AnimatePresence initial={false}>{shownNotes.map((m) => <Note key={m.id} m={m} onChange={loadMemory} />)}</AnimatePresence>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
        {!shownFacts.length && !shownNotes.length && (
          <div className="mx-empty">{s ? <>Nothing matches “{q.trim()}”.</> : tab === "notes" ? "Project notes appear after an agent works in a project." : "Nothing saved yet. Tell an agent something worth keeping, or add it above."}</div>
        )}
      </div>
    </>
  );
}

function Learn() {
  const { prefs, setPrefs } = useStore();
  const [st, setSt] = useState<FbStats | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void fb()?.stats().then(setSt); }, []);
  const on = prefs.learn !== false;
  const rules = st?.rules ?? [];
  return (
    <>
      <div className="mx-opt">
        <span>
          <b>Learn from my ratings</b>
          <small>Thumbs up and down stay on this computer. In the background Zero turns them into a few rules every agent follows.</small>
          {st && (
            <span className="mx-learn-st">
              <span><Icon i={ThumbsUpIcon} size={12} />{st.up}</span><span><Icon i={ThumbsDownIcon} size={12} />{st.down}</span>
              {st.pending > 0 && <span>{st.pending} to review</span>}
              {rules.length > 0 && <button className="mx-link" onClick={() => setOpen(!open)}>{rules.length} rule{rules.length === 1 ? "" : "s"} learned<Icon i={ArrowDown01Icon} size={12} className={open ? "flip" : ""} /></button>}
            </span>
          )}
        </span>
        <Switch on={on} onChange={(v) => setPrefs({ learn: v })} />
      </div>
      <AnimatePresence initial={false}>
        {open && rules.length > 0 && (
          <motion.div className="mx-rules" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
            <ul>{rules.map((r) => <li key={r}><Icon i={SparklesIcon} size={12} />{r}</li>)}</ul>
            <div className="mx-rules-f">
              {st!.pending > 0 && <button className="btn sm" disabled={!on || busy} onClick={async () => { setBusy(true); setSt(await fb()!.review()); setBusy(false); }}>{busy ? "Reviewing…" : "Review now"}</button>}
              <button className="btn sm ghost" onClick={async () => { setSt(await fb()!.clear()); setOpen(false); }}>Clear ratings and rules</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function AddFact({ project, projectName, onAdded }: { project?: string; projectName?: string; onAdded: () => void }) {
  const [text, setText] = useState("");
  const [scope, setScope] = useState<"project" | "global">(project ? "project" : "global");
  const ta = useRef<HTMLTextAreaElement>(null);
  const add = async () => {
    const t = text.trim(); if (!t) return;
    await memoryApi.add({ text: t, scope, project: scope === "project" ? project : undefined, source: "You" });
    setText(""); onAdded();
  };
  useEffect(() => { const el = ta.current; if (el) { el.style.height = "0px"; el.style.height = Math.min(140, el.scrollHeight) + "px"; } }, [text]);
  return (
    <div className={`mx-add ${text.trim() ? "has" : ""}`}>
      <Icon i={Add01Icon} size={15} />
      <textarea ref={ta} rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder="Teach agents something, e.g. “I use pnpm, never npm”"
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void add(); } }} />
      <div className="mx-add-r">
        <Select width={150} value={scope} onChange={(v) => setScope(v as "project" | "global")} options={[...(project ? [{ value: "project", label: projectName ? `Only ${projectName}` : "This project" }] : []), { value: "global", label: "Everywhere" }]} />
        <AnimatePresence>{text.trim() && <motion.button className="btn sm ink" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring} onClick={() => void add()}>Save</motion.button>}</AnimatePresence>
      </div>
    </div>
  );
}

function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

function Fact({ m, q, onChange }: { m: Memory; q: string; onChange: () => void }) {
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState(m.text);
  const [more, setMore] = useState(false);
  const save = async () => { const t = draft.trim(); if (t && t !== m.text) await memoryApi.update(m.id, t); setEdit(false); onChange(); };
  const long = m.text.length > 220;
  return (
    <motion.div layout className="mx-fact" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }} transition={spring}>
      <span className={`mx-ic ${m.scope}`} title={m.scope === "global" ? "Used everywhere" : `Only in ${base(m.project) || "its project"}`}><Icon i={m.scope === "global" ? Globe02Icon : Folder01Icon} size={13} /></span>
      <div className="mx-fact-b">
        {edit ? (
          <textarea className="mx-edit" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => void save()}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } if (e.key === "Escape") { setDraft(m.text); setEdit(false); } }} />
        ) : (
          <p className={long && !more ? "clamp" : ""} onClick={() => long && setMore(!more)}><Mark text={m.text} q={q} /></p>
        )}
        <span className="mx-meta">{m.scope === "global" ? "Everywhere" : base(m.project) || "Project"} · {m.source && m.source !== "You" ? `saved by ${m.source}` : "added by you"} · {when(m.at)}</span>
      </div>
      <div className="mx-act">
        <button className="ib sm" title="Edit" onClick={() => { setDraft(m.text); setEdit(true); }}><Icon i={PencilEdit02Icon} size={13} /></button>
        <button className="ib sm" title="Forget" onClick={async () => { await memoryApi.remove(m.id); onChange(); }}><Icon i={Delete02Icon} size={13} /></button>
      </div>
    </motion.div>
  );
}

function Note({ m, onChange }: { m: Memory; onChange: () => void }) {
  const secs = useMemo(() => sections(m.text), [m.text]);
  const [open, setOpen] = useState(false);
  const shown = open ? secs : secs.slice(0, 2);
  return (
    <motion.article layout className={`mx-note ${open ? "open" : ""}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={spring}>
      <header>
        <span className="mx-ic project"><Icon i={Folder01Icon} size={13} /></span>
        <span className="mx-note-t"><b title={m.project}>{placeName(m.project)}</b><small>Updated {when(m.at)}</small></span>
        <button className="ib sm mx-note-x" title="Forget these notes" onClick={async () => { await memoryApi.remove(m.id); onChange(); }}><Icon i={Delete02Icon} size={13} /></button>
      </header>
      {secs.length ? (
        <div className="mx-note-b">
          {shown.map((s) => (
            <div key={s.title} className="mx-note-s">
              <h4>{s.title}</h4>
              <ul>{s.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </div>
          ))}
        </div>
      ) : <p className="mx-note-raw">{m.text}</p>}
      {secs.length > 2 && <button className="mx-link mx-note-more" onClick={() => setOpen(!open)}>{open ? "Show less" : `Show all ${secs.length} sections`}<Icon i={ArrowDown01Icon} size={12} className={open ? "flip" : ""} /></button>}
    </motion.article>
  );
}
