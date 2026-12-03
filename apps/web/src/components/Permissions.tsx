/* Permissions: how much agents may do without asking, the approval card, and the settings page. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ComputerTerminal01Icon, PencilEdit02Icon, Globe02Icon, Cursor01Icon, ComputerIcon, Shield01Icon, Tick02Icon,
  Delete02Icon, ArrowDown01Icon, StopIcon, File02Icon, PlugSocketIcon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { Brand } from "../brand";
import { useStore, modelOf, routeOf } from "../store";
import { sysApi , isDesktop } from "../bridge";
import { Switch, Popover, spring } from "../ui";
import { EdgeGlow } from "../effects";
import { sound } from "../sound";

export type PermMode = "ask" | "edits" | "all";
export type PermRule = { id: string; tool: string; match?: string; kind: "exact" | "prefix" | "any"; added: number };
export type PermPrefs = { mode: PermMode; rules: PermRule[]; browser: boolean; computer: boolean };
export const DEFAULT_PERMS: PermPrefs = { mode: "edits", rules: [], browser: false, computer: false };

const EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);
const READ_TOOLS = new Set(["Read", "Glob", "Grep", "LS", "NotebookRead", "TodoWrite", "Task", "Agent", "WebSearch", "WebFetch", "ToolSearch", "Skill", "AskUserQuestion", "BashOutput", "ListMcpResourcesTool", "ReadMcpResourceTool", "ExitPlanMode"]);
const subject = (tool: string, input: Record<string, unknown>) => String(input.command ?? input.file_path ?? input.path ?? input.url ?? input.pattern ?? "");
const firstWord = (cmd: string) => cmd.trim().split(/\s+/)[0] ?? "";

/** Would the user's settings allow this without asking? */
export function allowedByPrefs(p: PermPrefs, tool: string, input: Record<string, unknown>) {
  if (p.mode === "all") return true;
  if (tool === "browser") return p.browser;
  if (tool === "computer") return p.computer;
  if (READ_TOOLS.has(tool) || tool.startsWith("mcp__zero__")) return true;
  if (p.mode === "edits" && EDIT_TOOLS.has(tool)) return true;
  const sub = subject(tool, input);
  // A prefix rule never covers chained or substituted commands: "pnpm i && rm -rf x" still asks.
  const chained = /&&|\|\||[;|`\n<>]|\$\(/.test(sub);
  return p.rules.some((r) => r.tool === tool && (r.kind === "any" || (r.kind === "exact" ? sub === r.match : !chained && (sub === r.match || sub.startsWith((r.match ?? "") + " ")))));
}
/** Saved rules in Claude Code's --allowedTools syntax, so approved commands don't even round-trip. */
export function cliAllow(p: PermPrefs) {
  return p.rules.filter((r) => !["browser", "computer"].includes(r.tool)).map((r) => (r.kind === "any" ? r.tool : r.tool === "Bash" ? (r.kind === "prefix" ? `Bash(${r.match}:*)` : `Bash(${r.match})`) : r.tool));
}

/* ---- the queue of pending approvals ---- */
export type Pending = { id: string; runId: string; tool: string; input: Record<string, unknown>; kind: "tool" | "browser" | "computer"; at: number; resolve: (r: { behavior: "allow" | "deny"; message?: string }) => void };
let queue: Pending[] = [];
const subs = new Set<() => void>();
const ping = () => subs.forEach((f) => f());
export function requestApproval(p: Omit<Pending, "id" | "at" | "resolve">) {
  const prefs = useStore.getState().prefs.permissions ?? DEFAULT_PERMS;
  if (allowedByPrefs(prefs, p.tool, p.input)) return Promise.resolve({ behavior: "allow" as const });
  return new Promise<{ behavior: "allow" | "deny"; message?: string }>((resolve) => {
    queue = [...queue, { ...p, id: Math.random().toString(36).slice(2), at: Date.now(), resolve }];
    ping();
    const s = useStore.getState();
    if (s.prefs.sounds) sound("pop");
    if (s.prefs.notifications && !document.hasFocus()) sysApi.notify("An agent is waiting for your OK", describe(p.tool, p.input).title);
    const route = routeOf(p.runId);
    if (route?.kind === "thread") s.patchThread(route.threadId, { status: "needs" });
  });
}
function settle(id: string, r: { behavior: "allow" | "deny"; message?: string }) {
  const it = queue.find((q) => q.id === id);
  if (!it) return;
  queue = queue.filter((q) => q.id !== id);
  ping();
  const route = routeOf(it.runId);
  if (route?.kind === "thread") useStore.getState().patchThread(route.threadId, { status: "running" });
  it.resolve(r);
}
const usePending = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => queue);

/* ---- wording ---- */
function describe(tool: string, input: Record<string, unknown>): { icon: IconData; title: string; body?: string; mono?: boolean } {
  const sub = subject(tool, input);
  if (tool === "Bash" || tool === "PowerShell") return { icon: ComputerTerminal01Icon, title: "Run a command", body: sub, mono: true };
  if (EDIT_TOOLS.has(tool)) return { icon: PencilEdit02Icon, title: tool === "Write" ? "Create or overwrite a file" : "Edit a file", body: sub, mono: true };
  if (tool === "WebFetch") return { icon: Globe02Icon, title: "Fetch a web page", body: sub, mono: true };
  if (tool === "browser") return { icon: Cursor01Icon, title: "Control the browser panel", body: input.url ? `Starting with ${String(input.url)}` : "Open pages, read them, click and type for you." };
  if (tool === "computer") return { icon: ComputerIcon, title: "Control your computer", body: "Open and use apps in the background until this task ends. Your mouse and keyboard stay yours, and you can stop it any time." };
  if (tool.startsWith("mcp__")) return { icon: PlugSocketIcon, title: `Use ${tool.replace(/^mcp__/, "").replace(/__/g, " › ")}`, body: JSON.stringify(input).slice(0, 300), mono: true };
  return { icon: File02Icon, title: `Use ${tool}`, body: sub || JSON.stringify(input).slice(0, 300), mono: true };
}

/* ---- the approval card ---- */
function Card({ p, count }: { p: Pending; count: number }) {
  const s = useStore();
  const d = describe(p.tool, p.input);
  const route = routeOf(p.runId);
  const thread = route?.kind === "thread" ? s.threads[route.threadId] : undefined;
  const [more, setMore] = useState(false);
  const [why, setWhy] = useState("");
  const [denying, setDenying] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const sub = subject(p.tool, p.input);
  const word = firstWord(sub);
  const perms = s.prefs.permissions ?? DEFAULT_PERMS;
  const save = (r: Omit<PermRule, "id" | "added">) => s.setPrefs({ permissions: { ...perms, rules: [...perms.rules.filter((x) => !(x.tool === r.tool && x.match === r.match && x.kind === r.kind)), { ...r, id: Math.random().toString(36).slice(2), added: Date.now() }] } });
  const allow = () => settle(p.id, { behavior: "allow" });
  const always = (kind: PermRule["kind"]) => {
    if (p.tool === "browser") s.setPrefs({ permissions: { ...perms, browser: true } });
    else if (p.tool === "computer") s.setPrefs({ permissions: { ...perms, computer: true } });
    else save({ tool: p.tool, kind, match: kind === "any" ? undefined : kind === "prefix" ? word : sub });
    setMore(false); allow();
  };
  const everything = () => { s.setPrefs({ permissions: { ...perms, mode: "all" } }); setMore(false); allow(); queue.forEach((q) => q.id !== p.id && settle(q.id, { behavior: "allow" })); s.toast({ title: "Agents can now do anything without asking", body: "Change this in Settings › Permissions.", tone: "ok" }); };
  const deny = () => settle(p.id, { behavior: "deny", message: why.trim() ? `The user said no: ${why.trim()}` : undefined });

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, [contenteditable]") && e.key !== "Escape") return;
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); allow(); }
      else if (e.key === "Escape") { e.preventDefault(); if (denying) deny(); else setDenying(true); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });

  return (
    <motion.div className="apv" layout initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.16 } }} transition={spring} role="dialog" aria-label="Approve agent action">
      <div className="apv-h">
        <span className="apv-ico"><Icon i={d.icon} size={16} /></span>
        <div className="apv-t">
          <b>{d.title}</b>
          <span>{thread ? <><Brand id={modelOf(thread.model).brand} size={11} /> <button className="lnk" onClick={() => s.open({ kind: "thread", ref: thread.id })}>{thread.title}</button></> : "An agent"} is asking{count > 1 ? ` · ${count - 1} more waiting` : ""}</span>
        </div>
      </div>
      {d.body && (d.mono ? <pre className="apv-body">{d.body}</pre> : <p className="apv-text">{d.body}</p>)}
      <AnimatePresence initial={false}>
        {denying && (
          <motion.div className="apv-why" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") deny(); }} placeholder="Tell the agent what to do instead (optional)" />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="apv-act">
        <button className="btn ghost" onClick={() => (denying ? deny() : setDenying(true))}>{denying ? "Deny" : "Deny…"} <kbd>Esc</kbd></button>
        <span className="grow" />
        <div className="apv-split">
          <button className="btn ink" onClick={allow}>Allow <kbd>Ctrl ↵</kbd></button>
          <button ref={moreBtn} className="btn ink apv-more" onClick={() => setMore((m) => !m)} aria-label="More allow options"><Icon i={ArrowDown01Icon} size={12} /></button>
        </div>
      </div>
      <Popover open={more} onClose={() => setMore(false)} anchor={moreBtn} place="top-end" width={300}>
        <div className="pop-h">Allow and don’t ask again</div>
        {p.tool === "Bash" || p.tool === "PowerShell" ? <>
          {word && word !== sub && <button className="pop-i tall" onClick={() => always("prefix")}><Icon i={ComputerTerminal01Icon} size={15} /><span><div>Commands starting with <code>{word}</code></div><div className="d">e.g. {word} install, {word} test</div></span></button>}
          <button className="pop-i tall" onClick={() => always("exact")}><Icon i={Tick02Icon} size={15} /><span><div>This exact command</div><div className="d trunc mono">{sub.slice(0, 48)}</div></span></button>
          <button className="pop-i tall" onClick={() => always("any")}><Icon i={ComputerTerminal01Icon} size={15} /><span><div>Every command</div><div className="d">Agents run shell commands freely</div></span></button>
        </> : <button className="pop-i tall" onClick={() => always("any")}><Icon i={d.icon} size={15} /><span><div>Always allow {p.tool === "computer" ? "computer control" : p.tool === "browser" ? "browser control" : p.tool}</div><div className="d">You can turn this off in Settings</div></span></button>}
        <div className="pop-sep" />
        <button className="pop-i tall" onClick={everything}><Icon i={Shield01Icon} size={15} /><span><div>Allow everything, never ask</div><div className="d">Agents run with full access</div></span></button>
      </Popover>
    </motion.div>
  );
}

export function ApprovalHost() {
  const pending = usePending();
  const [active, setActive] = useState<{ runId: string; action: string; intent?: string } | null>(null);
  useEffect(() => {
    const h = (e: Event) => { setActive((e as CustomEvent).detail); clearTimeout((h as unknown as { t?: number }).t); (h as unknown as { t?: number }).t = window.setTimeout(() => setActive(null), 12000); };
    window.addEventListener("zero:computer-active", h); return () => window.removeEventListener("zero:computer-active", h);
  }, []);
  const s = useStore();
  const route = active ? routeOf(active.runId) : undefined;
  return (
    <>
      <div className="apv-stack">
        <AnimatePresence>{pending[0] && <Card key={pending[0].id} p={pending[0]} count={pending.length} />}</AnimatePresence>
      </div>
      {/* The desktop app draws the one "using your computer" pill (and glow) over the whole screen; only the browser preview needs this one. */}
      {!isDesktop && <EdgeGlow on={Boolean(active)} label={active?.intent ?? `${route?.kind === "thread" ? modelOf(s.threads[route.threadId]?.model ?? "").name : "An agent"} is using your computer`} onStop={() => { if (route?.kind === "thread") s.stop(route.threadId); setActive(null); }} />}
    </>
  );
}

/* ---- settings page ---- */
export function PermissionSettings() {
  const s = useStore();
  const p = s.prefs.permissions ?? DEFAULT_PERMS;
  const set = (x: Partial<PermPrefs>) => s.setPrefs({ permissions: { ...p, ...x } });
  const MODES: { id: PermMode; label: string; d: string }[] = [
    { id: "ask", label: "Ask every time", d: "Agents ask before editing files, running commands or fetching pages. Reading code is always allowed." },
    { id: "edits", label: "Auto-approve edits", d: "File edits go through; commands and anything else ask first. Recommended." },
    { id: "all", label: "Allow everything", d: "Agents never ask. They can run any command, edit any file and use the network. Only use on projects you trust." },
  ];
  return (
    <>
      <div className="set-title"><h1>Permissions</h1></div>
      <p className="lead">Decide what agents may do on their own. When they need more, an approval card appears and you choose once, always, or never ask again.</p>
      <div className="perm-modes">
        {MODES.map((m) => (
          <button key={m.id} className={`perm-mode ${p.mode === m.id ? "on" : ""} ${m.id}`} onClick={() => set({ mode: m.id })}>
            <span className="radio">{p.mode === m.id && <motion.i layoutId="perm-radio" transition={spring} />}</span>
            <span className="tx"><b>{m.label}</b><span>{m.d}</span></span>
          </button>
        ))}
      </div>
      <div className="set-sec">
        <div className="h">Agent tools</div>
        <div className="set-card">
          <div className="set-row"><div className="l"><div className="n">Browser control</div><div className="d">Agents open pages in the side panel, read them, click and type. Off asks once per task.</div></div><Switch on={p.browser || p.mode === "all"} onChange={(v) => set({ browser: v })} /></div>
          <div className="set-row"><div className="l"><div className="n">Computer control</div><div className="d">Agents see your screen and use the mouse and keyboard. Off asks once per task. A banner shows while it’s active, with a Stop button.</div></div><Switch on={p.computer || p.mode === "all"} onChange={(v) => set({ computer: v })} /></div>
        </div>
      </div>
      <div className="set-sec">
        <div className="h">Always allowed <span className="muted" style={{ fontWeight: 400 }}>· {p.rules.length}</span></div>
        <div className="set-card">
          {!p.rules.length && <div className="set-row"><div className="l"><div className="d">Nothing yet. Choose “Allow and don’t ask again” on an approval card and the rule appears here.</div></div></div>}
          <AnimatePresence initial={false}>
            {p.rules.map((r) => (
              <motion.div key={r.id} className="set-row" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }}>
                <span className="perm-ico"><Icon i={r.tool === "Bash" ? ComputerTerminal01Icon : EDIT_TOOLS.has(r.tool) ? PencilEdit02Icon : r.tool === "WebFetch" ? Globe02Icon : PlugSocketIcon} size={14} /></span>
                <div className="l"><div className="n mono" style={{ fontSize: "0.86rem" }}>{r.kind === "any" ? `Any ${r.tool}` : r.kind === "prefix" ? `${r.match} …` : r.match}</div><div className="d">{r.tool} · {r.kind === "any" ? "every call" : r.kind === "prefix" ? "starts with" : "exact match"} · added {new Date(r.added).toLocaleDateString()}</div></div>
                <button className="ib sm" title="Remove rule" onClick={() => set({ rules: p.rules.filter((x) => x.id !== r.id) })}><Icon i={Delete02Icon} size={13} /></button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}

// Dev-only handle for exercising the approval flow from the console.
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__zeroApprove = requestApproval;
