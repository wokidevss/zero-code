import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  WorkflowSquare10Icon, Tick02Icon, StopIcon, ArrowUpRight01Icon, Message01Icon, ArrowLeft01Icon, Notification01Icon,
  Search01Icon, File01Icon, FileEditIcon, ComputerTerminal01Icon, SparklesIcon, AlertCircleIcon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { Brand, type BrandId } from "../brand";
import { useStore, modelOf, type Block, type Thread } from "../store";
import { MODELS } from "../data";
import { Shimmer } from "../effects";
import { openContextMenu, spring } from "../ui";

type ToolB = Extract<Block, { k: "tool" }>;
const AGENT_BRAND: Record<string, BrandId> = { claude: "claude", codex: "openai", gemini: "gemini", opencode: "opencode", ollama: "ollama" };
const short = (s: string, n = 60) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const actIcon = (t: string): IconData => (/^(Read|Opened)/i.test(t) ? File01Icon : /^(Edit|Write|Wrote)/i.test(t) ? FileEditIcon : /^(Bash|Ran|Running)/i.test(t) ? ComputerTerminal01Icon : /^(Grep|Glob|Search)/i.test(t) ? Search01Icon : SparklesIcon);

/** One shape for both Claude Task subagents and Zero-spawned sessions. */
type Member = { key: string; name: string; brand: BrandId; model: string; state: "working" | "done" | "needs" | "failed"; acts: string[]; started: number; open: () => void; stop: () => void; message?: (t: string) => void; output?: string };

function useMembers(parent: Thread, tasks: ToolB[]): Member[] {
  const s = useStore();
  return tasks.map((t) => {
    const childId = t.input.session as string | undefined;
    const child = childId ? s.threads[childId] : undefined;
    if (child) {
      const last = [...child.turns].reverse().find((x) => x.role === "assistant");
      const acts = last?.role === "assistant" ? last.blocks.filter((b) => b.k === "tool").map((b) => { const tb = b as ToolB; return `${tb.name.replace(/^mcp__zero__/, "")} ${String(tb.input.file_path ?? tb.input.command ?? tb.input.pattern ?? "").split(/[\\/]/).pop()}`.trim(); }) : [];
      const m = modelOf(child.model);
      return {
        key: t.id, name: child.title, brand: m.brand, model: m.name, acts, started: child.created,
        state: child.status === "running" ? "working" : child.status === "needs" ? "needs" : child.status === "error" ? "failed" : child.status === "done" ? "done" : "working",
        open: () => s.open({ kind: "thread", ref: child.id }), stop: () => s.stop(child.id),
        message: (text: string) => s.wakeThread(child.id, text, parent.title),
      };
    }
    const brand = AGENT_BRAND[String(t.input.agent ?? "claude")] ?? "claude";
    return {
      key: t.id, name: String(t.input.description ?? t.input.title ?? "Subagent"), brand, model: String(t.input.model ?? t.input.subagent_type ?? MODELS.find((m) => m.brand === brand)?.name ?? ""),
      state: t.done ? (t.ok === false ? "failed" : "done") : "working", acts: t.progress ?? [], started: 0, output: t.output,
      open: () => s.open({ kind: "agent", ref: `${parent.id}::${t.id}` }), stop: () => s.stop(parent.id),
    };
  });
}

function MemberRow({ m, i }: { m: Member; i: number }) {
  const [msg, setMsg] = useState<string | null>(null);
  const last = m.acts[m.acts.length - 1];
  const menu = (e: React.MouseEvent) => openContextMenu(e, [
    { label: "Open", icon: ArrowUpRight01Icon, onClick: m.open },
    ...(m.message ? [{ label: "Message", icon: Message01Icon, onClick: () => setMsg("") }] : []),
    ...(m.state === "working" ? [{ label: "Stop", icon: StopIcon, danger: true, onClick: m.stop }] : []),
  ]);
  return (
    <motion.div className={`mem ${m.state}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.05 }} onContextMenu={menu}>
      <button className="mem-main" onClick={m.open}>
        <span className={`mem-av ${m.state}`}>
          <Brand id={m.brand} size={16} />
          {m.state === "working" && <span className="mem-ring" />}
          {m.state === "done" && <motion.span className="mem-badge ok" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}><Icon i={Tick02Icon} size={8} stroke={3} /></motion.span>}
          {m.state === "needs" && <span className="mem-badge warn" />}
          {m.state === "failed" && <span className="mem-badge err"><Icon i={AlertCircleIcon} size={8} /></span>}
        </span>
        <span className="mem-tx">
          <span className="mem-n"><span className="trunc">{m.name}</span><span className="mem-model">{m.model}</span></span>
          <span className="mem-st">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={m.state + (last ?? "")} className="trunc" initial={{ y: 9, opacity: 0, filter: "blur(3px)" }} animate={{ y: 0, opacity: 1, filter: "blur(0px)" }} exit={{ y: -9, opacity: 0, filter: "blur(3px)" }} transition={{ duration: 0.22 }}>
                {m.state === "working" ? <Shimmer>{last ?? "Starting up"}</Shimmer> : m.state === "needs" ? "Waiting for you" : m.state === "failed" ? "Stopped with an error" : `Done${m.output ? ` · ${short(m.output, 40)}` : ""}`}
              </motion.span>
            </AnimatePresence>
          </span>
        </span>
        <span className="mem-trail">{m.acts.slice(-6).map((a, j) => <span key={j} className="mt" title={a}><Icon i={actIcon(a)} size={10} /></span>)}</span>
      </button>
      <span className="mem-ctl">
        {m.message && <button className="ib sm" title="Message" onClick={() => setMsg(msg === null ? "" : null)}><Icon i={Message01Icon} size={13} /></button>}
        {m.state === "working" && <button className="ib sm" title="Stop" onClick={m.stop}><Icon i={StopIcon} size={13} /></button>}
        <button className="ib sm" title="Open" onClick={m.open}><Icon i={ArrowUpRight01Icon} size={13} /></button>
      </span>
      <AnimatePresence>
        {msg !== null && (
          <motion.div className="mem-msg" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <input autoFocus value={msg} placeholder={`Message ${m.name}… it wakes up if idle`} onChange={(e) => setMsg(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && msg.trim()) { m.message?.(msg.trim()); setMsg(null); } if (e.key === "Escape") setMsg(null); }} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function Team({ parent, tasks }: { parent: Thread; tasks: ToolB[] }) {
  const members = useMembers(parent, tasks);
  const done = members.filter((m) => m.state === "done").length;
  const working = members.some((m) => m.state === "working");
  const [t0] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!working) return; const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, [working]);
  return (
    <motion.div className={`team ${working ? "working" : ""}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <div className="team-h">
        <span className="team-ico"><Icon i={WorkflowSquare10Icon} size={14} /></span>
        <b>{members.length} {members.length === 1 ? "agent" : "agents"}</b>
        <span className="muted">{working ? "working in parallel" : "finished"}</span>
        <span className="grow" />
        <span className="mono muted">{done}/{members.length} · {Math.round((now - t0) / 1000)}s</span>
        {working && <button className="btn ghost sm" onClick={() => members.forEach((m) => m.state === "working" && m.stop())}><Icon i={StopIcon} size={12} /> Stop all</button>}
      </div>
      <div className="team-bar"><i style={{ width: `${(done / Math.max(1, members.length)) * 100}%` }} />{working && <span className="ai-line" />}</div>
      <div className="team-list">{members.map((m, i) => <MemberRow key={m.key} m={m} i={i} />)}</div>
    </motion.div>
  );
}

/** Small inline rows for agents talking to each other. */
export function Relay({ b }: { b: ToolB }) {
  const s = useStore();
  const n = b.name.replace(/^mcp__zero__/, "");
  const target = b.input.id ? s.threads[String(b.input.id)] : undefined;
  const text = n === "wake_session" ? <>Woke <b>{target?.title ?? "a session"}</b>{b.input.message ? <>: “{short(String(b.input.message), 70)}”</> : null}</>
    : n === "session_message" ? <>Messaged <b>{target?.title ?? "a session"}</b>: “{short(String(b.input.text ?? ""), 70)}”</>
    : n === "session_status" ? <>Checked on {target ? <b>{target.title}</b> : "the team"}</>
    : n === "stop_session" ? <>Stopped <b>{target?.title ?? "a session"}</b></>
    : n === "inbox_read" ? <>Read messages from other sessions</>
    : n === "claim_files" ? <>Claimed {((b.input.paths as string[]) ?? []).map((p) => p.split(/[\\/]/).pop()).join(", ")}</>
    : <>Listed sessions in this project</>;
  return (
    <motion.div className="relay" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={spring} onClick={() => target && s.open({ kind: "thread", ref: target.id })}>
      <span className="relay-ico"><Icon i={n === "wake_session" ? Notification01Icon : Message01Icon} size={11} /></span>
      <span className="trunc">{text}</span>
      {!b.done && <span className="spinner" />}
    </motion.div>
  );
}

/** Tab for a single Task subagent: its own live progress, with stop. */
export function AgentView({ id: refStr }: { id: string }) {
  const [threadId, toolId] = refStr.split("::");
  const s = useStore();
  const parent = s.threads[threadId];
  const tool = parent?.turns.flatMap((t) => (t.role === "assistant" ? t.blocks : [])).find((b) => b.k === "tool" && b.id === toolId) as ToolB | undefined;
  if (!parent || !tool) return <div className="view"><div className="dock-empty">This agent has finished and its run is gone.</div></div>;
  const brand = AGENT_BRAND[String(tool.input.agent ?? "claude")] ?? "claude";
  const acts = tool.progress ?? [];
  const working = !tool.done;
  return (
    <div className="view">
      <div className="scroll">
        <div className="agent-page">
          <button className="crumb-back" onClick={() => s.open({ kind: "thread", ref: threadId })}><Icon i={ArrowLeft01Icon} size={13} /> {parent.title}</button>
          <div className="agent-head">
            <span className={`mem-av big ${working ? "working" : "done"}`}><Brand id={brand} size={26} />{working && <span className="mem-ring" />}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1>{String(tool.input.description ?? "Subagent")}</h1>
              <div className="muted">{String(tool.input.model ?? tool.input.subagent_type ?? "")} · {working ? <Shimmer>working</Shimmer> : tool.ok === false ? "failed" : "done"} · {acts.length} actions</div>
            </div>
            {working && <button className="btn" onClick={() => s.stop(threadId)}><Icon i={StopIcon} size={13} /> Stop</button>}
          </div>
          {tool.input.prompt ? <div className="agent-brief"><div className="h">Brief</div>{String(tool.input.prompt)}</div> : null}
          <div className="steps">
            {acts.map((a, i) => (
              <motion.div key={i} className="step" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
                <span className="nub"><Icon i={actIcon(a)} size={11} /></span>
                <div className="step-row">{i === acts.length - 1 && working ? <Shimmer>{a}</Shimmer> : <b>{a.split(" ")[0]}</b>}<span className="arg trunc">{i === acts.length - 1 && working ? "" : a.split(" ").slice(1).join(" ")}</span></div>
              </motion.div>
            ))}
            {!acts.length && <div className="muted">Waiting for the first action…</div>}
          </div>
          {tool.output && <div className="agent-out"><div className="h">Result</div>{tool.output}</div>}
        </div>
      </div>
    </div>
  );
}
