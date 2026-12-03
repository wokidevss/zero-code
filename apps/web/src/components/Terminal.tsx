/* Terminal panel: real PTY shells (xterm.js + node-pty) and a live log of every command the agents ran. */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Terminal as XTerm, type ITheme } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import {
  Add01Icon, Cancel01Icon, ComputerTerminal01Icon, AiBrain01Icon, Copy01Icon, ArrowDown01Icon, Tick02Icon, AlertCircleIcon, PlayIcon, Delete02Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Brand } from "../brand";
import { native, sysApi } from "../bridge";
import { useStore, modelOf, cleanCommand, type Block } from "../store";
import { spring } from "../ui";

type Pty = {
  create: (id: string, cwd: string, cols: number, rows: number) => Promise<{ shell: string; buffer: string; reattached: boolean }>;
  write: (id: string, d: string) => Promise<void>; resize: (id: string, c: number, r: number) => Promise<void>; kill: (id: string) => Promise<void>;
  onEvent: (cb: (ev: { id: string; type: "data" | "exit"; data?: string; code?: number }) => void) => () => void;
};
const pty = (native as unknown as { pty?: Pty } | undefined)?.pty;

/* Sessions live outside React so they survive the panel being closed or switched. */
type Sess = { id: string; title: string; cwd: string; shell?: string; exited?: boolean };
let sessions: Sess[] = [];
let activeId = "agent";
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const store = {
  sub: (f: () => void) => { subs.add(f); return () => subs.delete(f); },
  snap: () => sessions,
  active: () => activeId,
  setActive: (id: string) => { activeId = id; emit(); },
  add: (cwd: string) => { const n = sessions.length + 1; const s = { id: "pty" + Date.now().toString(36), title: `Shell ${n}`, cwd }; sessions = [...sessions, s]; activeId = s.id; emit(); return s; },
  patch: (id: string, p: Partial<Sess>) => { sessions = sessions.map((s) => (s.id === id ? { ...s, ...p } : s)); emit(); },
  remove: (id: string) => { void pty?.kill(id); sessions = sessions.filter((s) => s.id !== id); if (activeId === id) activeId = sessions[sessions.length - 1]?.id ?? "agent"; emit(); },
};
/** Let other parts of the app (agent command log, deploy) type into the current shell. */
export function runInShell(command: string, cwd: string) {
  let s = sessions.find((x) => x.id === activeId && !x.exited) ?? sessions.find((x) => !x.exited);
  if (!s) s = store.add(cwd);
  store.setActive(s.id);
  useStore.getState().openDock("terminal");
  const id = s.id;
  setTimeout(() => void pty?.write(id, command + "\r"), s.shell ? 0 : 900);
}

const css = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function themeOf(): ITheme {
  const dark = document.documentElement.dataset.theme && /dark|graphite|midnight/.test(document.documentElement.dataset.theme);
  return {
    background: css("--panel") || (dark ? "#19191c" : "#ffffff"), foreground: css("--ink") || (dark ? "#ededef" : "#0d0d0f"),
    cursor: css("--ac") || "#1f6bff", cursorAccent: css("--panel"), selectionBackground: dark ? "rgba(110,168,255,.3)" : "rgba(31,107,255,.18)",
    black: dark ? "#45454c" : "#0d0d0f", red: dark ? "#f2727a" : "#d1343f", green: dark ? "#46c787" : "#138a4a", yellow: dark ? "#e8a94e" : "#a86a0c",
    blue: dark ? "#7fb2ff" : "#0a5bd6", magenta: dark ? "#c49bff" : "#8a3ffc", cyan: dark ? "#79c7e8" : "#0b6e99", white: dark ? "#ededef" : "#55555c",
    brightBlack: dark ? "#6e6e76" : "#8a8a92", brightRed: "#ff8f86", brightGreen: "#6fdca2", brightYellow: "#f2c27a", brightBlue: "#9cc4ff", brightMagenta: "#d6b8ff", brightCyan: "#9ad8f0", brightWhite: dark ? "#ffffff" : "#0d0d0f",
  };
}

function Shell({ s }: { s: Sess }) {
  const host = useRef<HTMLDivElement>(null);
  const theme = useStore((x) => x.appearance.theme);
  const term = useRef<XTerm | null>(null);
  useEffect(() => {
    if (!host.current) return;
    const t = new XTerm({ fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", fontSize: 12.5, lineHeight: 1.25, cursorBlink: true, allowProposedApi: true, scrollback: 8000, theme: themeOf(), macOptionIsMeta: true });
    const fit = new FitAddon();
    t.loadAddon(fit);
    t.loadAddon(new WebLinksAddon((_e, uri) => sysApi.open(uri)));
    let disposed = false;
    // xterm measures its cell size when opened; opening in a zero-size panel breaks it ("dimensions").
    const el = host.current;
    const openWhenSized = () => { if (disposed || t.element) return; if (el.offsetWidth > 0 && el.offsetHeight > 0) { t.open(el); requestAnimationFrame(doFit); } else requestAnimationFrame(openWhenSized); };
    term.current = t;
    const doFit = () => { if (disposed || !t.element || !host.current?.offsetWidth || !host.current.offsetHeight) return; try { fit.fit(); void pty?.resize(s.id, t.cols, t.rows); } catch { /* not laid out yet */ } };
    openWhenSized();
    const ro = new ResizeObserver(() => requestAnimationFrame(doFit));
    ro.observe(host.current);
    const off = pty?.onEvent((ev) => {
      if (ev.id !== s.id) return;
      if (ev.type === "data" && ev.data) t.write(ev.data);
      else if (ev.type === "exit") { t.write(`\r\n\x1b[2m[process exited with code ${ev.code}]\x1b[0m\r\n`); store.patch(s.id, { exited: true }); }
    });
    t.onData((d) => void pty?.write(s.id, d));
    // Ctrl+C copies when text is selected, otherwise it interrupts; Ctrl+V pastes.
    t.attachCustomKeyEventHandler((e) => {
      if (e.type !== "keydown") return true;
      if ((e.ctrlKey || e.metaKey) && e.key === "c" && t.hasSelection()) { void navigator.clipboard.writeText(t.getSelection()); t.clearSelection(); return false; }
      if ((e.ctrlKey || e.metaKey) && e.key === "v") { void navigator.clipboard.readText().then((x) => t.paste(x)); return false; }
      return true;
    });
    if (pty) {
      pty.create(s.id, s.cwd, t.cols || 80, t.rows || 24).then((r) => {
        if (r.buffer) t.write(r.buffer);
        store.patch(s.id, { shell: r.shell });
        t.focus();
      }, (e: Error) => t.write(`\x1b[31m${e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "")}\x1b[0m\r\n`));
    } else {
      t.write("\x1b[2mShells run in the Zero desktop app. This browser preview can't start processes.\x1b[0m\r\n");
    }
    return () => { disposed = true; ro.disconnect(); off?.(); t.dispose(); term.current = null; };
  }, [s.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (term.current) term.current.options.theme = themeOf(); }, [theme]);
  return <div ref={host} className="xterm-host" onClick={() => term.current?.focus()} />;
}

/* ------------ commands the agents ran ------------ */
type Cmd = { id: string; command: string; ok?: boolean; done?: boolean; output?: string; thread: string; threadTitle: string; brand: string; at: number };
const SHELL_TOOLS = new Set(["Bash", "PowerShell", "shell", "exec_command", "run_command"]);
const stripAnsi = (s: string) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");

function AgentLog({ cwd }: { cwd: string }) {
  const threads = useStore((s) => s.threads);
  const projectId = useStore((s) => s.projectId);
  const activeTab = useStore((s) => s.tabs.find((t) => t.id === s.active));
  const [scope, setScope] = useState<"thread" | "project">("thread");
  const [open, setOpen] = useState<string | null>(null);
  const cmds = useMemo(() => {
    const out: Cmd[] = [];
    for (const t of Object.values(threads)) {
      if (t.projectId !== projectId) continue;
      if (scope === "thread" && activeTab?.kind === "thread" && activeTab.ref !== t.id) continue;
      t.turns.forEach((turn, ti) => {
        if (turn.role !== "assistant") return;
        turn.blocks.forEach((b: Block) => {
          if (b.k !== "tool" || !SHELL_TOOLS.has(b.name)) return;
          out.push({ id: t.id + b.id, command: cleanCommand(String(b.input.command ?? b.input.cmd ?? "")), ok: b.ok, done: b.done, output: b.output, thread: t.id, threadTitle: t.title, brand: modelOf(turn.model).brand, at: (turn.started ?? t.created) + ti });
        });
      });
    }
    return out.sort((a, b) => a.at - b.at);
  }, [threads, projectId, scope, activeTab]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [cmds.length]);
  const running = cmds.filter((c) => !c.done).length;
  return (
    <div className="alog">
      <div className="alog-bar">
        <div className="mini-seg">
          <button className={scope === "thread" ? "on" : ""} onClick={() => setScope("thread")} style={{ width: "auto", padding: "0 8px" }}>This thread</button>
          <button className={scope === "project" ? "on" : ""} onClick={() => setScope("project")} style={{ width: "auto", padding: "0 8px" }}>All threads</button>
        </div>
        <span className="grow" />
        <span className="muted" style={{ fontSize: "0.78rem" }}>{cmds.length} command{cmds.length === 1 ? "" : "s"}{running ? ` · ${running} running` : ""}</span>
      </div>
      {!cmds.length ? (
        <div className="dock-empty"><Icon i={AiBrain01Icon} size={22} /><b>No agent commands yet</b><span>Every shell command an agent runs shows up here live, with its output and exit status.</span></div>
      ) : (
        <div className="alog-list">
          {cmds.map((c) => {
            const isOpen = open === c.id || !c.done;
            const out = stripAnsi(c.output ?? "").trimEnd();
            return (
              <motion.div key={c.id} layout="position" className={`acmd ${c.done ? (c.ok === false ? "bad" : "good") : "run"}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
                <button className="acmd-h" onClick={() => setOpen(open === c.id ? null : c.id)}>
                  <span className="acmd-st">{!c.done ? <span className="ck-spin" /> : c.ok === false ? <Icon i={AlertCircleIcon} size={12} /> : <Icon i={Tick02Icon} size={12} stroke={2.4} />}</span>
                  <span className="acmd-p">❯</span>
                  <code className="acmd-c">{c.command}</code>
                  {scope === "project" && <span className="acmd-t trunc"><Brand id={c.brand as never} size={11} />{c.threadTitle}</span>}
                  <Icon i={ArrowDown01Icon} size={11} className={`acmd-chev ${isOpen ? "open" : ""}`} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div className="acmd-out" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }}>
                      {out ? <pre>{out.length > 6000 ? "…" + out.slice(-6000) : out}</pre> : <pre className="muted">{c.done ? "(no output)" : "Running…"}</pre>}
                      <div className="acmd-act">
                        <button className="btn sm ghost" onClick={() => navigator.clipboard?.writeText(c.command)}><Icon i={Copy01Icon} size={12} /> Copy command</button>
                        {pty && <button className="btn sm ghost" onClick={() => runInShell(c.command, cwd)}><Icon i={PlayIcon} size={12} /> Run in a shell</button>}
                        {c.thread && scope === "project" && <button className="btn sm ghost" onClick={() => useStore.getState().open({ kind: "thread", ref: c.thread })}>Open thread</button>}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
          <div ref={end} />
        </div>
      )}
    </div>
  );
}

export function TerminalPanel({ cwd }: { cwd: string }) {
  const list = useSyncExternalStore(store.sub, store.snap);
  const active = useSyncExternalStore(store.sub, store.active);
  useEffect(() => { if (!sessions.length && pty && !cwd.startsWith("~")) store.add(cwd); }, [cwd]);
  const cur = list.find((s) => s.id === active);
  return (
    <>
      <div className="ttabs">
        <button className={`ttab ${active === "agent" ? "on" : ""}`} onClick={() => store.setActive("agent")}>
          {active === "agent" && <motion.span layoutId="ttab-on" className="ttab-bg" transition={spring} />}
          <Icon i={AiBrain01Icon} size={13} /> Agent commands
        </button>
        {list.map((s) => (
          <button key={s.id} className={`ttab ${active === s.id ? "on" : ""} ${s.exited ? "dead" : ""}`} onClick={() => store.setActive(s.id)} onAuxClick={(e) => { if (e.button === 1) store.remove(s.id); }}>
            {active === s.id && <motion.span layoutId="ttab-on" className="ttab-bg" transition={spring} />}
            <Icon i={ComputerTerminal01Icon} size={13} /><span className="trunc">{s.title}</span>
            <span className="x" role="button" title="Close shell" onClick={(e) => { e.stopPropagation(); store.remove(s.id); }}><Icon i={Cancel01Icon} size={10} /></span>
          </button>
        ))}
        <button className="ib sm" title="New shell" disabled={!pty} onClick={() => store.add(cwd)}><Icon i={Add01Icon} size={13} /></button>
        <span className="grow" />
        {cur && <span className="ttab-meta mono trunc" title={cur.cwd}>{cur.shell ?? "…"} · {cur.cwd.split(/[\\/]/).pop()}</span>}
        {cur?.exited && <button className="ib sm" title="Remove" onClick={() => store.remove(cur.id)}><Icon i={Delete02Icon} size={13} /></button>}
      </div>
      <div className="tbody">
        {active === "agent" || !cur ? <AgentLog cwd={cwd} /> : <Shell key={cur.id} s={cur} />}
      </div>
    </>
  );
}
