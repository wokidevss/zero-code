/* Zero Bots: persistent teammates, each with its own computer. A bot is a Linux user in the user's WSL
   Ubuntu with its own screen and Chrome (desktop/sandbox.cjs); it never touches the user's own screen.
   Its conversation is a normal Zero thread; its computer and details live in a right sidebar.
   Art: Google Noto Animated Emoji (CC BY 4.0), still when idle, animated while the bot works. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Add01Icon, Delete02Icon, FolderOpenIcon, PlayIcon, Cancel01Icon, ArrowRight01Icon, Clock01Icon, ComputerIcon, Settings02Icon, StopIcon, Globe02Icon, Maximize02Icon, Minimize02Icon, Cursor01Icon, SidebarRightIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Brand } from "../brand";
import { useStore, type Thread } from "../store";
import { fileOps } from "../bridge";
import { MODELS, AUTO } from "../data";
import { Select, spring, openContextMenu } from "../ui";
import { Shimmer } from "../effects";
import { LiveScreen } from "./ComputerView";
import { HoldToDelete } from "./Woki";
import { BotConnections, relayReply } from "./BotLinks";
import { ComputerSetup } from "./ComputerSetup";

/* ---------------- art ---------------- */
const FILES = import.meta.glob("../assets/bots/*.{svg,webp}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const artUrl = (key: string, moving: boolean) => FILES[`../assets/bots/${key}.${moving ? "webp" : "svg"}`] ?? FILES[`../assets/bots/ghost.${moving ? "webp" : "svg"}`];
const ALL = Object.keys(FILES).filter((k) => k.endsWith(".svg")).map((k) => k.slice(15, -4));
const FIRST = ["ghost", "robot", "fox", "owl", "octopus", "unicorn", "panda", "penguin", "alien", "frog", "cat", "dragon", "sloth", "turtle", "whale", "bee"];
export const ART_ORDER = [...FIRST.filter((a) => ALL.includes(a)), ...ALL.filter((a) => !FIRST.includes(a)).sort()];
export const TINTS = ["#FFE9DB", "#E1EEFF", "#ECE6FF", "#FFE3EC", "#E0F4E7", "#FFF3D1", "#EEF0F3", "#DCF3F3"];

/* ---------------- model ---------------- */
export type Look = { art: string; tint: string };
export type Schedule = { kind: "daily" | "weekdays" | "hourly" | "manual"; time?: string; every?: number };
export type Routine = { id: string; title: string; prompt: string; schedule: Schedule; on: boolean; lastRun?: number };
export type Bot = { id: string; name: string; role: string; persona: string; look: Look; model: string; folder: string; threadId: string; routines: Routine[]; created: number; starters?: string[]; aboutMe?: boolean; idleOff?: number };

export const useBots = create<{ bots: Record<string, Bot>; order: string[] }>()(persist(() => ({ bots: {} as Record<string, Bot>, order: [] as string[] }), {
  name: "zero-bots", version: 3,
  migrate: (s) => {
    const st = s as { bots: Record<string, Bot>; order: string[] };
    for (const b of Object.values(st.bots ?? {})) if (!b.look?.art || !ALL.includes(b.look.art)) b.look = { art: "ghost", tint: b.look?.tint ?? TINTS[2] };
    return st;
  },
}));
const uid = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// This module holds a store: hot-swapping it would leave parts of the UI on the old copy, so edits reload the window.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());

export const BOT_PID = (id: string) => `__bot:${id}`;
export const botOfThread = (t?: Thread) => (t?.projectId?.startsWith("__bot:") ? useBots.getState().bots[t.projectId.slice(6)] : undefined);
const patchBot = (id: string, p: Partial<Bot>) => useBots.setState((s) => (s.bots[id] ? { bots: { ...s.bots, [id]: { ...s.bots[id], ...p } } } : s));

/** What each bot is doing right now (from its tool calls), for the sidebar and its computer. */
const useLive = create<Record<string, { intent: string; action?: string; at: number }>>(() => ({}));
export function onBotActivity(p: { botId: string; intent?: string; action?: string }) { if (p.botId) useLive.setState({ [p.botId]: { intent: p.intent || "Working", action: p.action, at: Date.now() } }); }

/* ---------------- bridge ---------------- */
type Shot = { image?: string; mime?: string; width?: number; height?: number; error?: string };
type SB = { status: () => Promise<{ wsl: boolean; ready: boolean; error?: string }>; setup: () => Promise<{ ok: boolean; error?: string }>; start: (id: string) => Promise<{ ok: boolean; error?: string; home?: string }>; stop: (id: string) => Promise<unknown>; running: (id: string) => Promise<boolean>; shot: (id: string, w?: number) => Promise<Shot>; act: (id: string, a: Record<string, unknown>) => Promise<{ ok?: boolean; error?: string }>; remove: (id: string) => Promise<unknown>; home: (id: string) => Promise<string>; onProgress: (cb: (line: string) => void) => () => void };
const Z = () => window.zero as unknown as { sandbox?: SB; bots?: { allow: (d: string) => Promise<boolean> } } | undefined;
const sb = () => Z()?.sandbox;

/* ---------------- avatar ---------------- */
type AvState = "idle" | "working" | "needs";
/** A 2D character on a soft tile. Still when idle; it animates while working, or while you point at it. */
export function BotAvatar({ look, size = 40, state = "idle", hover = true, play = false, bare = false, className = "" }: { look: Look; size?: number; state?: AvState; hover?: boolean; play?: boolean; bare?: boolean; className?: string }) {
  const [over, setOver] = useState(false);
  const moving = play || state === "working" || (hover && over);
  return (
    <span className={`bav ${state} ${bare ? "bare" : ""} ${className}`} style={{ width: size, height: size, borderRadius: size * 0.32, ["--tint" as string]: look.tint }}
      onMouseEnter={() => hover && setOver(true)} onMouseLeave={() => setOver(false)}>
      <img src={artUrl(look.art, moving)} alt="" draggable={false} style={{ width: size * (bare ? 0.92 : 0.7), height: size * (bare ? 0.92 : 0.7) }} />
      {state === "needs" && <i className="bav-dot" />}
    </span>
  );
}
const stateOf = (t?: Thread): AvState => (t?.status === "running" ? "working" : t?.status === "needs" ? "needs" : "idle");

/* ---------------- templates ---------------- */
type Template = { key: string; name: string; role: string; blurb: string; persona: string; look: Look; routines: Omit<Routine, "id" | "on">[]; starters: string[] };
export const TEMPLATES: Template[] = [
  { key: "scout", name: "Scout", role: "Research", blurb: "Digs into anything and reports back with sources", look: { art: "fox", tint: "#FFE9DB" }, persona: "You research things thoroughly and report back clearly. Search the web, read primary sources in your own browser, compare options and give a short, sourced answer with your recommendation first. Keep running notes in your home folder so follow-ups build on earlier work.", routines: [], starters: ["Compare the three best options for…", "What changed this week in…", "Find me the cheapest…"] },
  { key: "nightshift", name: "Night Shift", role: "Morning digest", blurb: "Works overnight and preps your morning digest", look: { art: "owl", tint: "#ECE6FF" }, persona: "You work while the user sleeps. Each morning, summarise what matters: news in their areas, anything due today, and what you prepared. Keep it under 200 words, most important first.", routines: [{ title: "Morning digest", prompt: "Write my morning digest: what matters today and the most important news in my areas from the last 24 hours, with sources. Under 200 words.", schedule: { kind: "weekdays", time: "07:30" } }], starters: ["My areas of interest are…", "Run the digest now"] },
  { key: "inbox", name: "Inbox", role: "Email triage", blurb: "Sorts your email and drafts replies in your voice", look: { art: "penguin", tint: "#E1EEFF" }, persona: "You look after the user's inbox in your own browser, where they sign in once. Triage new mail, flag what needs them, draft replies for approval, and never send anything without asking.", routines: [{ title: "Triage inbox", prompt: "Check my inbox for anything new since your last check. List what needs me, one line each, and draft replies for the urgent ones (don't send).", schedule: { kind: "hourly", every: 2 } }], starters: ["Open Gmail so I can sign in", "What needs me today?"] },
  { key: "forge", name: "Forge", role: "Developer", blurb: "Builds and fixes software on its own machine", look: { art: "robot", tint: "#EEF0F3" }, persona: "You are a careful senior engineer. You build and fix software on your own Linux computer, test what you change, and explain changes in two or three sentences.", routines: [], starters: ["Build me a small app that…", "Clone and review this repo:"] },
  { key: "pixel", name: "Pixel", role: "Design", blurb: "Designs screens and polished artifacts", look: { art: "unicorn", tint: "#FFE3EC" }, persona: "You are a product designer with Mobbin-level taste. You design screens, review UI, and make polished artifacts and apps, always loading the agent-ui and design skills first.", routines: [], starters: ["Design a landing page for…", "Make a pitch deck about…"] },
  { key: "ledger", name: "Ledger", role: "Data and reports", blurb: "Turns spreadsheets into answers and charts", look: { art: "panda", tint: "#E0F4E7" }, persona: "You turn data into answers: clean it, analyse it, chart it and write a short summary with the numbers that matter. Save sheets and charts in your home folder.", routines: [], starters: ["Analyse this spreadsheet", "Chart my spending by month"] },
  { key: "echo", name: "Echo", role: "Ghostwriter", blurb: "Writes posts, emails and docs in your voice", look: { art: "ghost", tint: "#FFF3D1" }, persona: "You write in the user's voice: posts, emails, docs and scripts. Ask for a sample of their writing once, save what you learn to memory, and keep everything short and specific.", routines: [], starters: ["Here's a sample of my writing:", "Write a post about…"] },
];

/* ---------------- creating and running ---------------- */
const newThread = (b: Pick<Bot, "id" | "name" | "model" | "folder" | "threadId">) => { const now = Date.now(); return { id: b.threadId, projectId: BOT_PID(b.id), title: b.name, created: now, updated: now, status: "idle", model: b.model, effort: "Medium", turns: [], tags: [], cwd: b.folder } as unknown as Thread; };

export async function createBot(t: { name: string; role: string; persona: string; look: Look; routines: Template["routines"]; starters?: string[] }, model: string) {
  const id = uid("bot_");
  // Its workspace is its Linux home on its own computer.
  const folder = (await sb()?.home(id).catch(() => "")) || "";
  const bot: Bot = { id, name: t.name, role: t.role, persona: t.persona, look: t.look, model, folder, threadId: uid("t_"), created: Date.now(), starters: t.starters, aboutMe: true, routines: t.routines.map((r) => ({ ...r, id: uid("r_"), on: true })) };
  useStore.getState().set({ threads: { ...useStore.getState().threads, [bot.threadId]: newThread(bot) } });
  useBots.setState((s) => ({ bots: { ...s.bots, [id]: bot }, order: [id, ...s.order] }));
  void sb()?.start(id);
  return bot;
}
export function openBot(b: Bot) {
  const s = useStore.getState();
  if (s.mode !== "bots") s.setMode("bots");
  if (!useStore.getState().threads[b.threadId]) s.set({ threads: { ...useStore.getState().threads, [b.threadId]: newThread(b) } });
  if (b.folder) void Z()?.bots?.allow(b.folder);
  // Bots made before they had computers move into their Linux home.
  if (!/^\\\\wsl/i.test(b.folder)) void sb()?.home(b.id).then((h) => { if (!h) return; patchBot(b.id, { folder: h }); const st = useStore.getState(); const th = st.threads[b.threadId]; if (th) st.set({ threads: { ...st.threads, [b.threadId]: { ...th, cwd: h } } }); });
  useStore.getState().set({ model: b.model });
  useStore.getState().open({ kind: "thread", ref: b.threadId });
}
export function ask(b: Bot, text: string) { const s = useStore.getState(); if (!s.threads[b.threadId]) s.set({ threads: { ...s.threads, [b.threadId]: newThread(b) } }); useStore.getState().send(b.threadId, text); }
export function removeBot(id: string) {
  const b = useBots.getState().bots[id]; if (!b) return;
  useBots.setState((s) => { const bots = { ...s.bots }; delete bots[id]; return { bots, order: s.order.filter((x) => x !== id) }; });
  const st = useStore.getState(); if (st.threads[b.threadId]) st.deleteThread(b.threadId);
  void sb()?.remove(id);
}

/** The instructions that make a thread this bot. */
export function botRules(t?: Thread): string[] {
  const b = botOfThread(t); if (!b) return [];
  const others = Object.values(useBots.getState().bots).filter((x) => x.id !== b.id).map((x) => `${x.name} (${x.role})`);
  const me = b.aboutMe !== false ? aboutMeText() : "";
  return [
    `You are ${b.name}, a Zero bot: a persistent teammate the user set up${b.role ? ` for "${b.role}"` : ""}. ${b.persona || "Learn your job from the user's first messages and save it to memory."}`,
    `You have your own computer: a Linux desktop with Chrome that is NOT the user's machine. Use bot_computer to see and use it (open sites, sign in, click, type) and bot_shell for every command. Your working folder ${b.folder || ""} is your Linux home on that computer; keep your files, notes and outputs there. Never use the user's own computer or shell. Sites stay signed in between runs; when one needs the user (sign-in, 2FA, a captcha), ask them with ask_user to take over your screen in Zero, then continue.`,
    "Your memory persists between conversations: save the user's standing instructions and durable facts with memory_save.",
    ...(me ? [`About the user (they chose to share this with you; use it, don't ask again): ${me}`] : []),
    ...(others.length ? [`Other bots on this team: ${others.join(", ")}. Hand work to one with bot_message when it fits their role better.`] : []),
    "Speak as yourself, briefly. When a routine runs, do the work and report the result in a few lines; if there is nothing new, say so in one line.",
  ];
}

/** Agent requests: list bots, or message one. */
export function handleBotRequest(p: { op: string; to?: string; text?: string; wait?: boolean }, route?: { kind: string; threadId?: string }) {
  const all = Object.values(useBots.getState().bots);
  const st = useStore.getState();
  if (p.op === "list") return all.map((b) => ({ name: b.name, role: b.role, status: st.threads[b.threadId]?.status ?? "idle" }));
  if (p.op === "message") {
    const q = String(p.to).toLowerCase();
    const to = all.find((b) => b.name.toLowerCase() === q) ?? all.find((b) => b.name.toLowerCase().includes(q));
    if (!to) return { error: `No bot named ${p.to}. Bots: ${all.map((b) => b.name).join(", ") || "none"}` };
    const from = route?.threadId ? botOfThread(st.threads[route.threadId]) : undefined;
    ask(to, `Message from ${from ? `${from.name} (another bot)` : "an agent"}: ${p.text}`);
    return { sent: true, to: to.name, note: "It is working on it in its own thread." };
  }
  return { error: "Unknown op." };
}

/** Which model a bot thread runs on: the composer's pick while you're in its thread (remembered), else the bot's own. */
export function botModel(t: Thread, global: string, activeHere: boolean) {
  const b = botOfThread(t);
  if (!b) return global;
  if (activeHere) { if (global !== b.model) patchBot(b.id, { model: global }); return global; }
  return b.model;
}

/* ---------------- about me ---------------- */
export type AboutMe = { name?: string; email?: string; phone?: string; location?: string; work?: string; notes?: string; facts?: { id: string; text: string; at: number }[] };
export const useAboutMe = create<AboutMe>()(persist(() => ({} as AboutMe), { name: "zero-about-me" }));
export function aboutMeText() {
  const a = useAboutMe.getState();
  const parts = [a.name && `Name: ${a.name}`, a.email && `Email: ${a.email}`, a.phone && `Phone: ${a.phone}`, a.location && `Based in: ${a.location}`, a.work && `Work: ${a.work}`, a.notes, ...(a.facts ?? []).slice(-20).map((f) => f.text)].filter(Boolean);
  return parts.join(". ");
}

/* ---------------- schedules ---------------- */
const fmtTime = (hhmm = "09:00") => { const [h, m] = hhmm.split(":").map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
export const describe = (s: Schedule) => s.kind === "manual" ? "Only when asked" : s.kind === "hourly" ? `Every ${(s.every ?? 1) > 1 ? `${s.every} hours` : "hour"}` : `${s.kind === "weekdays" ? "Weekdays" : "Every day"} at ${fmtTime(s.time)}`;
function lastDue(s: Schedule, now = new Date()) {
  if (s.kind === "manual") return 0;
  if (s.kind === "hourly") { const step = (s.every ?? 1) * 3600e3; return Math.floor(now.getTime() / step) * step; }
  const [h, m] = (s.time ?? "09:00").split(":").map(Number);
  const d = new Date(now); d.setHours(h, m, 0, 0);
  if (d > now) d.setDate(d.getDate() - 1);
  if (s.kind === "weekdays") while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
  return d.getTime();
}
const ago = (t?: number) => { if (!t) return ""; const s = (Date.now() - t) / 1000; return s < 60 ? "now" : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
export const routinePrompt = (r: Pick<Routine, "title" | "prompt">) => `Routine "${r.title}": ${r.prompt}`;
export const routineOf = (text: string) => /^Routine "([^"]+)": /.exec(text)?.[1];

/** Runs routines that came due while Zero is open (one at a time per bot). */
export function BotScheduler() {
  useEffect(() => {
    const tick = () => {
      const st = useStore.getState();
      for (const b of Object.values(useBots.getState().bots)) for (const r of b.routines) {
        if (!r.on || r.schedule.kind === "manual") continue;
        const due = lastDue(r.schedule);
        if (!due || (r.lastRun ?? b.created) >= due || Date.now() - due > 6 * 3600e3) continue;
        if (st.threads[b.threadId]?.status === "running") continue;
        patchBot(b.id, { routines: b.routines.map((x) => (x.id === r.id ? { ...x, lastRun: Date.now() } : x)) });
        relayReply(b.threadId); // routine results also reach you on Telegram, when it is connected
        ask(b, routinePrompt(r));
      }
    };
    // Computers turn off after a quiet spell (each bot's setting), and back on when needed.
    const idle = async () => {
      const st = useStore.getState();
      for (const b of Object.values(useBots.getState().bots)) {
        const mins = b.idleOff ?? 30; if (!mins) continue;
        const th = st.threads[b.threadId]; if (th?.status === "running") continue;
        const last = Math.max(th?.updated ?? 0, useLive.getState()[b.id]?.at ?? 0);
        if (Date.now() - last > mins * 60000 && (await sb()?.running(b.id).catch(() => false))) void sb()?.stop(b.id);
      }
    };
    const t2 = setInterval(() => void idle(), 5 * 60000);
    const t = setInterval(tick, 30000); const t0 = setTimeout(tick, 4000);
    return () => { clearInterval(t); clearInterval(t2); clearTimeout(t0); };
  }, []);
  return null;
}

/* ---------------- left sidebar: the roster ---------------- */
const lastLine = (t?: Thread) => {
  const last = [...(t?.turns ?? [])].reverse().find((x) => x.role === "assistant");
  if (!last || last.role !== "assistant") return "";
  const texts = last.blocks.filter((x) => x.k === "text").map((x) => (x as { text: string }).text);
  return (texts[texts.length - 1] ?? "").replace(/[#*`_>[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, 90);
};
export function BotsSidebar() {
  const { bots, order } = useBots();
  const threads = useStore((s) => s.threads);
  const active = useStore((s) => s.active);
  const live = useLive();
  const list = order.map((id) => bots[id]).filter(Boolean);
  return (
    <>
      <nav className="nav">
        <button className={`nav-row ${active === "home:" ? "active" : ""}`} onClick={() => useStore.getState().open({ kind: "home", ref: "" })}><Icon i={Add01Icon} size={16} /> New bot</button>
      </nav>
      <div className="side-scroll bots-roster">
        {list.length > 0 && <div className="chat-g">Your bots</div>}
        <AnimatePresence initial={false}>
          {list.map((b) => {
            const t = threads[b.threadId];
            const st = stateOf(t);
            const doing = st === "working" ? live[b.id]?.intent : "";
            return (
              <motion.button layout key={b.id} className={`bot-row ${active === "thread:" + b.threadId ? "on" : ""}`} onClick={() => openBot(b)}
                initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} transition={spring}
                onContextMenu={(e) => openContextMenu(e, [{ label: "Open files", icon: FolderOpenIcon, onClick: () => void fileOps.reveal(b.folder) }, { sep: true }, { label: `Delete ${b.name}`, icon: Delete02Icon, danger: true, onClick: () => removeBot(b.id) }])}>
                <BotAvatar look={b.look} size={34} state={st} />
                <span className="bot-row-tx">
                  <span className="bot-row-top"><b>{b.name}</b><time>{ago(t?.updated)}</time></span>
                  <span className={`bot-row-sub ${st}`}>{st === "working" ? <Shimmer>{doing || "Working"}</Shimmer> : st === "needs" ? "Needs you" : lastLine(t) || b.role || "New"}</span>
                </span>
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>
    </>
  );
}

/* ---------------- home ---------------- */
const NAMES = ["Nova", "Milo", "Juno", "Pip", "Atlas", "Wren", "Otto", "Kiki", "Rook", "Sol"];
export function BotsHome() {
  const { bots, order } = useBots();
  const threads = useStore((s) => s.threads);
  const live = useLive();
  const list = order.map((id) => bots[id]).filter(Boolean);
  const [making, setMaking] = useState(list.length < 4);
  return (
    <div className="bh">
      <ComputerSetup />
      {list.length > 0 && (
        <section className="bh-team">
          <div className="bh-team-h"><h1>Your bots</h1><button className="bh-new" onClick={() => setMaking(!making)}><Icon i={making ? Cancel01Icon : Add01Icon} size={14} /> {making ? "Close" : "New bot"}</button></div>
          <div className="bh-team-g">
            {list.map((b, i) => {
              const t = threads[b.threadId]; const st = stateOf(t);
              const next = b.routines.find((r) => r.on && r.schedule.kind !== "manual");
              return (
                <motion.button key={b.id} className={`bh-bot ${st}`} onClick={() => openBot(b)} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.03 }}>
                  <BotAvatar look={b.look} size={52} state={st} />
                  <span className="bh-bot-tx">
                    <b>{b.name}</b>
                    <span className="bh-bot-st">{st === "working" ? <Shimmer>{live[b.id]?.intent || "Working"}</Shimmer> : st === "needs" ? "Needs you" : b.role || "Ready"}</span>
                    <span className="bh-bot-last">{lastLine(t) || "No work yet."}</span>
                    {next && <span className="bh-bot-next"><Icon i={Clock01Icon} size={11} /> {next.title} · {describe(next.schedule)}</span>}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </section>
      )}
      <AnimatePresence initial={false}>
        {making && <motion.div key="make" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={spring}><MakeBot first={list.length === 0} /></motion.div>}
      </AnimatePresence>
      <BotConnections />
    </div>
  );
}

function MakeBot({ first }: { first: boolean }) {
  const [look, setLook] = useState<Look>({ art: "ghost", tint: TINTS[2] });
  const [name, setName] = useState("");
  const [tpl, setTpl] = useState<Template | null>(null);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const ph = useMemo(() => NAMES[Math.floor(Math.random() * NAMES.length)], []);
  const input = useRef<HTMLInputElement>(null);
  const pickTpl = (t: Template) => { setTpl(t); setLook(t.look); setName(t.name); input.current?.focus(); };
  const go = async () => {
    if (busy) return; setBusy(true);
    const nm = name.trim() || ph;
    const base = tpl && tpl.name === nm ? tpl : { name: nm, role: tpl?.role ?? "", persona: tpl?.persona ?? "", routines: tpl?.routines ?? [], starters: tpl?.starters };
    const b = await createBot({ ...base, look }, useStore.getState().model);
    openBot(b); setBusy(false);
  };
  const arts = more ? ART_ORDER : ART_ORDER.slice(0, 15);
  return (
    <div className="mk">
      <div className="mk-card">
        <div className="mk-left">
          <motion.div key={look.art + look.tint} initial={{ scale: 0.9, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 380, damping: 18 }}>
            <BotAvatar look={look} size={136} play hover={false} />
          </motion.div>
          <div className="mk-tints" role="radiogroup" aria-label="Colour">
            {TINTS.map((c) => <button key={c} role="radio" aria-checked={look.tint === c} className={look.tint === c ? "on" : ""} style={{ background: c }} onClick={() => setLook({ ...look, tint: c })} />)}
          </div>
        </div>
        <div className="mk-right">
          <h2>{first ? "Make your first bot" : "New bot"}</h2>
          <p>It gets its own computer, memory and schedule. Tell it its job in the first message.</p>
          <div className="mk-arts" role="radiogroup" aria-label="Character">
            {arts.map((a) => (
              <button key={a} role="radio" aria-checked={look.art === a} title={a.replace(/_/g, " ")} className={look.art === a ? "on" : ""} onClick={() => setLook({ ...look, art: a })}>
                <BotAvatar look={{ art: a, tint: "transparent" }} size={34} bare />
              </button>
            ))}
            <button className="mk-more" onClick={() => setMore(!more)}>{more ? "Less" : `+${ART_ORDER.length - 15}`}</button>
          </div>
          <form className="mk-name" onSubmit={(e) => { e.preventDefault(); void go(); }}>
            <input ref={input} value={name} onChange={(e) => setName(e.target.value)} placeholder={ph} aria-label="Name" maxLength={32} />
            <button type="submit" disabled={busy}>{busy ? <Shimmer>Setting up</Shimmer> : <>Create <Icon i={ArrowRight01Icon} size={14} /></>}</button>
          </form>
          {tpl && tpl.name === name && <div className="mk-note">Starts as <b>{tpl.role}</b>{tpl.routines[0] && <> with “{tpl.routines[0].title}”, {describe(tpl.routines[0].schedule).toLowerCase()}</>}</div>}
        </div>
      </div>
      <div className="mk-sugg">
        <div className="mk-sugg-h">Or start from</div>
        <div className="mk-sugg-g">
          {TEMPLATES.map((t, i) => (
            <motion.button key={t.key} className={`mk-tpl ${tpl?.key === t.key ? "on" : ""}`} onClick={() => pickTpl(t)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.03 * i }}>
              <BotAvatar look={t.look} size={40} />
              <span><b>{t.name}</b><span>{t.blurb}</span></span>
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- in a bot's chat ---------------- */
const useBotOf = (thread: Thread) => useBots((s) => (thread.projectId.startsWith("__bot:") ? s.bots[thread.projectId.slice(6)] : undefined));
/** The right sidebar: open or closed, and which tab. Survives the thread view remounting. */
export const useBotSide = create<{ open: boolean; tab: "computer" | "details"; big: boolean }>()(persist(() => ({ open: true as boolean, tab: "computer" as "computer" | "details", big: false as boolean }), { name: "zero-bot-side" }));

/** Slim bar over a bot's chat. */
export function BotHeader({ thread }: { thread: Thread }) {
  const b = useBotOf(thread);
  const side = useBotSide();
  const live = useLive((s) => (b ? s[b.id] : undefined));
  if (!b) return null;
  const st = stateOf(thread);
  const next = b.routines.find((r) => r.on && r.schedule.kind !== "manual");
  return (
    <div className="bhd">
      <button className="bhd-who" onClick={() => useBotSide.setState({ open: true, tab: "details" })} title="Bot details">
        <BotAvatar look={b.look} size={30} state={st} />
        <span><b>{b.name}</b><span>{st === "working" ? <Shimmer>{live?.intent || "Working"}</Shimmer> : st === "needs" ? "Needs you" : next ? <><Icon i={Clock01Icon} size={11} /> {next.title} · {describe(next.schedule)}</> : b.role || "Ready"}</span></span>
      </button>
      <span className="grow" />
      <button className={`ib sm ${side.open && side.tab === "computer" ? "on" : ""}`} onClick={() => useBotSide.setState(side.open && side.tab === "computer" ? { open: false } : { open: true, tab: "computer" })} title="Its computer"><Icon i={ComputerIcon} size={15} /></button>
      <button className={`ib sm ${side.open ? "on" : ""}`} onClick={() => useBotSide.setState({ open: !side.open })} title="Side panel"><Icon i={SidebarRightIcon} size={15} /></button>
    </div>
  );
}

/** Empty bot chat: a hello and a few ways to start. */
export function BotWelcome({ thread }: { thread: Thread }) {
  const b = useBotOf(thread);
  if (!b || thread.turns.length) return null;
  const starters = b.starters?.length ? b.starters : ["Your job is to…", "Every morning, check…", "What can you do?"];
  const fill = (s: string) => { if (s.endsWith("…") || s.endsWith(":")) { const st = useStore.getState(); st.set({ composerInject: { text: s.replace(/…$/, " ").replace(/:$/, ": "), n: (st.composerInject?.n ?? 0) + 1 } }); } else ask(b, s); };
  return (
    <motion.div className="bw" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <BotAvatar look={b.look} size={96} play hover={false} />
      <h2>Hi, I'm {b.name}.</h2>
      <p>{b.role ? `I'm set up for ${b.role.toLowerCase()}. ` : ""}I have my own computer, so I won't touch yours. Tell me my job and when to check in; I'll remember it.</p>
      <div className="bw-chips">{starters.map((s) => <button key={s} onClick={() => fill(s)}>{s}</button>)}</div>
    </motion.div>
  );
}

export function RoutineMark({ title }: { title: string }) {
  return <div className="rmark"><span /><Icon i={Clock01Icon} size={12} /> Routine · {title}<span /></div>;
}

/* ---------------- right sidebar: its computer and details ---------------- */
export function BotSide({ thread }: { thread: Thread }) {
  const b = useBotOf(thread);
  const side = useBotSide();
  if (!b) return <div />;
  return (
    <AnimatePresence initial={false}>
      {side.open && (
        <motion.aside key="bs" className="bs" initial={{ width: 0, opacity: 0 }} animate={{ width: "var(--bs-w)", opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={{ type: "spring", stiffness: 420, damping: 40 }}>
          <div className="bs-in">
            <div className="bs-h">
              <div className="bs-seg">
                {(["computer", "details"] as const).map((t) => (
                  <button key={t} className={side.tab === t ? "on" : ""} onClick={() => useBotSide.setState({ tab: t })}>
                    {side.tab === t && <motion.span layoutId="bs-seg" className="bg" transition={spring} />}
                    <Icon i={t === "computer" ? ComputerIcon : Settings02Icon} size={13} /><span>{t === "computer" ? "Computer" : "Details"}</span>
                  </button>
                ))}
              </div>
              <span className="grow" />
              <button className="ib sm" onClick={() => useBotSide.setState({ open: false })} title="Close"><Icon i={Cancel01Icon} size={13} /></button>
            </div>
            <div className="bs-body">
              {side.tab === "computer" ? <BotComputer bot={b} thread={thread} /> : <BotDetails bot={b} thread={thread} />}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/** The bot's own screen, live, with its cursor. You can take over: clicks, scrolling and typing go to its computer, not yours. */
function BotComputer({ bot: b, thread }: { bot: Bot; thread: Thread }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [img, setImg] = useState("");
  const [cursor, setCursor] = useState<{ x: number; y: number; click?: boolean } | undefined>();
  const [err, setErr] = useState("");
  const [take, setTake] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState("");
  const big = useBotSide((s) => s.big);
  const live = useLive((s) => s[b.id]);
  const working = thread.status === "running";
  const screen = useRef<HTMLDivElement>(null);
  const W = 960;

  useEffect(() => { let dead = false; void sb()?.running(b.id).then((r) => { if (!dead) setOn(r); }); return () => { dead = true; }; }, [b.id]);
  // Poll its screen while visible: faster while it works or you're in control.
  useEffect(() => {
    if (!on) return;
    let dead = false, t = 0;
    const tick = async () => {
      const r = await sb()?.shot(b.id, W).catch(() => null);
      if (dead) return;
      if (r?.image) { setImg(`data:${r.mime};base64,${r.image}`); setErr(""); const c = (r as { cursor?: { x: number; y: number } }).cursor; if (c) setCursor((p) => ({ ...c, click: p?.click })); } else if (r?.error) setErr(r.error);
      t = window.setTimeout(tick, working || take ? 650 : 2000);
    };
    void tick();
    return () => { dead = true; clearTimeout(t); };
  }, [on, b.id, working, take]);
  // Its clicks ripple where they land.
  useEffect(() => { if (live && /click/.test(live.action ?? "") && Date.now() - live.at < 4000) setCursor((p) => (p ? { ...p, click: true } : p)); }, [live]);
  useEffect(() => { if (!working || on) return; const t = setInterval(() => void sb()?.running(b.id).then((r) => r && setOn(true)), 2000); return () => clearInterval(t); }, [working, on, b.id]);
  useEffect(() => { if (!take) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape" && e.shiftKey) setTake(false); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [take]);

  const start = async () => { setBusy("Starting"); const r = await sb()?.start(b.id); setBusy(""); if (r?.ok) setOn(true); else setErr(r?.error || "Couldn't start it."); };
  const stop = async () => { setBusy("Turning off"); await sb()?.stop(b.id); setBusy(""); setOn(false); setImg(""); setTake(false); };
  const at = (e: React.MouseEvent) => { const r = screen.current!.getBoundingClientRect(); return { x: Math.round(((e.clientX - r.left) / r.width) * W), y: Math.round(((e.clientY - r.top) / r.height) * (W * 0.625)) }; };
  const act = (a: Record<string, unknown>) => void sb()?.act(b.id, { width: W, ...a });
  const onKey = (e: React.KeyboardEvent) => {
    if (!take) return; e.preventDefault();
    if (e.key === "Escape" && e.shiftKey) { setTake(false); return; }
    const mods = [e.ctrlKey && "ctrl", e.altKey && "alt", e.metaKey && "super"].filter(Boolean) as string[];
    if (e.key.length === 1 && !mods.length) { act({ action: "type", text: e.key }); return; }
    if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
    const named: Record<string, string> = { " ": "space", Enter: "Return", Escape: "Escape", Backspace: "BackSpace", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Tab: "Tab", Delete: "Delete" };
    const k = named[e.key] ?? (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    act({ action: "key", keys: [...mods, e.shiftKey && e.key.length > 1 ? "shift" : "", k].filter(Boolean).join("+") });
  };
  const state = on === false ? "off" : working ? "working" : take ? "you" : "idle";
  const status = state === "off" ? "Off" : state === "working" ? (live?.intent || "Working") : state === "you" ? "You're in control" : "Idle";

  const view = (
    <div className={`bc-win ${state}`}>
      <div className="bc-top">
        <BotAvatar look={b.look} size={20} state={working ? "working" : "idle"} bare />
        <span className="bc-status">{state === "working" ? <Shimmer>{status}</Shimmer> : status}</span>
        <span className="grow" />
        {img && <button className={`bc-chip ${take ? "on" : ""}`} onClick={() => { setTake(!take); setTimeout(() => screen.current?.focus(), 30); }} title={take ? "Give control back (Shift+Esc)" : "Use its computer yourself"}><Icon i={Cursor01Icon} size={12} /> {take ? "Hand back" : "Take over"}</button>}
        {img && <button className="ib sm" title={big ? "Smaller" : "Bigger"} onClick={() => useBotSide.setState({ big: !big })}><Icon i={big ? Minimize02Icon : Maximize02Icon} size={13} /></button>}
      </div>
      <div ref={screen} className={`bc-scr ${take ? "take" : ""}`} tabIndex={take ? 0 : -1} onKeyDown={onKey}
        onClick={(e) => { if (take) { const p = at(e); setCursor({ x: p.x / W, y: p.y / (W * 0.625), click: true }); act({ action: "click", ...p }); } }}
        onContextMenu={(e) => { if (take) { e.preventDefault(); act({ action: "right_click", ...at(e) }); } }}
        onWheel={(e) => { if (take) act({ action: "scroll", direction: e.deltaY > 0 ? "down" : "up", amount: 3, ...at(e) }); }}>
        {on === false ? (
          <div className="bc-off">
            <BotAvatar look={b.look} size={52} />
            <b>{b.name}'s computer is off</b>
            <span>It turns on by itself when {b.name} needs it.</span>
            <button className="btn sm ink" disabled={Boolean(busy)} onClick={() => void start()}>{busy || "Turn on"}</button>
          </div>
        ) : (
          <LiveScreen src={img || undefined} cursor={take ? undefined : cursor} label={b.name} working={working} fit="cover" />
        )}
      </div>
      <AnimatePresence>{take && <motion.div className="bc-hint" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>Your clicks and keys go to {b.name}'s computer, not yours · Shift+Esc to hand back</motion.div>}</AnimatePresence>
    </div>
  );
  return (
    <div className="bc">
      {big ? <div className="bc-big" onMouseDown={(e) => { if (e.target === e.currentTarget) useBotSide.setState({ big: false }); }}><motion.div className="bc-big-in" initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}>{view}</motion.div></div> : view}
      <form className="bc-url" onSubmit={(e) => { e.preventDefault(); if (!url.trim()) return; const u = /^[a-z]+:\/\//i.test(url) ? url : /\.\w{2,}/.test(url) ? "https://" + url : `https://www.google.com/search?q=${encodeURIComponent(url)}`; act({ action: "open", url: u }); setUrl(""); }}>
        <Icon i={Globe02Icon} size={13} />
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={on ? "Open a page in its browser" : "Turn it on to browse"} disabled={!on} />
      </form>
      {err && !img && <p className="bc-err">{err}</p>}
      <div className="bc-set">
        <div className="bc-set-h">Computer</div>
        <label className="bc-row"><span><b>Turn off when idle</b><span>Saves memory on this PC. It turns back on when needed.</span></span>
          <Select width={120} value={String(b.idleOff ?? 30)} onChange={(v) => patchBot(b.id, { idleOff: Number(v) })} options={[{ value: "15", label: "After 15 min" }, { value: "30", label: "After 30 min" }, { value: "120", label: "After 2 hours" }, { value: "0", label: "Never" }]} />
        </label>
        <button className="bc-row" onClick={() => void fileOps.reveal(b.folder)}><span><b>Its files</b><span>{b.folder ? b.folder.replace(/^\\\\wsl\.localhost\\/, "") : "Not set up yet"}</span></span><Icon i={FolderOpenIcon} size={14} /></button>
        <button className="bc-row" disabled={Boolean(busy)} onClick={async () => { setBusy("Clearing"); await sb()?.act(b.id, { action: "reset_browser" }); setBusy(""); }}><span><b>Clear browser data</b><span>Signs {b.name} out of every site.</span></span><Icon i={Delete02Icon} size={14} /></button>
        {on && <button className="bc-row" disabled={Boolean(busy)} onClick={() => void stop()}><span><b>Turn off now</b><span>Closes its apps. Files stay.</span></span><Icon i={StopIcon} size={13} /></button>}
      </div>
    </div>
  );
}

function BotDetails({ bot: b, thread }: { bot: Bot; thread: Thread }) {
  const [picker, setPicker] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const addRoutine = () => { const r: Routine = { id: uid("r_"), title: "New routine", prompt: "", schedule: { kind: "weekdays", time: "09:00" }, on: true }; patchBot(b.id, { routines: [...b.routines, r] }); setEdit(r.id); };
  const setR = (id: string, p: Partial<Routine>) => patchBot(b.id, { routines: b.routines.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  return (
    <div className="bd">
      <div className="bd-id">
        <button className="bd-av" onClick={() => setPicker(!picker)} title="Change look"><BotAvatar look={b.look} size={68} state={stateOf(thread)} /></button>
        <input className="bd-name" value={b.name} onChange={(e) => patchBot(b.id, { name: e.target.value })} aria-label="Name" />
        <input className="bd-role" value={b.role} onChange={(e) => patchBot(b.id, { role: e.target.value })} placeholder="Add a label" aria-label="Label" />
      </div>
      <AnimatePresence>
        {picker && (
          <motion.div className="bd-pick" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <div className="mk-tints">{TINTS.map((c) => <button key={c} className={b.look.tint === c ? "on" : ""} style={{ background: c }} onClick={() => patchBot(b.id, { look: { ...b.look, tint: c } })} />)}</div>
            <div className="bd-arts">{ART_ORDER.map((a) => <button key={a} className={b.look.art === a ? "on" : ""} onClick={() => patchBot(b.id, { look: { ...b.look, art: a } })}><BotAvatar look={{ art: a, tint: "transparent" }} size={30} bare /></button>)}</div>
          </motion.div>
        )}
      </AnimatePresence>

      <section>
        <h4>Instructions</h4>
        <textarea className="bd-ta" rows={5} value={b.persona} onChange={(e) => patchBot(b.id, { persona: e.target.value })} placeholder="What it does and how. You can also just tell it in chat." />
      </section>

      <section>
        <h4>Routines <button className="lnk" onClick={addRoutine}><Icon i={Add01Icon} size={12} /> New</button></h4>
        {!b.routines.length && <span className="bd-empty">Nothing scheduled. Add one, or tell it “every morning, …”.</span>}
        {b.routines.map((r) => (
          <div key={r.id} className={`bd-rt ${edit === r.id ? "open" : ""} ${r.on ? "" : "off"}`}>
            <div className="bd-rt-row" onClick={() => setEdit(edit === r.id ? null : r.id)}>
              <button className={`sw ${r.on ? "on" : ""}`} role="switch" aria-checked={r.on} onClick={(e) => { e.stopPropagation(); setR(r.id, { on: !r.on }); }}><span className="knob" /></button>
              <span className="bd-rt-tx"><b>{r.title}</b><span>{r.on ? describe(r.schedule) : "Paused"}{r.lastRun ? ` · ran ${ago(r.lastRun)} ago` : ""}</span></span>
              <button className="ib sm" title="Run now" disabled={thread.status === "running"} onClick={(e) => { e.stopPropagation(); setR(r.id, { lastRun: Date.now() }); ask(b, routinePrompt(r)); }}><Icon i={PlayIcon} size={12} /></button>
            </div>
            <AnimatePresence initial={false}>
              {edit === r.id && (
                <motion.div className="bd-rt-ed" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
                  <input className="input" value={r.title} onChange={(e) => setR(r.id, { title: e.target.value })} aria-label="Routine name" />
                  <textarea className="input" rows={3} value={r.prompt} onChange={(e) => setR(r.id, { prompt: e.target.value })} placeholder="What to do each time" />
                  <div className="bd-when">
                    <Select width={150} value={r.schedule.kind === "hourly" ? `hourly:${r.schedule.every ?? 1}` : r.schedule.kind} onChange={(v) => setR(r.id, { schedule: v.startsWith("hourly") ? { kind: "hourly", every: Number(v.split(":")[1]) } : { kind: v as Schedule["kind"], time: r.schedule.time ?? "09:00" } })}
                      options={[{ value: "weekdays", label: "Weekdays" }, { value: "daily", label: "Every day" }, { value: "hourly:1", label: "Every hour" }, { value: "hourly:3", label: "Every 3 hours" }, { value: "manual", label: "Only when asked" }]} />
                    {(r.schedule.kind === "daily" || r.schedule.kind === "weekdays") && <input className="input" type="time" value={r.schedule.time ?? "09:00"} onChange={(e) => setR(r.id, { schedule: { ...r.schedule, time: e.target.value } })} />}
                    <span className="grow" />
                    <button className="ib sm" title="Delete routine" onClick={() => patchBot(b.id, { routines: b.routines.filter((x) => x.id !== r.id) })}><Icon i={Delete02Icon} size={13} /></button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </section>

      <section>
        <h4>Model</h4>
        <Select width={260} value={b.model} onChange={(v) => { patchBot(b.id, { model: v }); useStore.getState().set({ model: v }); }} options={[AUTO, ...MODELS].map((m) => ({ value: m.id, label: m.name, icon: <Brand id={m.brand} size={14} /> }))} />
      </section>

      <section>
        <h4>Access</h4>
        <label className="bd-acc"><span><b>About me</b><span>Your profile: name, contact, work and what bots learned.</span></span><button className={`sw ${b.aboutMe !== false ? "on" : ""}`} role="switch" aria-checked={b.aboutMe !== false} onClick={() => patchBot(b.id, { aboutMe: b.aboutMe === false })}><span className="knob" /></button></label>
        <button className="bd-acc bd-google" onClick={() => { void sb()?.start(b.id).then(() => sb()?.act(b.id, { action: "open", url: "https://accounts.google.com/" })); useBotSide.setState({ tab: "computer" }); }}><GoogleMark /><span><b>Google account</b><span>Sign in once on its computer: Gmail, Calendar and Drive then work for {b.name}.</span></span></button>
        <button className="bd-folder" onClick={() => void fileOps.reveal(b.folder)} disabled={!b.folder}><Icon i={FolderOpenIcon} size={14} /><span>{b.folder ? b.folder.replace(/^\\\\wsl\.localhost\\/, "") : "No folder"}</span></button>
      </section>

      <section className="bd-danger">
        <HoldToDelete label={`Hold to delete ${b.name}`} done={`${b.name} deleted`} onConfirm={() => { removeBot(b.id); useStore.getState().open({ kind: "home", ref: "" }); }} />
      </section>
    </div>
  );
}

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
);

/** Zero's own computer (the same background Linux desktop bots use), in the dock: watch it, take over, open pages. */
export function ZeroComputerPanel({ thread }: { thread: Thread }) {
  const zero = useMemo<Bot>(() => ({ id: "zero", name: "Zero", role: "", persona: "", look: { art: "robot", tint: "#E1EEFF" }, model: "auto", folder: "", threadId: thread.id, routines: [], created: 0 }), [thread.id]);
  return <div className="zc-panel"><BotComputer bot={zero} thread={thread} /></div>;
}
