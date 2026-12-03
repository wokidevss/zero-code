import { useEffect, useMemo, useRef, useState, memo, Fragment } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight01Icon, Search01Icon, File01Icon, FileEditIcon, ComputerTerminal01Icon, Copy01Icon, RefreshIcon,
  ThumbsUpIcon, ArrowUpRight01Icon, GitForkIcon, Tick02Icon, Globe02Icon, AlertCircleIcon, QuestionIcon, BrainIcon, FolderOpenIcon,
  WorkflowSquare10Icon, SparklesIcon, PencilEdit02Icon, Message01Icon, VolumeHighIcon, QuoteDownIcon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { Brand, type BrandId } from "../brand";
import { FileIcon } from "../fileicons";
import { allowFile, fsApi } from "../bridge";
import { ArtifactCard } from "../components/Artifacts";
import { useStore, modelOf, parseSearch, cleanCommand, type Block, type AiTurn, type Thread, type Gen } from "../store";
import { CompactDivider, ContextPill } from "../components/Compaction";
import { openAttachment } from "../components/QuickLook";
import { GEN_MODELS } from "../data";
import { Composer, ComposerMeta } from "../components/Composer";
import { Shimmer, Collapse, EffortBars, Markdown, Favicon, Wave, WaveOn, StreamGlow, spring } from "../effects";
import { Team, Relay } from "./Agents";
import { speak, useSpeaking } from "../components/Voice";
import { openContextMenu } from "../ui";
import { QueuePanel, RunTimer, JumpPill } from "../components/QueuePanel";
import { MemorySearchRow, MemorySaveCard, sessionsWorthShowing } from "../components/MemoryStep";
import { ResumeCard } from "../components/Resume";
import { AppCard } from "../components/AppPanel";
import { BotHeader, BotWelcome, RoutineMark, routineOf, botOfThread, BotAvatar } from "../components/Bots";
import { ComputerCard, ShotFigure, Lightbox, isComputerTool } from "../components/ComputerView";
import { Feedback } from "../components/Feedback";
import { FileOpsCard } from "../components/FileOps";
import { editRows, lineDiff, countRows, hunks } from "../diff";
import { CopyMorph } from "../components/Woki";

const base = (p: unknown) => String(p ?? "").split(/[\\/]/).pop() ?? "";
const short = (s: string, n = 64) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const AGENT_BRAND: Record<string, BrandId> = { claude: "claude", codex: "openai", gemini: "gemini", opencode: "opencode", ollama: "ollama" };

type ToolB = Extract<Block, { k: "tool" }>;
function describe(b: ToolB): { icon: IconData; verb: string; ing: string; arg: string; file?: string } {
  const i = b.input;
  const n = b.name.replace(/^mcp__zero__/, "");
  switch (n) {
    case "Read": return { icon: File01Icon, verb: "Read", ing: "Reading", arg: base(i.file_path), file: base(i.file_path) };
    case "Edit": case "MultiEdit": return { icon: FileEditIcon, verb: "Edited", ing: "Editing", arg: base(i.file_path), file: base(i.file_path) };
    case "Write": return { icon: FileEditIcon, verb: "Created", ing: "Writing", arg: base(i.file_path), file: base(i.file_path) };
    case "Bash": case "PowerShell": return { icon: ComputerTerminal01Icon, verb: "Ran", ing: "Running", arg: short(cleanCommand(String(i.command ?? "")), 70) };
    case "Grep": return { icon: Search01Icon, verb: "Searched", ing: "Searching", arg: String(i.pattern ?? "") };
    case "Glob": return { icon: FolderOpenIcon, verb: "Listed", ing: "Listing", arg: String(i.pattern ?? "") };
    case "memory_search": return { icon: BrainIcon, verb: "Recalled", ing: "Recalling", arg: String(i.query ?? "") };
    case "memory_save": return { icon: BrainIcon, verb: "Remembered", ing: "Remembering", arg: short(String(i.text ?? "")) };
    case "web_fetch": case "WebFetch": return { icon: Globe02Icon, verb: "Read", ing: "Reading", arg: String(i.url ?? "").replace(/^https?:\/\//, "") };
    case "sessions_list": case "session_message": case "inbox_read": case "claim_files":
      return { icon: Message01Icon, verb: n === "claim_files" ? "Claimed" : n === "session_message" ? "Messaged" : "Checked", ing: "Coordinating", arg: n === "claim_files" ? ((i.paths as string[]) ?? []).map(base).join(", ") : n === "session_message" ? short(String(i.text ?? "")) : "other sessions" };
    case "browser": {
      const act = String(i.action ?? "");
      const host = (() => { try { return new URL(String(i.url)).hostname.replace(/^www\./, ""); } catch { return String(i.url ?? ""); } })();
      const what: Record<string, [string, string, string]> = {
        open: ["Opened", "Opening", host], read: ["Read the page", "Reading the page", ""], click: ["Clicked", "Clicking", i.text ? `“${short(String(i.text), 40)}”` : `element ${i.ref ?? ""}`],
        double_click: ["Double-clicked", "Double-clicking", `element ${i.ref ?? ""}`], right_click: ["Right-clicked", "Right-clicking", `element ${i.ref ?? ""}`],
        hover: ["Hovered", "Hovering", `element ${i.ref ?? ""}`], type: ["Typed", "Typing", `“${short(String(i.text ?? ""), 40)}”`], press: ["Pressed", "Pressing", String(i.keys ?? "")],
        select: ["Selected", "Selecting", String(i.value ?? "")], scroll: ["Scrolled", "Scrolling", String(i.direction ?? "")], wait: ["Waited", "Waiting", i.text ? `for “${i.text}”` : `${i.seconds ?? 2}s`],
        find: ["Searched the page", "Searching the page", `“${i.text ?? ""}”`], extract: ["Extracted data", "Extracting data", ""], back: ["Went back", "Going back", ""], forward: ["Went forward", "Going forward", ""],
        reload: ["Reloaded", "Reloading", ""], screenshot: ["Took a screenshot", "Taking a screenshot", ""],
      };
      const [verb, ing, arg] = what[act] ?? ["Browsed", "Browsing", act];
      return { icon: Globe02Icon, verb, ing, arg };
    }
    case "computer": {
      const act = String(i.action ?? "");
      const at = i.x != null ? `at ${i.x}, ${i.y}` : "";
      const what: Record<string, [string, string, string]> = {
        screenshot: ["Looked at the screen", "Looking at the screen", ""], zoom: ["Zoomed in", "Zooming in", at], click: ["Clicked", "Clicking", at], double_click: ["Double-clicked", "Double-clicking", at],
        right_click: ["Right-clicked", "Right-clicking", at], middle_click: ["Middle-clicked", "Middle-clicking", at], move: ["Moved the pointer", "Moving the pointer", at], drag: ["Dragged", "Dragging", at],
        scroll: ["Scrolled", "Scrolling", String(i.direction ?? "")], type: ["Typed", "Typing", `“${short(String(i.text ?? ""), 40)}”`], key: ["Pressed", "Pressing", String(i.keys ?? "")], wait: ["Waited", "Waiting", `${i.seconds ?? 1}s`], cursor_position: ["Checked the pointer", "Checking the pointer", ""],
      };
      const [verb, ing, arg] = what[act] ?? ["Used the computer", "Using the computer", act];
      return { icon: ComputerTerminal01Icon, verb, ing, arg };
    }
    case "doc_create": return { icon: File01Icon, verb: "Created a doc", ing: "Writing a doc", arg: String(i.title ?? "") };
    case "doc_update": return { icon: FileEditIcon, verb: "Updated the doc", ing: "Updating the doc", arg: String(i.title ?? "") };
    case "sheet_create": case "sheet_update": return { icon: File01Icon, verb: n === "sheet_create" ? "Created a sheet" : "Updated the sheet", ing: "Building a sheet", arg: String(i.title ?? i.path ?? "") };
    case "mod_save": return { icon: SparklesIcon, verb: "Made a mod", ing: "Making a mod", arg: String((i.mod as { name?: string } | undefined)?.name ?? i.name ?? "") };
    case "mod_list": case "mod_toggle": case "mod_remove": return { icon: SparklesIcon, verb: n === "mod_list" ? "Checked mods" : n === "mod_toggle" ? "Toggled a mod" : "Removed a mod", ing: "Updating mods", arg: String(i.id ?? "") };
    case "skill_install": return { icon: SparklesIcon, verb: "Installed a skill", ing: "Installing a skill", arg: String(i.name ?? "") };
    case "skill_read": return { icon: SparklesIcon, verb: `Loaded the ${String(i.name ?? "")} skill`, ing: `Loading the ${String(i.name ?? "")} skill`, arg: "" };
    case "skill_toggle": return { icon: SparklesIcon, verb: i.on === false ? `Turned off ${String(i.name ?? "")}` : `Turned on ${String(i.name ?? "")}`, ing: "Updating skills", arg: "" };
    case "skill_list": return { icon: SparklesIcon, verb: "Checked skills", ing: "Checking skills", arg: "" };
    case "artifact_create": return { icon: SparklesIcon, verb: "Made", ing: "Making", arg: String(i.title ?? "an artifact") };
    case "artifact_update": return { icon: SparklesIcon, verb: "Revised", ing: "Revising", arg: String(i.note ?? i.title ?? "the artifact").slice(0, 60) };
    case "app_create": return { icon: SparklesIcon, verb: "Created the app", ing: "Creating the app", arg: String(i.name ?? "") };
    case "app_run": return { icon: Globe02Icon, verb: "Ran the app", ing: "Starting the app", arg: "" };
    case "app_check": return { icon: Globe02Icon, verb: "Checked the app", ing: "Checking the app", arg: "desktop and phone" };
    case "app_commit": return { icon: SparklesIcon, verb: "Saved a version", ing: "Saving a version", arg: short(String(i.message ?? ""), 60) };
    case "app_logs": case "app_list": case "app_stop": return { icon: Globe02Icon, verb: n === "app_stop" ? "Stopped the app" : "Checked the app", ing: "Checking the app", arg: "" };
    case "server_start": return { icon: Globe02Icon, verb: "Started", ing: "Starting", arg: short(String(i.command ?? ""), 60) };
    case "server_stop": return { icon: Globe02Icon, verb: "Stopped the server", ing: "Stopping the server", arg: "" };
    case "server_logs": case "server_list": return { icon: Globe02Icon, verb: "Checked the server", ing: "Checking the server", arg: "" };
    case "artifact_list": return { icon: SparklesIcon, verb: "Checked your artifacts", ing: "Checking your artifacts", arg: "" };
    case "artifact_get": return { icon: SparklesIcon, verb: "Opened an artifact", ing: "Opening an artifact", arg: "" };
    case "mod_guide": return { icon: SparklesIcon, verb: "Read the mod guide", ing: "Reading the mod guide", arg: "" };
    case "mod_preview": return { icon: SparklesIcon, verb: "Previewed the mod", ing: "Previewing the mod", arg: "" };
    case "ask_user": return { icon: Message01Icon, verb: "Asked you", ing: "Asking you", arg: short(String(i.question ?? ""), 60) };
    case "spawn_session": return { icon: Message01Icon, verb: "Started a subagent", ing: "Starting a subagent", arg: String(i.title ?? "") };
    default: return { icon: SparklesIcon, verb: n.replace(/^mcp__[^_]+__/, "").replace(/_/g, " "), ing: n.replace(/^mcp__[^_]+__/, "").replace(/_/g, " "), arg: short(Object.values(i).filter((v) => typeof v === "string").join(" · ") || "") };
  }
}

/** What an edit changed: real +/− counts, only changed lines with a little context, both line numbers. */
function DiffDetail({ b }: { b: ToolB }) {
  const p = String(b.input.file_path ?? "");
  const given = useMemo(() => editRows(b.input), [b.input]);
  // Some agents only say which file changed and git has nothing; show the file as it is now.
  const [disk, setDisk] = useState<string | null>(null);
  useEffect(() => { if (given.length || !p) return; allowFile(p).then(() => fsApi.read(p)).then((r) => setDisk(r.text ?? ""), () => setDisk("")); }, [p, given.length]);
  const rows = given.length ? given : disk ? lineDiff("", disk) : [];
  const c = countRows(rows);
  const view = useMemo(() => hunks(rows), [rows]);
  const [all, setAll] = useState(false);
  const shown = all ? view : view.slice(0, 120);
  const dir = p.replace(/\\/g, "/").split("/").slice(-3, -1).join("/");
  return (
    <div className="dfx">
      <div className="dfx-h">
        <FileIcon name={base(p)} size={14} />
        <span className="dfx-p"><b>{base(p)}</b>{dir && <span>{dir}</span>}</span>
        <span className="grow" />
        {b.input.kind === "add" && <span className="dfx-tag">New</span>}
        <span className="dfx-c"><span className="add">+{c.add}</span><span className="del">−{c.del}</span></span>
        {p && <button className="ib sm" title="Open file" onClick={() => useStore.getState().open({ kind: "file", ref: p })}><Icon i={ArrowUpRight01Icon} size={12} /></button>}
      </div>
      {!rows.length ? <div className="dfx-empty">{disk === null && !given.length ? "Loading changes…" : "No line changes to show."}</div> : (
        <div className="dfx-b">
          {shown.map((r, i) => r.t === "gap"
            ? <div key={i} className="dfx-gap">{r.skipped ? `${r.skipped} unchanged line${r.skipped === 1 ? "" : "s"}` : "···"}</div>
            : <div key={i} className={`dfx-l ${r.t === "+" ? "a" : r.t === "-" ? "d" : ""}`}><span className="no">{r.o ?? ""}</span><span className="no">{r.n ?? ""}</span><span className="sg">{r.t === "+" ? "+" : r.t === "-" ? "−" : ""}</span><code>{r.text || " "}</code></div>)}
          {view.length > shown.length && <button className="dfx-more" onClick={() => setAll(true)}>Show {view.length - shown.length} more lines</button>}
        </div>
      )}
    </div>
  );
}
function EditCount({ b }: { b: ToolB }) {
  const c = useMemo(() => countRows(editRows(b.input)), [b.input]);
  if (!c.add && !c.del) return null;
  return <span className="meta"><span className="add">+{c.add}</span> <span className="del">−{c.del}</span></span>;
}

function SearchStep({ b, blocks, running }: { b: ToolB; blocks?: ToolB[]; running: boolean }) {
  const [open, setOpen] = useState(false);
  const all = blocks ?? [b];
  const res0 = all.flatMap((x) => { const r = parseSearch(x.output, String(x.input.query ?? "")); return r.length ? r : [{ query: String(x.input.query ?? (x.input.queries as string[] | undefined)?.join(", ") ?? ""), results: [] }]; });
  // Queries can arrive empty (some agents report them late); keep only searches we can name.
  const res = res0.filter((r) => r.query.trim() || r.results.length);
  const qs = res0.map((r) => r.query).filter((q) => q.trim());
  const sources = res.reduce((n, r) => n + r.results.length, 0);
  const live = all.find((x) => !x.done);
  const hosts = [...new Set(res.flatMap((r) => r.results.map((x) => x.host)))];
  return (
    <motion.div className={`step ${open ? "open" : ""}`} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <span className="nub"><Icon i={Globe02Icon} size={11} stroke={1.8} /></span>
      <div style={{ minWidth: 0 }}>
        <button className="step-row" onClick={() => setOpen(!open)}>
          {running ? <Shimmer>Searching the web</Shimmer> : <b>Searched the web</b>}
          <span className="arg trunc">{running && live ? String(live.input.query ?? (live.input.queries as string[] | undefined)?.[0] ?? "") : qs.length ? `${qs.length} ${qs.length === 1 ? "query" : "queries"}${sources ? ` · ${sources} sources` : ""}` : ""}</span>
          <span className="meta fav-stack">{hosts.slice(0, 5).map((h, i) => <motion.span key={h} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: i * 0.06 }}><Favicon host={h} size={15} /></motion.span>)}</span>
          <Icon i={ArrowRight01Icon} size={11} className="chev" />
        </button>
        <Collapse open={open}>
          <div className="step-detail search-detail">
            {res.map((r, ri) => (
              <div key={r.query + ri} className="sq">
                <div className="sq-q"><Icon i={Search01Icon} size={12} /> {r.query}</div>
                {r.results.slice(0, 5).map((x) => (
                  <a key={x.url} className="sq-r" href={x.url} target="_blank" rel="noreferrer"><Favicon host={x.host} size={14} /><span className="trunc">{x.title}</span><span className="h">{x.host}</span></a>
                ))}
              </div>
            ))}
          </div>
        </Collapse>
      </div>
    </motion.div>
  );
}

type ThinkB = Extract<Block, { k: "thinking" }>;
/** One thinking pass: live preview of the latest line while it streams, "Thought for 8s" after. */
/** Text that lands in one piece (Codex sends whole messages) is typed out word by word, so replies
    never pop in as a wall. Text already on screen when the thread opens shows at once. */
const tidy = (t: string) => t.replace(/\s+[—–]\s+/g, ", ").replace(/(\w)—(\w)/g, "$1, $2");
function RevealText({ text, animate, live }: { text: string; animate: boolean; live: boolean }) {
  const [shown, setShown] = useState(animate ? 0 : text.length);
  const target = useRef(text.length); target.current = text.length;
  const typing = shown < text.length;
  useEffect(() => {
    if (!animate) { setShown(text.length); return; }
    if (shown >= text.length) return;
    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last); last = now;
      setShown((n) => {
        const left = target.current - n;
        if (left <= 0) return n;
        // About 90 characters a second, faster when far behind, always done within ~1.2s.
        const step = Math.max(1, Math.ceil((dt / 1000) * Math.max(90, left / 1.2)));
        let next = Math.min(target.current, n + step);
        const sp = text.indexOf(" ", next); if (sp > 0 && sp - next < 12) next = sp; // end on a word
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, animate]);
  const active = live || typing;
  return <StreamGlow active={active}><Markdown text={tidy(typing ? text.slice(0, shown) : text)} streaming={active} /></StreamGlow>;
}

/** While a run is quiet between steps (Codex works silently, tools run, Claude pauses), say so. */
function IdleHint({ pulse, label = "Working" }: { pulse: string; label?: string }) {
  const [idle, setIdle] = useState(false);
  useEffect(() => { setIdle(false); const t = setTimeout(() => setIdle(true), 900); return () => clearTimeout(t); }, [pulse]);
  return (
    <AnimatePresence>
      {idle && <motion.div className="idle-hint" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginTop: 0 }} transition={{ duration: 0.22 }}><span className="idle-dots"><i /><i /><i /></span><Shimmer>{label}</Shimmer></motion.div>}
    </AnimatePresence>
  );
}

function ThinkRow({ items, live }: { items: ThinkB[]; live: boolean }) {
  const [open, setOpen] = useState(false);
  const text = items.map((b) => b.text).join("\n\n").trim();
  const t0 = items[0].t0, t1 = items[items.length - 1].t1;
  const secs = t0 && t1 ? Math.max(1, Math.round((t1 - t0) / 1000)) : 0;
  const tail = text.split("\n").filter((l) => l.trim()).pop()?.replace(/[*_#`>]/g, "").slice(0, 140) ?? "";
  return (
    <div className={`think ${open ? "open" : ""} ${live ? "live" : ""}`}>
      <button className="think-btn" onClick={() => setOpen(!open)}>
        {live ? <Shimmer>Thinking</Shimmer> : <span>{secs > 1 ? `Thought for ${secs < 60 ? `${secs}s` : `${Math.floor(secs / 60)}m ${secs % 60}s`}` : "Thought"}</span>}
        {!live && !open && tail && <span className="think-head trunc">{tail}</span>}
        <Icon i={ArrowRight01Icon} size={11} className="chev" />
      </button>
      {live && !open && tail && <motion.div key={tail} className="think-tail" initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>{tail}</motion.div>}
      <Collapse open={open}><div className="think-body">{text}</div></Collapse>
    </div>
  );
}

const isSearch = (b: ToolB) => /web_search|WebSearch/.test(b.name);
/** Consecutive searches render as one "Searched the web" block. */
function mergeSearches(items: ToolB[]): (ToolB | ToolB[])[] {
  const out: (ToolB | ToolB[])[] = [];
  for (const b of items) {
    const prev = out[out.length - 1];
    if (isSearch(b) && Array.isArray(prev)) prev.push(b);
    else out.push(isSearch(b) ? [b] : b);
  }
  return out;
}

/** The site a browsing step is on: its own URL, or the page an earlier step opened. */
const hostOfUrl = (u: unknown) => { try { return new URL(String(u)).hostname.replace(/^www\./, ""); } catch { return ""; } };
const isWeb = (b: ToolB) => /(^|__)browser$/.test(b.name) || /web_fetch|WebFetch/.test(b.name);

function StepRow({ b, running, site }: { b: ToolB; running: boolean; site?: string }) {
  const [open, setOpen] = useState(/^(Edit|MultiEdit|Write)$/.test(b.name));
  const d = describe(b);
  const expandable = Boolean(b.output) || /Edit|Write/.test(b.name);
  return (
    <motion.div className={`step ${open ? "open" : ""} ${b.done && b.ok === false ? "err" : ""}`} initial={{ opacity: 0, y: 5, filter: "blur(3px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={spring}>
      <span className={`nub ${site ? "fav" : ""}`}>{d.file ? <FileIcon name={d.file} size={12} /> : site ? <Favicon host={site} size={13} /> : <Icon i={d.icon} size={11} stroke={1.8} />}</span>
      <div style={{ minWidth: 0 }}>
        <button className="step-row" onClick={() => expandable && setOpen(!open)}>
          {running ? <Shimmer>{d.ing}</Shimmer> : <b>{d.verb}</b>}
          <span className="arg trunc">{d.arg}</span>
          {b.done && /Edit|Write/.test(b.name) && <EditCount b={b} />}
          {expandable && !running && <Icon i={ArrowRight01Icon} size={11} className="chev" />}
        </button>
        <Collapse open={open}>
          <div className="step-detail">{/Edit|Write/.test(b.name) ? <DiffDetail b={b} /> : <div className="out">{b.output}</div>}</div>
        </Collapse>
        {b.shots?.length ? <div className="step-shots">{b.shots.map((x) => <ShotThumb key={x.url} url={x.url} caption={d.verb + " " + d.arg} />)}</div> : null}
      </div>
    </motion.div>
  );
}
function ShotThumb({ url, caption }: { url: string; caption?: string }) {
  const [big, setBig] = useState(false);
  return <><button className="step-shot" onClick={() => setBig(true)}><img src={url} alt="" /></button>{big && <Lightbox items={[{ url, caption }]} at={0} onClose={() => setBig(false)} />}</>;
}

type Todo = { content: string; status: "pending" | "in_progress" | "completed"; activeForm?: string };
function Plan({ todos }: { todos: Todo[] }) {
  const done = todos.filter((t) => t.status === "completed").length;
  return (
    <motion.div className="plan" layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <div className="plan-h">Task list <span className="mono">{done}/{todos.length}</span><span className="bar"><i style={{ width: `${(done / todos.length) * 100}%` }} /></span></div>
      {todos.map((t) => (
        <div key={t.content} className={`ptask ${t.status === "completed" ? "done" : t.status === "in_progress" ? "now" : ""}`}>
          <span className="box">{t.status === "completed" && <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.2 5 8.5l4.5-5" /></svg>}</span>
          <span className="tx">{t.status === "in_progress" ? <Shimmer>{t.activeForm ?? t.content}</Shimmer> : t.content}</span>
        </div>
      ))}
    </motion.div>
  );
}

function QuestionCard({ runId }: { runId?: string }) {
  const q = useStore((s) => s.questions.find((x) => x.runId === runId));
  const answer = useStore((s) => s.answer);
  const [text, setText] = useState("");
  if (!q) return null;
  return (
    <motion.div className="qcard glow on" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring}>
      <div className="qh"><Icon i={QuestionIcon} size={15} /> <span className="shimmer-ai">Your agent is asking</span></div>
      <div className="qq">{q.question}</div>
      {q.options.length > 0 && (
        <div className="qopts">
          {q.options.map((o, i) => (
            <motion.button key={o} className="qopt" onClick={() => answer(q.id, o)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.05 * i }} whileTap={{ scale: 0.96 }}>
              <span className="k">{i + 1}</span>{o}
            </motion.button>
          ))}
        </div>
      )}
      <div className="qfree">
        <input className="input" placeholder="Or type an answer…" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && text.trim() && answer(q.id, text.trim())} />
        <button className="btn ink" disabled={!text.trim()} onClick={() => answer(q.id, text.trim())}>Answer</button>
      </div>
    </motion.div>
  );
}

function GenArt({ seed }: { seed: string }) {
  const h = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const hues = [h % 360, (h >> 3) % 360, (h >> 6) % 360];
  return (
    <svg viewBox="0 0 400 250" className="gen-art" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id={`a${h}`} cx="30%" cy="35%" r="60%"><stop offset="0" stopColor={`hsl(${hues[0]} 90% 72%)`} /><stop offset="1" stopColor={`hsl(${hues[0]} 90% 72%)`} stopOpacity="0" /></radialGradient>
        <radialGradient id={`b${h}`} cx="75%" cy="70%" r="55%"><stop offset="0" stopColor={`hsl(${hues[1]} 85% 65%)`} /><stop offset="1" stopColor={`hsl(${hues[1]} 85% 65%)`} stopOpacity="0" /></radialGradient>
        <filter id={`n${h}`}><feTurbulence baseFrequency="0.9" numOctaves="2" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.06 0" /><feBlend in="SourceGraphic" /></filter>
      </defs>
      <rect width="400" height="250" fill={`hsl(${hues[2]} 30% 96%)`} />
      <rect width="400" height="250" fill={`url(#a${h})`} /><rect width="400" height="250" fill={`url(#b${h})`} />
      <g transform="translate(200 125)"><rect x="-34" y="-46" width="68" height="92" rx="34" fill="none" stroke="#0d0d0f" strokeWidth="11" /><path d="M20 -28 -20 28" stroke="#1f6bff" strokeWidth="11" strokeLinecap="round" /></g>
      <rect width="400" height="250" filter={`url(#n${h})`} opacity="0.6" />
    </svg>
  );
}

function GenCard({ g, threadId }: { g: Gen; threadId: string }) {
  const chooseGen = useStore((s) => s.chooseGen);
  const options = GEN_MODELS.filter((m) => m.kind === g.kind);
  const [sel, setSel] = useState(options[0].id);
  const [remember, setRemember] = useState(true);
  const model = GEN_MODELS.find((m) => m.id === g.model);
  if (g.status === "error") {
    return (
      <motion.div className="err-card" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        <Icon i={AlertCircleIcon} size={16} />
        <span style={{ flex: 1 }}>{g.error}</span>
        <button className="btn sm" onClick={() => useStore.getState().openSettings("account")}>Add key</button>
      </motion.div>
    );
  }
  if (g.status === "choose") {
    return (
      <motion.div className="gen-choose" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring}>
        <div className="qh"><Icon i={SparklesIcon} size={15} /> <span>Which model should make this {g.kind}?</span></div>
        <div className="gen-grid">
          {options.map((m, i) => (
            <motion.button key={m.id} className={`gen-opt ${sel === m.id ? "on" : ""}`} onClick={() => setSel(m.id)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.05 }}>
              <span className="n">{m.name}</span><span className="mk">{m.maker}</span><span className="nt">{m.note}</span>
              <span className="meta"><span>{m.cost}</span><span>{m.speed}</span>{i === 0 && <span className="tag New">Best</span>}</span>
            </motion.button>
          ))}
        </div>
        <div className="gen-foot">
          <button className="rem" onClick={() => setRemember(!remember)}><span className={`switch ${remember ? "on" : ""}`} /> Let Zero choose from now on <span className="muted">(recommended)</span></button>
          <span className="grow" />
          <button className="btn ink" onClick={() => chooseGen(threadId, g.id, sel, remember)}>Generate</button>
        </div>
      </motion.div>
    );
  }
  return (
    <motion.div className="gen-out" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={spring}>
      <div className="gen-frame">
        {g.status === "running" ? (
          <div className="gen-loading"><div className="flow" /><div className="gen-status"><span className="shimmer-ai">Generating with {model?.name}</span></div></div>
        ) : (
          <>{g.url ? <img src={g.url} alt={g.prompt} className="gen-art" /> : <GenArt seed={g.prompt} />}<Wave /></>
        )}
      </div>
      <div className="gen-meta"><Icon i={SparklesIcon} size={13} /> {model?.name} · {model?.maker}<span className="grow" />{g.status === "done" && <span className="mono">1600 × 1000</span>}</div>
    </motion.div>
  );
}

/** Finished messages never change, so they skip re-rendering while the latest one streams. */
const AiTurnView = memo(AiTurnViewInner, (a, b) => a.turn === b.turn && a.last === b.last && a.thread.id === b.thread.id && (!a.last || a.thread.status === b.thread.status));
function AiTurnViewInner({ turn, thread, last }: { turn: AiTurn; thread: Thread; last: boolean }) {
  const [think, setThink] = useState(false);
  const speaking = useSpeaking(turn.id);
  const st = useStore.getState();
  const plain = turn.blocks.filter((b) => b.k === "text").map((b) => (b as { text: string }).text).join("\n\n");
  const menu = (e: React.MouseEvent) => {
    if (window.getSelection()?.toString()) return;
    openContextMenu(e, [
      { label: "Copy reply", icon: Copy01Icon, onClick: () => navigator.clipboard?.writeText(plain) },
      { label: speaking ? "Stop reading" : "Read aloud", icon: VolumeHighIcon, onClick: () => speak(turn.id, plain) },
      { label: "Quote in reply", icon: QuoteDownIcon, onClick: () => st.askAgent(plain.split("\n").slice(0, 6).map((l) => "> " + l).join("\n") + "\n\n") },
      { sep: true },
      { label: "Retry", icon: RefreshIcon, onClick: () => { const u = [...thread.turns].reverse().find((x) => x.role === "user"); if (u?.role === "user") st.send(thread.id, u.text); } },
      { label: "Branch into new thread", icon: GitForkIcon, onClick: () => st.duplicateThread(thread.id) },
    ]);
  };
  const m = modelOf(turn.model);
  const running = turn.status === "running";
  const todos = [...turn.blocks].reverse().find((b) => b.k === "tool" && b.name === "TodoWrite") as ToolB | undefined;
  const thinking = turn.blocks.filter((b) => b.k === "thinking").map((b) => (b as { text: string }).text).join("");
  const sources = useMemo(() => [...new Set(turn.blocks.flatMap((b) => (b.k === "text" ? [...b.text.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((x) => x[1]) : [])))], [turn.blocks]);

  // Group consecutive blocks so steps render as one timeline and Task calls as one subagent panel.
  const groups: { kind: "steps" | "tasks" | "single" | "think" | "computer"; items: Block[] }[] = [];
  let planShown = false;
  let lastCu = -1; turn.blocks.forEach((x, i) => { if (x.k === "tool" && isComputerTool(x.name)) lastCu = i; });
  for (const [bi, b] of turn.blocks.entries()) {
    { const prev = groups[groups.length - 1]; if (prev?.kind === "computer" && bi < lastCu && (b.k === "thinking" || (b.k === "text" && b.text.length < 500))) { prev.items.push(b); continue; } }
    if (b.k === "thinking") { if (!b.text.trim()) continue; const prev = groups[groups.length - 1]; if (prev?.kind === "think") prev.items.push(b); else groups.push({ kind: "think", items: [b] }); continue; }
    if (b.k === "tool" && b.name === "ToolSearch") continue; // Claude Code loading its own tools: noise
    if (b.k === "tool" && b.name === "TodoWrite") { if (!planShown) { groups.push({ kind: "single", items: [b] }); planShown = true; } continue; }
    if (b.k === "tool" && /ask_user/.test(b.name)) { if (b.done) groups.push({ kind: "single", items: [b] }); continue; }
    if (b.k === "tool" && /(memory_search|memory_save)$/.test(b.name)) { groups.push({ kind: "single", items: [b] }); continue; }
    if (b.k === "tool" && /file_ops$/.test(b.name)) { groups.push({ kind: "single", items: [b] }); continue; }
    if (b.k === "tool" && /(sessions_list|inbox_read)$/.test(b.name) && !sessionsWorthShowing(b)) continue; // nothing else running: noise
    // Claiming files is bookkeeping between parallel agents; only a conflict is worth showing.
    if (b.k === "tool" && /claim_files$/.test(b.name) && !/"held_by"/.test(b.output ?? "")) continue;
    if (b.k === "tool" && /(session_message|wake_session|session_status|stop_session|inbox_read|sessions_list|claim_files)$/.test(b.name)) { groups.push({ kind: "single", items: [b] }); continue; }
    const kind = b.k === "tool" ? (b.name === "Task" || b.name === "Agent" || /spawn_session$/.test(b.name) ? "tasks" : isComputerTool(b.name) ? "computer" : "steps") : "single";
    const prev = groups[groups.length - 1];
    if (prev && prev.kind === kind && kind !== "single") prev.items.push(b);
    else groups.push({ kind, items: [b] });
  }
  const lastTool = [...turn.blocks].reverse().find((b) => b.k === "tool") as ToolB | undefined;
  const textStreaming = running && turn.blocks[turn.blocks.length - 1]?.k === "text";

  return (
    <div className={`msg-ai ${speaking ? "speaking" : ""}`} data-turn={turn.id} onContextMenu={menu}>
      <div className="who"><Brand id={m.brand} size={15} /><b>{m.name}</b>{turn.meta?.auto && <span className="auto-by" title={turn.meta.auto.reason}>via Auto</span>}{turn.meta?.account && !["claude", "codex"].includes(turn.meta.account) && <span className="acct-chip">{useStore.getState().prefs.accounts?.find((x) => x.id === turn.meta?.account)?.label}</span>}{m.effort && <span className="eff"><EffortBars effort={turn.effort} size={10} /></span>}{running && <RunTimer since={turn.started} />}</div>
      {running && !turn.blocks.length && <div className="think-btn"><Shimmer>{turn.meta?.routing ? "Choosing the best model" : "Thinking"}</Shimmer></div>}
      {groups.map((g, gi) => {
        if (g.kind === "think") return <ThinkRow key={gi} items={g.items as ThinkB[]} live={running && gi === groups.length - 1} />;
        if (g.kind === "tasks") return <Team key={gi} parent={thread} tasks={g.items as ToolB[]} />;
        if (g.kind === "computer") { const bot = botOfThread(thread); return <ComputerCard key={gi} items={g.items as ToolB[]} thread={thread} running={running && gi === groups.length - 1} who={bot ? { name: bot.name, avatar: <BotAvatar look={bot.look} size={22} state={running ? "working" : "idle"} bare />, tint: undefined } : undefined} />; }
        if (g.kind === "steps") return (
          <div className="steps" key={gi}>
            {(() => {
              let host = "";
              return mergeSearches(g.items as ToolB[]).map((x) => {
                if (Array.isArray(x)) return <SearchStep key={x[0].id} b={x[0]} blocks={x} running={running && x.some((y) => !y.done)} />;
                if (/app_(create|run)$/.test(x.name)) {
                  let o: { id?: string; name?: string } = {}; try { o = JSON.parse(x.output ?? "{}"); } catch { /* running */ }
                  const aid = o.id ?? (x.input.id as string | undefined);
                  const later = aid && turn.blocks.slice(turn.blocks.indexOf(x) + 1).some((y) => y.k === "tool" && /app_(create|run)$/.test(y.name) && (y.input.id === aid));
                  if (later) return <StepRow key={x.id} b={x} running={false} />;
                  return <AppCard key={x.id} id={aid} name={String(x.input.name ?? o.name ?? "App")} running={!x.done} />;
                }
                if (/artifact_(create|update)$/.test(x.name)) { let aid: string | undefined; try { aid = JSON.parse(x.output ?? "{}").id; } catch { /* not finished */ } aid = aid ?? (x.input.id as string | undefined);
                  // One live card per artifact: the newest call shows it, earlier ones are a one-line step.
                  const later = aid && turn.blocks.slice(turn.blocks.indexOf(x) + 1).some((y) => y.k === "tool" && /artifact_(create|update)$/.test(y.name) && (y.input.id === aid || (() => { try { return JSON.parse(y.output ?? "{}").id === aid; } catch { return false; } })()));
                  if (later) return <StepRow key={x.id} b={x} running={false} />;
                  let ver: number | undefined; try { ver = JSON.parse(x.output ?? "{}").version; } catch { /* running */ }
                  return <ArtifactCard version={ver} key={x.id} id={aid ?? (x.input.id as string | undefined)} title={String(x.input.title ?? "Artifact")} kind={String(x.input.kind ?? "")} code={typeof x.input.code === "string" ? x.input.code : undefined} running={!x.done} />; }
                if (isWeb(x)) host = hostOfUrl(x.input.url) || host;
                return <StepRow key={x.id} b={x} site={isWeb(x) ? host || undefined : undefined} running={running && !x.done && x === lastTool} />;
              });
            })()}
          </div>
        );
        const b = g.items[0];
        if (b.k === "tool" && b.name === "TodoWrite") return <Plan key={gi} todos={((todos ?? b).input.todos as Todo[]) ?? []} />;
        if (b.k === "tool" && /ask_user/.test(b.name)) return <div key={gi} className="answered"><Icon i={QuestionIcon} size={13} /> {String(b.input.question)} <b>{b.output}</b></div>;
        if (b.k === "tool" && /memory_search$/.test(b.name)) return <MemorySearchRow key={gi} b={b} />;
        if (b.k === "tool" && /memory_save$/.test(b.name)) return <MemorySaveCard key={gi} b={b} />;
        if (b.k === "tool" && /file_ops$/.test(b.name)) return <FileOpsCard key={gi} b={b} />;
        if (b.k === "tool" && /(session_message|wake_session|session_status|stop_session|inbox_read|sessions_list|claim_files)$/.test(b.name)) return <Relay key={gi} b={b} />;
        if (b.k === "text") { const live = textStreaming && gi === groups.length - 1; return <RevealText key={gi} text={b.text} animate={running} live={live} />; }
        if (b.k === "gen") return <GenCard key={gi} g={b} threadId={thread.id} />;
        if (b.k === "shot") return <ShotFigure key={gi} url={b.url} caption={b.caption} />;
        if (b.k === "error") return (
          <motion.div key={gi} className="err-card" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
            <Icon i={AlertCircleIcon} size={16} />
            <span>{b.text.split("`").map((s, i) => (i % 2 ? <code key={i}>{s}</code> : s))}</span>
          </motion.div>
        );
        return null;
      })}
      {running && turn.blocks.length > 0 && !(lastTool && !lastTool.done) && !(turn.blocks[turn.blocks.length - 1]?.k === "thinking") && <IdleHint pulse={`${turn.blocks.length}:${(turn.blocks[turn.blocks.length - 1] as { text?: string }).text?.length ?? 0}`} />}
      <QuestionCard runId={turn.runId} />
      {!running && sources.length > 0 && (
        <div className="sources-row">
          <span className="muted">Sources</span>
          {sources.slice(0, 8).map((u) => { const h = new URL(u).hostname.replace(/^www\./, ""); return <a key={u} href={u} target="_blank" rel="noreferrer" className="src"><Favicon host={h} size={14} />{h}</a>; })}
        </div>
      )}
      {!running && turn.status !== "running" && (
        <motion.div className={`foot-actions ${last ? "last" : ""} ${turn.meta?.feedback ? "rated" : ""}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>
          <CopyMorph text={plain} />
          <button className={`ib sm ${speaking ? "on" : ""}`} title={speaking ? "Stop reading" : "Read aloud"} onClick={() => speak(turn.id, plain)}><Icon i={VolumeHighIcon} size={14} /></button>
          <button className="ib sm" title="Retry" onClick={() => { const u = [...thread.turns].reverse().find((x) => x.role === "user"); if (u?.role === "user") st.send(thread.id, u.text); }}><Icon i={RefreshIcon} size={14} /></button>
          <button className="ib sm" title="Branch" onClick={() => st.duplicateThread(thread.id)}><Icon i={GitForkIcon} size={14} /></button>
          <Feedback turn={turn} thread={thread} plain={plain} />
          {turn.meta?.durationMs ? <span className="meta">{(turn.meta.durationMs / 1000).toFixed(1)}s{turn.meta.tokens ? ` · ${(turn.meta.tokens / 1000).toFixed(1)}k tokens` : ""}</span> : null}
        </motion.div>
      )}
    </div>
  );
}

export function ThreadView({ id }: { id: string }) {
  const thread = useStore((s) => s.threads[id]);
  const { send, stop, enqueue, sendNow } = useStore.getState();
  const [atBottom, setAtBottom] = useState(true);
  // Long chats render the latest turns; earlier ones load on demand.
  const [limit, setLimit] = useState(24);
  useEffect(() => { setLimit(40); }, [id]);
  const end = useRef<HTMLDivElement>(null);
  const sc = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastTurn = thread?.turns[thread.turns.length - 1];
  const blocksLen = (thread?.turns.length ?? 0) * 1e6 + (lastTurn?.role === "assistant" ? lastTurn.blocks.reduce((a, b) => a + (b.k === "text" ? b.text.length : 1), 0) : 0);
  const streaming = lastTurn?.role === "assistant" && lastTurn.status === "running";

  // While streaming, follow instantly; smooth scrolling every frame causes jank.
  useEffect(() => { if (stick.current) sc.current?.scrollTo({ top: sc.current.scrollHeight, behavior: streaming ? "auto" : "smooth" }); }, [blocksLen, streaming]);
  if (!thread) return <div className="view" />;
  const lastAi = [...thread.turns].reverse().find((t) => t.role === "assistant") as AiTurn | undefined;
  const live = lastAi?.status === "running";

  return (
    <div className={`view ${thread.projectId === "__chat" || thread.projectId.startsWith("__bot:") ? "chat-thread" : ""}${thread.projectId.startsWith("__bot:") ? " bot-thread" : ""}`}>
      {thread.projectId.startsWith("__bot:") && <BotHeader thread={thread} />}
      <div className="scroll" ref={sc} onScroll={(e) => { const el = e.currentTarget; const b = el.scrollHeight - el.scrollTop - el.clientHeight < 80; stick.current = b; if (b !== atBottom) setAtBottom(b); }}>
        <div className="thread">
          {thread.projectId.startsWith("__bot:") && <BotWelcome thread={thread} />}
          {thread.turns.length > limit && (
            <button className="earlier" onClick={() => setLimit((l) => l + 24)}>Show {Math.min(24, thread.turns.length - limit)} earlier messages</button>
          )}
          {thread.turns.slice(-limit).map((t, ti, arr) => <Fragment key={"f" + t.id}>{thread.compact && thread.turns.length - arr.length + ti === thread.compact.upto && <CompactDivider c={thread.compact} threadId={thread.id} />}{t.role === "user" && routineOf(t.text) ? <RoutineMark title={routineOf(t.text)!} /> : t.role === "user" ? (
            <motion.div key={t.id} className="msg-user-wrap" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={spring}
              onContextMenu={(e) => { if (window.getSelection()?.toString()) return; openContextMenu(e, [
                { label: "Copy", icon: Copy01Icon, onClick: () => navigator.clipboard?.writeText(t.text) },
                { label: "Edit and resend", icon: PencilEdit02Icon, onClick: () => useStore.getState().askAgent(t.text) },
                { label: "Send again", icon: RefreshIcon, onClick: () => send(id, t.text, t.files) },
              ]); }}>
              {t.files && t.files.length > 0 && (
                <div className="sent-files">
                  {t.files.map((f, i) => f.kind === "image" && f.url
                    ? <motion.img key={i} src={f.url} className="sent-img" role="button" title={`Preview ${f.name}`} onClick={() => void openAttachment(f)} initial={{ scale: 0.8, opacity: 0, rotate: -3 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ ...spring, delay: i * 0.05 }} />
                    : <button key={i} className="fchip sent-file" title={`Preview ${f.name}`} onClick={() => void openAttachment(f)}><FileIcon name={f.name} size={15} /><span className="trunc">{f.name}</span></button>)}
                </div>
              )}
              <div className="msg-user">{t.text}</div>
              <div className="hover-actions">
                <button className="ib sm" title="Edit"><Icon i={PencilEdit02Icon} size={13} /></button>
                <button className="ib sm" title="Copy" onClick={() => navigator.clipboard?.writeText(t.text)}><Icon i={Copy01Icon} size={13} /></button>
              </div>
            </motion.div>
          ) : <AiTurnView key={t.id} turn={t} thread={thread} last={t === lastAi} />}</Fragment>)}
          {thread.compact && thread.compact.upto >= thread.turns.length && <CompactDivider c={thread.compact} threadId={thread.id} />}
          <div ref={end} />
        </div>
      </div>
      <div className="composer-zone">
        <JumpPill show={!atBottom} live={live} onJump={() => { stick.current = true; setAtBottom(true); sc.current?.scrollTo({ top: sc.current.scrollHeight, behavior: "smooth" }); }} />
        <ResumeCard thread={thread} />
        <QueuePanel threadId={id} />
        <ContextPill thread={thread} />
        <Composer run={live ? "running" : "idle"}
          placeholder={live ? "Queue a follow-up · Enter to queue, Ctrl+Enter to send now" : "Reply, steer, or drop files…"}
          onSend={(t, f) => send(id, t, f)} onStop={() => stop(id)} onQueue={(t, f) => enqueue(id, t, f)} onNow={(t, f) => sendNow(id, t, f)} />
        <ComposerMeta branch={thread.branch} workspace={thread.projectId === "__chat" ? thread.cwd : undefined} />
      </div>
      <WaveOn k={"thread:" + id} />
    </div>
  );
}
