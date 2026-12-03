import { useRef, useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist, type PersistStorage, type StorageValue } from "zustand/middleware";
import { gitX } from "./bridge3";
import { routeClass, classify, routeAuto, type AutoPick } from "./auto";
import { handleArtifactRequest, openArtifact, checkArtifact, type Artifact } from "./components/Artifacts";
import { upsertApp } from "./components/AppPanel";
import { onComputerFrame, useAgentComputer } from "./components/AgentComputer";
import { botRules, handleBotRequest, botModel, onBotActivity } from "./components/Bots";
import { entityKey, fetchWiki, ENTITY_PROMPT, fetchArticle, fetchMedia, sectionsOf, cleanEntity, type Entity } from "./components/Entity";
import { handleModRequest, type Mod } from "./components/Mods";
import { contextTokens, windowOf, transcript, resumePrompt, handoverPrompt, attachmentsOf, SUMMARY_PROMPT, type Compaction } from "./compact";
import { CHAT_PID, chatRules } from "./components/ChatMode";
import { latestUsage } from "./components/Usage";
import { requestApproval, cliAllow, DEFAULT_PERMS, type PermPrefs } from "./components/Permissions";
import { native, isDesktop, genImage, keysApi, agentApi, fsApi, memoryApi, questionApi, sysApi, type AgentEvent, type AgentInfo, type Question, type SessionMsg, type Memory, type SearchResult } from "./bridge";
import { MODELS, DEFAULT_RULES, GEN_MODELS, DEFAULT_KEYS, type Effort, type ThemeId, type AccentId, AUTO } from "./data";
import { sound, soundState } from "./sound";

export type Gen = { k: "gen"; id: string; kind: "image" | "video"; prompt: string; model?: string; status: "choose" | "running" | "done" | "error"; url?: string; error?: string };
export type Block =
  | { k: "thinking"; text: string; t0?: number; t1?: number }
  | { k: "text"; text: string }
  | { k: "tool"; id: string; name: string; input: Record<string, unknown>; done?: boolean; ok?: boolean; output?: string; progress?: string[]; shots?: Shot[] }
  | { k: "shot"; url: string; caption?: string }
  | { k: "error"; text: string }
  | Gen;
/** A screenshot under a step (a file in ~/.zero/shots). cursor: where the agent pointed, 0..1 of the screen. */
export type Shot = { url: string; action?: string; intent?: string; cursor?: { x: number; y: number; click?: boolean }; at: number };
export type Attachment = { name: string; path: string; kind: "image" | "video" | "audio" | "pdf" | "code" | "sheet" | "file"; url?: string; size?: number };
export type UserTurn = { id: string; role: "user"; text: string; files?: Attachment[] };
export type AiTurn = { started?: number; id: string; role: "assistant"; runId?: string; blocks: Block[]; status: "running" | "done" | "error"; model: string; effort: Effort; meta?: { durationMs?: number; tokens?: number; auto?: AutoPick; account?: string; feedback?: "up" | "down"; routing?: boolean } };
export type Turn = UserTurn | AiTurn;
/** The command a person would have typed: drops the shell wrapper Codex and others add ("powershell.exe -Command ..."). */
export function cleanCommand(raw: string) {
  let c = raw.trim();
  const m = c.match(/^"?[^"\s]*?(?:powershell|pwsh|cmd|bash|sh|zsh)(?:\.exe)?"?\s+((?:-(?:NoProfile|NoLogo|NonInteractive|ExecutionPolicy\s+\w+|Command|c|lc)\s+|\/[cdsCDS]\s+)+)/i);
  if (m) {
    c = c.slice(m[0].length).trim();
    if ((c.startsWith('"') && c.endsWith('"')) || (c.startsWith("'") && c.endsWith("'"))) c = c.slice(1, -1);
    c = c.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return c;
}
export type ThreadStatus = "idle" | "running" | "needs" | "done" | "error";
export type Queued = { id: string; text: string; files?: Attachment[] };
export type Thread = { sessionAcct?: string; compact?: Compaction; cwd?: string; queue?: Queued[]; queuePaused?: boolean; parentId?: string; spawnedBy?: string; id: string; projectId: string; title: string; created: number; updated: number; status: ThreadStatus; model: string; effort: Effort; turns: Turn[]; tags: string[]; column?: string; sessionId?: string; pinned?: boolean; branch?: string };
export type Project = { remotePath?: string; description?: string; defaultModel?: string; id: string; name: string; path: string; color?: string; icon?: string; pinned?: boolean; env?: "local" | "worktree" | "cloud" | "ssh"; device?: string; branch?: string; remote?: string | null };
export type Doc = { id: string; projectId: string; title: string; body: string; status: "idle" | "writing"; /** The .md on disk this doc is kept in sync with (docs made in a chat live in its folder). */ file?: string };
export type Research = { id: string; projectId: string; query: string; status: "running" | "done" | "error"; searches: { q: string; hosts: string[]; done: boolean }[]; sources: SearchResult["results"]; report: string };
export type TabKind = "home" | "thread" | "file" | "doc" | "research" | "tasks" | "settings" | "agent" | "artifacts";
export type Tab = { id: string; kind: TabKind; ref: string; pinned?: boolean };
export type Toast = { id: string; title: string; body?: string; brand?: string; tab?: Omit<Tab, "id">; tone?: "ok" | "error" | "ask" };
export type Appearance = { theme: ThemeId; accent: AccentId; scale: number; density: "compact" | "comfortable"; reduceMotion: boolean };
export type Tools = { browser: boolean; computer: boolean; research: boolean };
export type SideSection = { id: "pinned" | "running" | "threads" | "docs"; label: string; on: boolean };
export type SidePrefs = { open: boolean; view: "threads" | "files"; layout: "classic" | "projects" | "rail"; group: "project" | "date" | "status"; sections: SideSection[]; showTime: boolean; showAgent: boolean };
/** An extra subscription for an agent, kept in its own config folder. "claude"/"codex" are the defaults. */
export type Account = { id: string; agent: "claude" | "codex"; label: string; dir: string };
export type ChatPrefs = { model?: string; root?: string; askFiles?: boolean; web?: boolean; instructions?: string };
export type BrowserPrefs = { device?: string; home?: string; popups?: boolean; cursor?: boolean; agentFollows?: boolean };
export type Prefs = { autoMemory?: boolean; skillsOff?: string[]; userName?: string; browser?: BrowserPrefs; entities?: boolean; devMode?: boolean; mods?: Mod[]; modsOn?: string[]; autoCompact?: boolean; compactAt?: number; hideSwitchCost?: boolean; learn?: boolean; autoBias?: "quality" | "balanced" | "save"; sorter?: string; onboarded?: boolean; computerRealInput?: boolean; avatar?: string; avatarFile?: string; labs?: { bots?: boolean; computer?: boolean; mods?: boolean; telegram?: boolean }; codeModel?: string; chat?: ChatPrefs; activeAccount?: Record<string, string>; usageAlerts?: boolean; accounts?: Account[]; permissions?: PermPrefs; authMethods?: Record<string, "subscription" | "apikey">; notifications: boolean; sounds: boolean; memory: boolean; genMode: "ask" | "auto"; genModel?: string; worktrees: boolean; autoDock: boolean };
type Route = { kind: "entity"; key: string } | { kind: "compact"; threadId: string } | { kind: "thread"; threadId: string; turnId: string } | { kind: "doc"; id: string } | { kind: "research"; id: string } | { kind: "sheet"; path: string; buf: string };

const uid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** Name a new thread with a cheap model on the user's own subscription; keeps the quick title if that fails or the user renamed it. */
const titled = new Set<string>();
function autoTitle(id: string, prompt: string) {
  const api = (native as unknown as { agents?: { title?: (t: string) => Promise<string> } } | undefined)?.agents?.title;
  if (!api || titled.has(id) || prompt.replace(/s+/g, " ").trim().split(" ").length < 4) return;
  titled.add(id);
  const quick = titleFrom(prompt);
  api(prompt).then((name) => {
    const st = useStore.getState(); const th = st.threads[id];
    if (name && th && th.title === quick) st.set({ threads: { ...st.threads, [id]: { ...th, title: name } } });
  }).catch(() => {});
}
const titleFrom = (text: string) => text.replace(/\s+/g, " ").trim().split(" ").slice(0, 7).join(" ").replace(/[.,:;]$/, "");
const tabKey = (t: Omit<Tab, "id">) => `${t.kind}:${t.ref}`;
export const isGenPrompt = (t: string) => /\b(generate|create|make|draw|render)\b.*\b(image|picture|photo|illustration|logo|icon|video|clip|animation)\b/i.test(t);
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
export const parseSearch = (out?: string, query?: string): SearchResult[] => {
  if (!out) return [];
  try { const j = JSON.parse(out); return Array.isArray(j) ? j : j.results ? [j] : []; } catch { /* not Zero's JSON */ }
  // Claude Code: 'Web search results for query: "…"' then 'Links: [{"title","url"}]' then a summary.
  const q = /results for query:\s*"([^"]+)"/i.exec(out)?.[1] ?? query ?? "";
  const m = /Links:\s*(\[[\s\S]*?\])\s*(?:\n|$)/.exec(out);
  if (!m) return q ? [{ query: q, results: [] }] : [];
  try {
    const links = JSON.parse(m[1]) as { title: string; url: string }[];
    const summary = out.slice(m.index + m[0].length).trim();
    return [{ query: q, results: links.filter((l) => l.url).map((l, i) => ({ title: l.title || hostOf(l.url), url: l.url, host: hostOf(l.url), snippet: i === 0 ? summary.slice(0, 220) : "" })) }];
  } catch { return [{ query: q, results: [] }]; }
};

type S = {
  projects: Project[]; projectId: string;
  threads: Record<string, Thread>; docs: Record<string, Doc>; research: Record<string, Research>;
  tabs: Tab[]; active: string; split?: { tabId: string; ratio: number };
  /** Each mode (code, chat, bots) keeps its own tabs; the inactive modes' tabs wait here. */
  tabSets?: Partial<Record<"code" | "chat" | "bots", { tabs: Tab[]; active: string; split?: { tabId: string; ratio: number } }>>;
  dock: { open: boolean; tab: "files" | "browser" | "terminal" | "changes" | "deploy" | "computer"; width: number; flash: number; files: string[]; file?: string; url: string; urls?: Record<string, string>; device?: string; artifact?: string; order?: string[]; hidden?: string[] };
  settingsSection: string;
  keybinds: Record<string, string>;
  sheetStream: Record<string, string>;
  composerInject: { text: string; files?: Attachment[]; n: number } | null;
  sheetRuns: Record<string, "running" | "done">;
  side: SidePrefs;
  appearance: Appearance; prefs: Prefs;
  compactThread: (id: string, auto?: boolean) => void;
  entities: Record<string, Entity>;
  artifacts: Record<string, Artifact>;
  openEntity: (name: string, context: string, regenerate?: boolean) => void;
  model: string; effort: Effort; tools: Tools; mode: "code" | "chat" | "bots"; setMode: (m: "code" | "chat" | "bots") => void; newChat: (prompt: string, files?: Attachment[]) => void;
  rules: { id: string; text: string; on: boolean }[];
  agents: AgentInfo[]; waves: Record<string, number>; toasts: Toast[]; palette: boolean;
  questions: Question[]; messages: SessionMsg[]; memories: Memory[];
  citations: Record<string, { title: string; url: string; host: string; snippet: string }>;

  set: (p: Partial<S>) => void;
  setAppearance: (p: Partial<Appearance>) => void;
  setPrefs: (p: Partial<Prefs>) => void;
  setSide: (p: Partial<SidePrefs>) => void;
  open: (t: Omit<Tab, "id">) => void;
  close: (id: string) => void;
  reorder: (tabs: Tab[]) => void;
  addProject: () => Promise<void>;
  openFolder: (path: string) => void;
  newThread: (prompt: string, files?: Attachment[]) => void;
  send: (threadId: string, prompt: string, files?: Attachment[]) => void;
  stop: (threadId: string) => void;
  chooseGen: (threadId: string, genId: string, model: string, remember: boolean) => void;
  newDoc: (prompt?: string) => void;
  draftDoc: (id: string, prompt: string) => void;
  newResearch: (query: string) => void;
  answer: (id: string, text: string) => void;
  loadMemory: () => Promise<void>;
  wave: (key: string) => void;
  toast: (t: Omit<Toast, "id">) => void;
  dismiss: (id: string) => void;
  openDock: (tab: S["dock"]["tab"], flash?: boolean) => void;
  previewFile: (path: string, flash?: boolean) => void;
  closePreview: (path: string) => void;
  patchThread: (id: string, p: Partial<Thread>) => void;
  deleteThread: (id: string) => void;
  duplicateThread: (id: string) => void;
  patchProject: (id: string, p: Partial<Project>) => void;
  removeProject: (id: string) => void;
  newSheet: () => Promise<string>;
  fillSheet: (path: string, prompt: string) => void;
  openSettings: (section?: string) => void;
  spawnChild: (parentId: string, o: { title: string; prompt: string; agent?: string; model?: string; by?: string }) => string;
  wakeThread: (id: string, message: string, from?: string) => { ok: boolean; status?: string };
  closeOthers: (id: string) => void;
  closeRight: (id: string) => void;
  togglePinTab: (id: string) => void;
  askAgent: (text: string, files?: Attachment[], newThread?: boolean) => void;
  setKeybind: (action: string, combo: string) => void;
  enqueue: (threadId: string, text: string, files?: Attachment[]) => void;
  updateQueued: (threadId: string, qid: string, text: string) => void;
  removeQueued: (threadId: string, qid: string) => void;
  reorderQueue: (threadId: string, q: Queued[]) => void;
  sendNow: (threadId: string, text: string, files?: Attachment[]) => void;
  resumeQueue: (threadId: string) => void;
  detectAgents: () => Promise<void>;
  onEvent: (runId: string, ev: AgentEvent) => void;
};

/** What an interrupted reply had already done, so the next message can pick up from there. */
function interruptedNote(t: AiTurn) {
  const steps = t.blocks.filter((b) => b.k === "tool").slice(-14).map((b) => { const x = b as { name: string; input: Record<string, unknown>; done?: boolean }; const i = x.input || {}; return `- ${x.name.replace(/^mcp__\w+?__/, "")} ${String(i.file_path ?? i.path ?? i.command ?? i.url ?? i.action ?? i.title ?? "").slice(0, 120)}${x.done ? "" : " (cut off before it finished)"}`; });
  const said = t.blocks.filter((b) => b.k === "text").map((b) => (b as { text: string }).text).join("\n").trim().slice(-700);
  const why = t.blocks.some((b) => b.k === "error" && (b as { text: string }).text === "Stopped") ? "the user stopped it" : "it failed";
  return `(Your previous reply was interrupted because ${why}. Before that you had done:\n${steps.join("\n") || "- nothing yet"}${said ? `\nand written: "${said}"` : ""}\nKeep that work in mind and continue from there unless the new message says otherwise.)`;
}
// What gets saved per chat. Saving runs on every change while a reply streams, so each chat's trimmed copy is
// cached against the thread object and only rebuilt when that chat changed. Big tool inputs (whole files from
// Write, long edits) are capped: the file itself is the source of truth, and they made one chat 1.5 MB.
const CAP = 12_000;
const capStr = (v: unknown): unknown => (typeof v === "string" ? (v.length > CAP ? v.slice(0, CAP) + `
… (${v.length - CAP} more characters not kept in history)` : v) : Array.isArray(v) ? v.map(capStr) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, capStr(x)])) : v);
const trimmed = new WeakMap<Thread, Thread>();
const trimThread = (t: Thread): Thread => {
  const hit = trimmed.get(t);
  if (hit) return hit;
  const out = { ...t, turns: t.turns.slice(-60).map((x) => (x.role === "assistant" ? { ...x, blocks: x.blocks.map((b) => (b.k === "tool" ? { ...b, input: capStr(b.input) as typeof b.input, output: b.output?.slice(0, 600), progress: b.progress?.slice(-12) } : b.k === "gen" && b.url && b.url.length > 400000 ? { ...b, url: undefined } : b)) } : { ...x, files: x.files?.map((f) => ({ ...f, url: undefined })) })) } as Thread;
  trimmed.set(t, out);
  return out;
};
const trimThreads = (ts: Record<string, Thread>) => Object.fromEntries(Object.entries(ts).map(([k, t]) => [k, trimThread(t)]));
const routes = new Map<string, Route>();
const interrupting = new Set<string>();
function drainQueue(threadId: string) {
  const st = useStore.getState();
  const t = st.threads[threadId];
  if (!t || t.status === "running" || t.queuePaused || !t.queue?.length) return;
  const [next, ...rest] = t.queue;
  useStore.setState((s) => ({ threads: { ...s.threads, [threadId]: { ...s.threads[threadId], queue: rest } } }));
  st.send(threadId, next.text, next.files);
}
const pending = new Map<string, AgentEvent[]>();

/** Codex lists the models this ChatGPT plan may use; "gpt" becomes the best of them and the rest are added. */
function applyCodexModels(list?: { slug: string; name: string; note: string }[]) {
  if (!list?.length) return;
  for (let i = MODELS.length - 1; i >= 0; i--) if (MODELS[i].id.startsWith("codex:")) MODELS.splice(i, 1);
  const gpt = MODELS.find((m) => m.id === "gpt");
  if (!gpt) return;
  Object.assign(gpt, { cli: list[0].slug, name: list[0].name, note: list[0].note || "Codex" });
  const at = MODELS.indexOf(gpt) + 1;
  MODELS.splice(at, 0, ...list.slice(1).map((m) => ({ id: `codex:${m.slug}`, cli: m.slug, name: m.name, provider: "codex" as const, brand: "openai" as const, note: m.note, effort: true })));
}

const installedOf = (get: () => S) => (provider: string) => { const a = get().agents; return !a.length || a.some((x) => x.id === provider && x.installed); };

const DISCONNECTED = typeof navigator !== "undefined" && /Electron/.test(navigator.userAgent) && !native;
/** localStorage, but serialised at most every 1.2s (and on close), so streaming doesn't stringify every thread per token. */
const lazyStorage: PersistStorage<unknown> = (() => {
  let pending: { name: string; value: StorageValue<unknown> } | null = null;
  let t = 0;
  const write = () => { t = 0; if (!pending) return; try { localStorage.setItem(pending.name, JSON.stringify(pending.value)); } catch { /* quota or private mode */ } pending = null; };
  if (typeof window !== "undefined") { window.addEventListener("beforeunload", write); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") write(); }); }
  return {
    getItem: (name) => { try { const v = localStorage.getItem(name); return v ? JSON.parse(v) : null; } catch { return null; } },
    // Never save from a window that lost its desktop bridge: it would look like a fresh install
    // and overwrite real threads with nothing.
    // While a reply streams, save at most every 5 s (each save of a big history blocks the window for tens of ms).
    setItem: (name, value) => { if (DISCONNECTED) return; pending = { name, value }; if (!t) { const busy = Object.values((value.state as { threads?: Record<string, Thread> }).threads ?? {}).some((x) => x.status === "running"); t = window.setTimeout(() => (window.requestIdleCallback ?? ((f: () => void) => f()))(write, { timeout: 2000 }), busy ? 5000 : 1200); } },
    removeItem: (name) => { try { localStorage.removeItem(name); } catch { /* ignore */ } },
  };
})();

export const useStore = create<S>()(
  persist(
    (set, get) => {
      const patchThread = (id: string, fn: (t: Thread) => Partial<Thread>) =>
        set((s) => (s.threads[id] ? { threads: { ...s.threads, [id]: { ...s.threads[id], ...fn(s.threads[id]), updated: Date.now() } } } : {}));
      const patchTurn = (threadId: string, turnId: string, fn: (t: AiTurn) => Partial<AiTurn>) =>
        patchThread(threadId, (t) => ({ turns: t.turns.map((x) => (x.id === turnId && x.role === "assistant" ? { ...x, ...fn(x) } : x)) }));
      const project = () => get().projects.find((p) => p.id === get().projectId) ?? get().projects[0];
      const notify = (title: string, body: string, tone: Toast["tone"], tab?: Omit<Tab, "id">, brand?: string) => {
        if (get().prefs.sounds) sound(tone === "ok" ? "done" : tone === "ask" ? "ask" : "error");
        if (get().active !== (tab ? tabKey(tab) : "")) get().toast({ title, body, tone, tab, brand });
        if (get().prefs.notifications) sysApi.notify(title, body);
      };
      const startRun = async (route: Route, prompt: string, kind: "code" | "write", extra: { model?: string; effort?: Effort; sessionId?: string; title?: string; cwd?: string; accountId?: string } = {}) => {
        let mid = extra.model ?? get().model;
        let accountId = extra.accountId;
        if (mid === "auto") { const a = routeAuto(prompt, [], latestUsage(), get().prefs.accounts ?? [], installedOf(get)); mid = a.model; accountId = a.accountId; }
        const m = MODELS.find((x) => x.id === mid) ?? MODELS[0];
        const acct = (get().prefs.accounts ?? []).find((a) => a.id === (accountId ?? get().prefs.activeAccount?.[m.provider]) && a.agent === m.provider);
        const rt = route.kind === "thread" ? get().threads[route.threadId] : undefined;
        const bot = rt?.projectId?.startsWith("__bot:");
        const chat = rt?.projectId === CHAT_PID || Boolean(bot);
        const p = chat ? { path: rt?.cwd ?? "", description: undefined, env: "local" as const, device: undefined, remotePath: undefined } : project();
        const runId = await agentApi.run(
          { accountDir: acct?.dir, agent: m.provider, model: m.cli || undefined, effort: m.effort ? extra.effort ?? get().effort : undefined, prompt, cwd: extra.cwd ?? p.path, projectRoot: p.path, ssh: p.env === "ssh" && p.device && p.device !== "This PC" && p.remotePath ? { host: p.device, path: p.remotePath } : undefined, title: extra.title, sessionId: extra.sessionId, userName: get().prefs.userName?.trim() || undefined, rules: [...get().rules.filter((r) => r.on).map((r) => r.text), ...(p.description ? ["Project context: " + p.description] : []), ...toolHints(get().tools), ...botRules(rt), ...(chat ? chatRules(get().prefs.chat, get().prefs.entities !== false) : get().prefs.entities !== false ? ["Entity links: link at most four genuinely notable proper names a reader might want to look up (a company like Stripe, a person like Ada Lovelace, a place, a historical event, a specific named product, book or film) as [Name](entity:Name), first mention only. Never link generic words or features (document, spreadsheet, browser, website, startup, data), the user's own project names, or anything you made in this chat. If nothing qualifies, link nothing."] : [])], ...permOpts(get().prefs.permissions), ...(get().tools.computer ? { allowComputer: true } : {}), ...(get().tools.browser ? { allowBrowser: true } : {}), ...(bot ? { botId: rt!.projectId.slice(6) } : {}) },
          kind,
        );
        routes.set(runId, route);
        for (const ev of pending.get(runId) ?? []) get().onEvent(runId, ev);
        pending.delete(runId);
        return runId;
      };
      const runGen = (threadId: string, turnId: string, genId: string) => {
        const patchGen = (g: Partial<Gen>) => patchTurn(threadId, turnId, (t) => ({ blocks: t.blocks.map((b) => (b.k === "gen" && b.id === genId ? { ...b, ...g } : b)) }));
        patchGen({ status: "running" });
        if (get().prefs.sounds) sound("start");
        const gen = get().threads[threadId]?.turns.flatMap((t) => (t.role === "assistant" ? t.blocks : [])).find((b) => b.k === "gen" && b.id === genId) as Gen | undefined;
        if (isDesktop && gen) {
          if (gen.kind === "video") { patchGen({ status: "error", error: "Video generation isn't connected yet. Image generation works with an OpenAI API key." }); patchTurn(threadId, turnId, () => ({ status: "done" })); patchThread(threadId, () => ({ status: "idle" })); return; }
          genImage(gen.prompt).then((url) => {
            patchGen({ status: "done", url: url ?? undefined });
            patchTurn(threadId, turnId, () => ({ status: "done" }));
            patchThread(threadId, () => ({ status: "done" }));
            get().wave("gen:" + genId);
            notify("Image ready", get().threads[threadId]?.title ?? "", "ok", { kind: "thread", ref: threadId });
          }, (e: Error) => {
            patchGen({ status: "error", error: e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") });
            patchTurn(threadId, turnId, () => ({ status: "done" }));
            patchThread(threadId, () => ({ status: "needs" }));
          });
          return;
        }
        setTimeout(() => {
          patchGen({ status: "done" });
          patchTurn(threadId, turnId, (t) => ({ status: "done", blocks: [...t.blocks, { k: "text", text: "Here it is. Ask for changes, or say *make 3 variations*." }] }));
          patchThread(threadId, () => ({ status: "done" }));
          get().wave("gen:" + genId);
          notify("Image ready", get().threads[threadId]?.title ?? "", "ok", { kind: "thread", ref: threadId });
        }, 4200);
      };

      return {
        projects: [], projectId: "",
        threads: {}, docs: {}, research: {},
        tabs: [{ id: "home:", kind: "home", ref: "" }], active: "home:",
        dock: { open: true, tab: "files", width: 480, flash: 0, files: [], url: "", urls: {}, device: "desktop" },
        settingsSection: "appearance", sheetRuns: {}, sheetStream: {}, composerInject: null,
        keybinds: { ...DEFAULT_KEYS },
        side: { open: true, view: "threads", layout: "classic", group: "project", showTime: true, showAgent: true, sections: [
          { id: "pinned", label: "Pinned", on: true }, { id: "running", label: "Running", on: true },
          { id: "threads", label: "Threads", on: true }, { id: "docs", label: "Docs & research", on: true },
        ] },
        appearance: { theme: "light", accent: "blue", scale: 1, density: "comfortable", reduceMotion: false },
        prefs: { notifications: true, sounds: true, memory: true, genMode: "ask", worktrees: false, autoDock: true },
        model: "opus", effort: "High",
        tools: { browser: false, computer: false, research: false },
        mode: "code",
        entities: {},
        artifacts: {},
        openEntity: (name, context, regenerate) => {
          const key = entityKey(name);
          if (!key) return;
          { const d = get().dock; set({ dock: { ...d, open: true, artifact: "entity:" + key, width: Math.min(820, Math.max(d.width, Math.round(window.innerWidth * 0.4))) } }); }
          const have = get().entities[key];
          if (have && !regenerate && have.status !== "error") return;
          const put = (p: Partial<Entity>) => set((s) => ({ entities: { ...s.entities, [key]: { ...(s.entities[key] ?? { key, name, md: "", at: Date.now(), status: "running" }), ...p } } }));
          put({ name, context, status: "running", md: "", at: Date.now(), error: undefined, wiki: have?.wiki });
          void (async () => {
            const wiki = have?.wiki ?? await fetchWiki(name, context);
            put({ wiki });
            const [article, images] = wiki ? await Promise.all([fetchArticle(wiki.title), fetchMedia(wiki.title)]) : ["", []];
            if (wiki) put({ wiki: { ...wiki, images, sections: sectionsOf(article) } });
            const text = (native as unknown as { agents?: { text?: (p: string) => Promise<string> } } | undefined)?.agents?.text;
            const md = text ? cleanEntity(await text(ENTITY_PROMPT(name, context, wiki?.title ?? name, article)).catch(() => "")) : "";
            // Without a model, the article's own summary is still a good page.
            const page = md || (wiki?.extract ? `${wiki.extract}` : "");
            put(page ? { md: page, status: "done" } : { status: "error", error: "Couldn't find or write a page for this." });
          })();
        },
        compactThread: (id, auto) => {
          const t = get().threads[id];
          if (!t || t.compact?.status === "running" || t.status === "running") return;
          const upto = t.turns.length;
          if (upto < 2) return;
          // Fold the previous summary in so nothing earlier is lost.
          const prior = t.compact?.status === "done" ? `## Earlier summary\n${t.compact.summary}\n\n` : "";
          const body = prior + transcript(t, upto).slice(prior ? 0 : 0);
          const before = contextTokens(t);
          patchThread(id, () => ({ compact: { status: "running", summary: "", upto, at: Date.now(), before, auto } }));
          const fast = MODELS.find((m) => m.id === "haiku" && installedOf(get)("claude")) ?? MODELS.find((m) => m.provider === "codex" && installedOf(get)("codex")) ?? MODELS[0];
          startRun({ kind: "compact", threadId: id }, SUMMARY_PROMPT(body), "write", { model: fast.id, title: "Compacting: " + t.title, cwd: t.cwd });
        },
        setMode: (mode) => {
          if (mode === get().mode) return;
          // Code and Chat each remember the model you last picked there (Settings › Models shows and sets both).
          const keep = get().model;
          const next = mode === "code" ? get().prefs.codeModel ?? keep : mode === "bots" ? keep : get().prefs.chat?.model ?? "auto";
          set((s) => {
            const saved = { ...(s.tabSets ?? {}), [s.mode]: { tabs: s.tabs, active: s.active, split: s.split } };
            const back = saved[mode];
            return {
              mode, model: next, prefs: s.mode === "code" ? { ...s.prefs, codeModel: keep } : s.mode === "chat" ? { ...s.prefs, chat: { ...(s.prefs.chat ?? {}), model: keep } } : s.prefs,
              tabSets: saved,
              ...(back?.tabs.length ? { tabs: back.tabs, active: back.active, split: back.split } : { tabs: [{ id: "home:", kind: "home" as const, ref: "" }], active: "home:", split: undefined }),
            };
          });
        },
        newChat: (prompt, files) => {
          const id = uid("t");
          const c = get().prefs.chat ?? {};
          // The model picked in the composer wins; the chat default only applies when the mode opens.
          const model = get().model || c.model || "auto";
          set((s) => ({ model, threads: { ...s.threads, [id]: { id, projectId: CHAT_PID, title: titleFrom(prompt), created: Date.now(), updated: Date.now(), status: "running", model, effort: s.effort, turns: [], tags: [] } } }));
          get().open({ kind: "thread", ref: id });
          const go = (cwd?: string) => { patchThread(id, () => ({ cwd, status: "idle" })); get().send(id, prompt, files); };
          const ws = (native as unknown as { chat?: { workspace: (t: string, r?: string) => Promise<string> } } | undefined)?.chat;
          if (ws) ws.workspace(titleFrom(prompt), c.root).then(go, () => go(undefined)); else go(undefined);
        },
        rules: DEFAULT_RULES,
        agents: [], waves: {}, toasts: [], palette: false,
        questions: [], messages: [], memories: [], citations: {},

        set: (p) => set(p),
        setAppearance: (p) => set((s) => ({ appearance: { ...s.appearance, ...p } })),
        setPrefs: (p) => { set((s) => ({ prefs: { ...s.prefs, ...p } })); sysApi.setPrefs(get().prefs); },
        setSide: (p) => set((s) => ({ side: { ...s.side, ...p } })),

        open: (t) => {
          // A thread opens in its own mode's tabs (a bot chat in Bots, a chat in Chat, the rest in Code).
          if (t.kind === "thread") {
            const pid = get().threads[t.ref]?.projectId ?? "";
            const want = pid.startsWith("__bot:") ? "bots" : pid === "__chat" ? "chat" : pid ? "code" : get().mode;
            if (want !== get().mode) get().setMode(want);
          }
          const id = tabKey(t);
          set((s) => (s.tabs.some((x) => x.id === id) ? { active: id } : { tabs: [...s.tabs.filter((x) => x.kind !== "home"), { ...t, id }], active: id }));
        },
        close: (id) => set((s) => {
          const i = s.tabs.findIndex((t) => t.id === id);
          const tabs = s.tabs.filter((t) => t.id !== id);
          if (s.split && (s.split.tabId === id || s.active === id)) {
            // Closing either side of a split leaves the other one on its own.
            const keep = s.split.tabId === id ? s.active : s.split.tabId;
            return { tabs: tabs.length ? tabs : [{ id: "home:", kind: "home" as const, ref: "" }], active: tabs.some((t) => t.id === keep) ? keep : (tabs[Math.max(0, i - 1)]?.id ?? "home:"), split: undefined };
          }
          if (!tabs.length) return { tabs: [{ id: "home:", kind: "home", ref: "" }], active: "home:" };
          return { tabs, active: s.active === id ? tabs[Math.max(0, i - 1)].id : s.active };
        }),
        reorder: (tabs) => set({ tabs }),

        addProject: async () => {
          const picked = await fsApi.pick();
          if (!picked) return;
          const existing = get().projects.find((p) => p.path === picked.path);
          const colors = ["#1f6bff", "#8b5cf6", "#e5488f", "#f2711c", "#138a4a", "#0b6e99"];
          const p = existing ?? { id: uid("p"), name: picked.name, path: picked.path, color: colors[get().projects.length % colors.length] };
          set((s) => ({ projects: existing ? s.projects : [...s.projects, p], projectId: p.id, side: { ...s.side, view: "files" } }));
        },

        openFolder: (path) => {
          fsApi.allow(path);
          const existing = get().projects.find((p) => p.path === path);
          const colors = ["#1f6bff", "#8b5cf6", "#e5488f", "#f2711c", "#138a4a", "#0b6e99"];
          const name = path.split(/[\\/]/).filter(Boolean).pop() ?? path;
          const p = existing ?? { id: uid("p"), name, path, color: colors[get().projects.length % colors.length] };
          set((s) => ({ projects: existing ? s.projects : [...s.projects, p], projectId: p.id, side: { ...s.side, view: "files" } }));
          if (get().mode !== "code") get().setMode("code");
          get().open({ kind: "home", ref: "" });
        },

        newThread: (prompt, files) => {
          const id = uid("t");
          const proj = project();
          if (isDesktop && proj?.env === "worktree") {
            const slug = titleFrom(prompt).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "task";
            const branch = `zero/${slug}-${Math.random().toString(36).slice(2, 6)}`;
            set((s) => ({ threads: { ...s.threads, [id]: { id, projectId: s.projectId, title: titleFrom(prompt), created: Date.now(), updated: Date.now(), status: "running", model: s.model, effort: s.effort, turns: [], tags: [], branch } } }));
            get().open({ kind: "thread", ref: id });
            gitX.worktree(proj.path, branch).then((dir) => {
              patchThread(id, () => ({ cwd: dir, status: "idle" }));
              get().toast({ title: "Worktree ready", body: branch, tone: "ok" });
              get().send(id, prompt, files);
            }, (e: Error) => {
              patchThread(id, () => ({ status: "idle" }));
              get().toast({ title: "Couldn't create a worktree", body: e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") + " Running in the main folder instead.", tone: "error" });
              get().send(id, prompt, files);
            });
            return;
          }
          const t: Thread = { id, projectId: get().projectId, title: titleFrom(prompt), created: Date.now(), updated: Date.now(), status: "idle", model: get().model, effort: get().effort, turns: [], tags: [] };
          set((s) => ({ threads: { ...s.threads, [id]: t } }));
          get().open({ kind: "thread", ref: id });
          get().send(id, prompt, files);
        },

        send: (threadId, prompt, files) => {
          const t = get().threads[threadId];
          if (!t) return;
          if (!t.turns.some((x) => x.role === "assistant")) autoTitle(threadId, prompt);
          const lastTurn = t.turns[t.turns.length - 1];
          if (t.status === "running" || (lastTurn?.role === "assistant" && lastTurn.status === "running")) { get().enqueue(threadId, prompt, files); return; }
          const turnId = uid("a");
          const chosen = botModel(t, get().model, get().active === "thread:" + threadId);
          // Auto decides per message: model by task size, plan by headroom.
          const auto = chosen === "auto" ? routeAuto(prompt, files, latestUsage(), get().prefs.accounts ?? [], installedOf(get)) : undefined;
          const model = auto?.model ?? chosen;
          const prevAi = [...t.turns].reverse().find((x) => x.role === "assistant") as AiTurn | undefined;
          const acct = auto?.accountId ?? get().prefs.activeAccount?.[modelOf(model).provider] ?? "";
          const sameAgent = (!prevAi || modelOf(prevAi.model).provider === modelOf(model).provider) && (!t.sessionAcct || t.sessionAcct === `${modelOf(model).provider}:${acct}`);
          if (get().prefs.sounds) sound("send");
          patchThread(threadId, (x) => ({
            status: "running", model: chosen, effort: get().effort,
            turns: [...x.turns, { id: uid("u"), role: "user", text: prompt, files }, { id: turnId, role: "assistant", blocks: [], status: "running", model, effort: get().effort, started: Date.now(), meta: { auto, account: auto?.accountId ?? get().prefs.activeAccount?.[modelOf(model).provider] } }],
          }));

          if (isGenPrompt(prompt)) {
            const genId = uid("g");
            const kind = /video|clip|animation/i.test(prompt) ? "video" : "image";
            const auto = get().prefs.genMode === "auto";
            const pick = auto ? GEN_MODELS.filter((g) => g.kind === kind).sort((a, b) => b.score - a.score)[0].id : undefined;
            patchTurn(threadId, turnId, () => ({ blocks: [{ k: "gen", id: genId, kind, prompt, model: pick, status: pick ? "running" : "choose" }] }));
            if (pick) runGen(threadId, turnId, genId);
            else if (get().prefs.sounds) setTimeout(() => sound("ask"), 250);
            return;
          }

          const withFiles0 = files?.length ? `${prompt}\n\nAttached files (read them as needed):\n${files.map((f) => `- ${f.path}`).join("\n")}` : prompt;
          const cut = prevAi && prevAi.status !== "done" ? interruptedNote(prevAi) : "";
          const withFiles = cut ? `${cut}\n\n${withFiles0}` : withFiles0;
          // Auto: a small model sorts the task first (a few seconds at most), then the best model and plan are chosen.
          const launch = (model: string, auto: AutoPick | undefined) => {
          const acct = auto?.accountId ?? get().prefs.activeAccount?.[modelOf(model).provider] ?? "";
          const sameAgent = (!prevAi || modelOf(prevAi.model).provider === modelOf(model).provider) && (!t.sessionAcct || t.sessionAcct === `${modelOf(model).provider}:${acct}`);
          const fresh = !(sameAgent && t.sessionId);
          // Without a session to resume, hand the conversation over so the agent knows what came before.
          const thr = get().threads[threadId] ?? t;
          const earlier = attachmentsOf({ ...thr, turns: thr.turns.slice(0, -2) }).filter((f) => !files?.some((g) => g.path === f.path));
          const withAll = earlier.length && !fresh ? `${withFiles}

(Files attached earlier in this chat are still available: ${earlier.map((f) => f.path).join(", ")})` : withFiles;
          const full = fresh && t.compact?.status === "done" ? resumePrompt(t, withFiles) : fresh && t.turns.length > 0 ? handoverPrompt(thr, withFiles) : withAll;
          startRun({ kind: "thread", threadId, turnId }, full, "code", { model, accountId: auto?.accountId, sessionId: fresh ? undefined : t.sessionId, title: t.title, cwd: t.cwd }).then((runId) => patchTurn(threadId, turnId, () => ({ runId })));
          };
          if (chosen !== "auto") { launch(model, undefined); return; }
          patchTurn(threadId, turnId, (x) => ({ meta: { ...x.meta, routing: true } }));
          const mode = t.projectId === "__chat" ? "chat" : t.projectId.startsWith("__bot:") ? "bot" : "code";
          void classify(prompt, files, mode, get().prefs.sorter).then((cls) => {
            const smart = cls ? routeClass(cls, latestUsage(), get().prefs.accounts ?? [], installedOf(get), get().prefs.autoBias ?? "balanced") : null;
            const pick = smart ?? auto;
            const cur = get().threads[threadId]?.turns.find((x) => x.id === turnId) as AiTurn | undefined;
            if (!cur || cur.status !== "running") return; // stopped while routing
            patchTurn(threadId, turnId, (x) => ({ model: pick?.model ?? model, meta: { ...x.meta, routing: false, auto: pick, account: pick?.accountId ?? x.meta?.account } }));
            launch(pick?.model ?? model, pick);
          });
        },

        chooseGen: (threadId, genId, model, remember) => {
          if (remember) get().setPrefs({ genMode: "auto" });
          const turn = get().threads[threadId]?.turns.find((t) => t.role === "assistant" && t.blocks.some((b) => b.k === "gen" && b.id === genId));
          if (!turn) return;
          patchTurn(threadId, turn.id, (t) => ({ blocks: t.blocks.map((b) => (b.k === "gen" && b.id === genId ? { ...b, model } : b)) }));
          runGen(threadId, turn.id, genId);
        },

        stop: (threadId) => {
          const t = get().threads[threadId];
          const last = t?.turns[t.turns.length - 1];
          if (last?.role === "assistant" && last.runId) agentApi.stop(last.runId);
        },

        newDoc: (prompt) => {
          const id = uid("d");
          set((s) => ({ docs: { ...s.docs, [id]: { id, projectId: s.projectId, title: prompt ? titleFrom(prompt) : "Untitled", body: "", status: "idle" } } }));
          get().open({ kind: "doc", ref: id });
          if (prompt) get().draftDoc(id, prompt);
        },
        draftDoc: (id, prompt) => {
          set((s) => ({ docs: { ...s.docs, [id]: { ...s.docs[id], status: "writing", body: "", title: titleFrom(prompt) } } }));
          startRun({ kind: "doc", id }, `Write a document: ${prompt}\n\nReply with the document only, as clean Markdown. No preamble.`, "write", { title: "Doc: " + titleFrom(prompt) });
        },
        newResearch: (query) => {
          const id = uid("r");
          set((s) => ({ research: { ...s.research, [id]: { id, projectId: s.projectId, query, status: "running", searches: [], sources: [], report: "" } } }));
          get().open({ kind: "research", ref: id });
          startRun({ kind: "research", id }, `Research: ${query}\n\nUse mcp__zero__web_search with several queries at once, fetch the best sources, then reply with a Markdown report: Summary, Findings with inline citations [n](url), Recommendation.`, "write", { title: "Research: " + titleFrom(query) });
        },

        answer: (id, text) => {
          const q = get().questions.find((x) => x.id === id);
          const r = q ? routes.get(q.runId) : undefined;
          if (r?.kind === "thread") patchThread(r.threadId, () => ({ status: "running" }));
          questionApi.answer(id, text);
          set((s) => ({ questions: s.questions.filter((q) => q.id !== id) }));
          if (get().prefs.sounds) sound("send");
        },
        loadMemory: async () => { set({ memories: await memoryApi.list() }); },

        wave: (key) => set((s) => ({ waves: { ...s.waves, [key]: (s.waves[key] ?? 0) + 1 } })),
        toast: (t) => {
          const id = uid("n");
          set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
        },
        dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
        openDock: (tab, flash) => set((s) => ({ dock: { ...s.dock, open: true, tab, flash: flash ? s.dock.flash + 1 : s.dock.flash } })),
        previewFile: (path, flash) => set((s) => ({ dock: { ...s.dock, open: true, tab: "files", file: path, files: s.dock.files.includes(path) ? s.dock.files : [...s.dock.files, path].slice(-8), flash: flash ? s.dock.flash + 1 : s.dock.flash } })),
        closePreview: (path) => set((s) => { const files = s.dock.files.filter((f) => f !== path); return { dock: { ...s.dock, files, file: s.dock.file === path ? files[files.length - 1] : s.dock.file } }; }),
        patchThread: (id, p) => patchThread(id, () => p),
        deleteThread: (id) => { get().close("thread:" + id); set((s) => { const threads = { ...s.threads }; delete threads[id]; return { threads }; }); },
        duplicateThread: (id) => {
          const t = get().threads[id];
          if (!t) return;
          const nid = uid("t");
          set((s) => ({ threads: { ...s.threads, [nid]: { ...t, id: nid, title: t.title + " (copy)", status: "idle", sessionId: undefined, created: Date.now(), updated: Date.now() } } }));
          get().open({ kind: "thread", ref: nid });
        },
        patchProject: (id, p) => set((s) => ({ projects: s.projects.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
        removeProject: (id) => set((s) => { const projects = s.projects.filter((x) => x.id !== id); return { projects, projectId: s.projectId === id ? projects[0]?.id ?? "" : s.projectId }; }),
        newSheet: async () => {
          const p = project();
          const list = await fsApi.list(p.path).catch(() => []);
          let n = 1;
          while (list.some((e) => e.name === "sheet-" + n + ".csv")) n++;
          const sep = p.path.includes("\\") ? "\\" : "/";
          const path = p.path + sep + "sheet-" + n + ".csv";
          await fsApi.write(path, "");
          get().open({ kind: "file", ref: path });
          return path;
        },
        fillSheet: (path, prompt) => {
          set((s) => ({ sheetRuns: { ...s.sheetRuns, [path]: "running" } }));
          if (get().prefs.sounds) sound("start");
          startRun({ kind: "sheet", path, buf: "" }, "Sheet: " + prompt + "\n\nReply with the table only, as CSV with a header row, inside a csv code block. No commentary.", "write", { title: "Sheet: " + titleFrom(prompt) });
        },
        spawnChild: (parentId, o) => {
          const parent = get().threads[parentId];
          const id = uid("t");
          const model = o.model && MODELS.some((m) => m.id === o.model) ? o.model : MODELS.find((m) => m.provider === o.agent)?.id ?? parent?.model ?? get().model;
          set((st) => ({ threads: { ...st.threads, [id]: { id, parentId, spawnedBy: o.by, projectId: parent?.projectId ?? st.projectId, title: o.title, created: Date.now(), updated: Date.now(), status: "idle", model, effort: parent?.effort ?? st.effort, turns: [], tags: [] } } }));
          const prevModel = get().model;
          set({ model });
          get().send(id, o.prompt);
          set({ model: prevModel });
          return id;
        },
        wakeThread: (id, message, from) => {
          const t = get().threads[id];
          if (!t) return { ok: false };
          if (t.status === "running") return { ok: false, status: "running" };
          get().send(id, from ? `Message from ${from}: ${message}` : message);
          if (get().prefs.sounds) sound("ask");
          return { ok: true, status: "woken" };
        },
        closeOthers: (id) => set((st) => ({ tabs: st.tabs.filter((t) => t.id === id || t.pinned), active: id })),
        closeRight: (id) => set((st) => { const i = st.tabs.findIndex((t) => t.id === id); return { tabs: st.tabs.filter((t, j) => j <= i || t.pinned) }; }),
        togglePinTab: (id) => set((st) => {
          const tabs = st.tabs.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t));
          return { tabs: [...tabs.filter((t) => t.pinned), ...tabs.filter((t) => !t.pinned)] };
        }),
        askAgent: (text, files, fresh) => {
          const a = get().active;
          if (!fresh && a.startsWith("thread:")) { set((st) => ({ composerInject: { text, files, n: (st.composerInject?.n ?? 0) + 1 } })); return; }
          get().newThread(text, files);
        },
        enqueue: (threadId, text, files) => {
          patchThread(threadId, (t) => ({ queue: [...(t.queue ?? []), { id: uid("q"), text, files }], queuePaused: false }));
          if (get().prefs.sounds) sound("pop");
        },
        updateQueued: (threadId, qid, text) => patchThread(threadId, (t) => ({ queue: (t.queue ?? []).map((q) => (q.id === qid ? { ...q, text } : q)) })),
        removeQueued: (threadId, qid) => patchThread(threadId, (t) => ({ queue: (t.queue ?? []).filter((q) => q.id !== qid) })),
        reorderQueue: (threadId, q) => patchThread(threadId, () => ({ queue: q })),
        sendNow: (threadId, text, files) => {
          const t = get().threads[threadId];
          if (!t) return;
          const lt = t.turns[t.turns.length - 1];
          if (t.status !== "running" && !(lt?.role === "assistant" && lt.status === "running")) { get().send(threadId, text, files); return; }
          // Interrupt: put this message first, stop the current turn, and the queue drains when it ends.
          interrupting.add(threadId);
          patchThread(threadId, (x) => ({ queue: [{ id: uid("q"), text, files }, ...(x.queue ?? [])], queuePaused: false }));
          get().stop(threadId);
        },
        resumeQueue: (threadId) => {
          patchThread(threadId, () => ({ queuePaused: false }));
          drainQueue(threadId);
        },
        setKeybind: (action, combo) => set((st) => ({ keybinds: { ...st.keybinds, [action]: combo } })),
        openSettings: (section) => { if (section) set({ settingsSection: section }); get().open({ kind: "settings", ref: "" }); },
        detectAgents: async () => {
          try { const agents = await agentApi.detect(); applyCodexModels(agents.find((x) => x.id === "codex")?.models); set({ agents }); }
          catch { set({ agents: ["claude", "codex", "gemini", "opencode", "ollama"].map((id) => ({ id, name: id, installed: false, version: null })) }); }
        },

        onEvent: (runId, ev) => {
          const r = routes.get(runId);
          if (!r) { pending.set(runId, [...(pending.get(runId) ?? []), ev]); return; }

          if (r.kind === "entity") {
            const up = (fn: (e: Entity) => Partial<Entity>) => set((s) => (s.entities[r.key] ? { entities: { ...s.entities, [r.key]: { ...s.entities[r.key], ...fn(s.entities[r.key]) } } } : {}));
            if (ev.type === "text") up((e) => ({ md: e.md + ev.delta }));
            if (ev.type === "tool_result" && ev.output) parseSearch(ev.output).flatMap((p) => p.results).forEach((c) => set((s) => ({ citations: { ...s.citations, [c.url]: c } })));
            if (ev.type === "done" || ev.type === "error") { up((e) => ({ status: ev.type === "done" && e.md.trim() ? "done" : "error", error: ev.type === "error" ? ev.message : undefined })); routes.delete(runId); }
            return;
          }
          if (r.kind === "compact") {
            const up = (fn: (c: Compaction) => Partial<Compaction>) => patchThread(r.threadId, (t) => (t.compact ? { compact: { ...t.compact, ...fn(t.compact) } } : {}));
            if (ev.type === "text") up((c) => ({ summary: c.summary + ev.delta }));
            if (ev.type === "done" || ev.type === "error") {
              const ok = ev.type === "done" && ev.ok !== false && Boolean(get().threads[r.threadId]?.compact?.summary.trim());
              // A good summary replaces the old session; the next message starts fresh from it.
              if (ok) patchThread(r.threadId, (t) => ({ sessionId: undefined, compact: { ...t.compact!, status: "done", after: Math.round(t.compact!.summary.length / 3.5) } }));
              else up(() => ({ status: "error", error: ev.type === "error" ? ev.message : "The summary came back empty." }));
              if (ok && get().prefs.sounds) sound("done");
              routes.delete(runId);
            }
            return;
          }
          if (r.kind === "sheet") {
            if (ev.type === "text") {
              r.buf += ev.delta;
              const partial = r.buf.replace(/^[\s\S]*?```(?:csv)?\s*\n/, "").replace(/```[\s\S]*$/, "");
              set((st) => ({ sheetStream: { ...st.sheetStream, [r.path]: partial } }));
            }
            if (ev.type === "done" || ev.type === "error") {
              const fence = r.buf.match(/```(?:csv)?\s*\n([\s\S]*?)(```|$)/);
              const csv = (fence ? fence[1] : r.buf).trim();
              const finish = () => { set((s) => ({ sheetRuns: { ...s.sheetRuns, [r.path]: "done" }, sheetStream: { ...s.sheetStream, [r.path]: "" } })); get().wave("file:" + r.path); if (get().prefs.sounds) sound("done"); };
              if (ev.type === "done" && csv) fsApi.write(r.path, csv + "\n").then(finish);
              else {
                set((s) => ({ sheetRuns: { ...s.sheetRuns, [r.path]: "done" } }));
                if (ev.type === "error") get().toast({ title: "Couldn't fill the sheet", body: ev.message, tone: "error" });
              }
              routes.delete(runId);
            }
            return;
          }
          if (r.kind === "doc") {
            if (ev.type === "text") set((s) => ({ docs: { ...s.docs, [r.id]: { ...s.docs[r.id], body: s.docs[r.id].body + ev.delta } } }));
            if (ev.type === "done" || ev.type === "error") {
              set((s) => ({ docs: { ...s.docs, [r.id]: { ...s.docs[r.id], status: "idle", body: ev.type === "error" && !s.docs[r.id].body ? `> ${ev.message}` : s.docs[r.id].body } } }));
              if (ev.type === "done") { get().wave("doc:" + r.id); notify("Document ready", get().docs[r.id].title, "ok", { kind: "doc", ref: r.id }); }
              routes.delete(runId);
            }
            return;
          }
          if (r.kind === "research") {
            const up = (fn: (x: Research) => Partial<Research>) => set((s) => ({ research: { ...s.research, [r.id]: { ...s.research[r.id], ...fn(s.research[r.id]) } } }));
            if (ev.type === "tool" && /search|fetch/i.test(ev.name)) {
              const qs = (ev.input.queries as string[] | undefined) ?? [String(ev.input.query ?? ev.input.url ?? "")];
              up((x) => ({ searches: [...x.searches, ...qs.map((q) => ({ q, hosts: [], done: false }))] }));
            }
            if (ev.type === "tool_result") {
              const parsed = parseSearch(ev.output);
              const hosts = parsed.length ? parsed.flatMap((p) => p.results.map((x) => x.host)) : (ev.output ?? "").match(/[a-z0-9-]+\.[a-z.]{2,}/gi) ?? [];
              up((x) => ({
                searches: x.searches.map((q) => (q.done ? q : { ...q, done: true, hosts: [...new Set(hosts)].slice(0, 4) })),
                sources: [...x.sources, ...parsed.flatMap((p) => p.results)].filter((v, i, a) => a.findIndex((y) => y.url === v.url) === i).slice(0, 12),
              }));
              parsed.flatMap((p) => p.results).forEach((c) => set((s) => ({ citations: { ...s.citations, [c.url]: c } })));
            }
            if (ev.type === "text") up((x) => ({ report: x.report + ev.delta }));
            if (ev.type === "done" || ev.type === "error") {
              up((x) => ({ status: ev.type === "done" ? "done" : "error", report: ev.type === "error" && !x.report ? `> ${ev.message}` : x.report }));
              if (ev.type === "done") { get().wave("research:" + r.id); notify("Research ready", get().research[r.id].query, "ok", { kind: "research", ref: r.id }); }
              routes.delete(runId);
            }
            return;
          }

          const { threadId, turnId } = r;
          const blocks = (fn: (b: Block[]) => Block[]) => patchTurn(threadId, turnId, (t) => ({ blocks: fn(t.blocks) }));
          const appendText = (k: "text" | "thinking", delta: string) =>
            blocks((b) => {
              const last = b[b.length - 1];
              const now = Date.now();
              if (last?.k === k) return [...b.slice(0, -1), { ...last, text: last.text + delta, ...(k === "thinking" ? { t1: now } : {}) }];
              return [...b, k === "thinking" ? { k, text: delta, t0: now, t1: now } : { k, text: delta.replace(/^\n+/, "") }];
            });

          switch (ev.type) {
            case "session": patchThread(threadId, (x) => { const last = [...x.turns].reverse().find((y) => y.role === "assistant") as AiTurn | undefined; const prov = last ? modelOf(last.model).provider : ""; return { sessionId: ev.sessionId, sessionAcct: `${prov}:${last?.meta?.account ?? ""}` }; }); break;
            case "text": appendText("text", ev.delta); break;
            case "thinking": appendText("thinking", ev.delta); break;
            case "tool": {
              const input = ev.input;
              blocks((b) => (b.some((x) => x.k === "tool" && x.id === ev.id)
                // Repeated events can carry a partial input; keep whichever is more complete.
                ? b.map((x) => (x.k === "tool" && x.id === ev.id ? { ...x, input: JSON.stringify(input ?? {}).length >= JSON.stringify(x.input ?? {}).length ? input : x.input } : x))
                : [...b, { k: "tool", id: ev.id, name: ev.name, input }]));
              if (/artifact_create$/.test(ev.name) && typeof input?.code === "string" && input.code.length > 40 && !liveOpened.has(ev.id) && get().active === "thread:" + threadId) {
                liveOpened.add(ev.id);
                const d = get().dock;
                set({ dock: { ...d, open: true, artifact: `live:${threadId}:${ev.id}`, width: Math.min(900, Math.max(d.width, Math.round(window.innerWidth * 0.46))) } });
              }
              break;
            }
            case "tool_progress":
              blocks((b) => b.map((x) => (x.k === "tool" && x.id === ev.id ? { ...x, progress: [...(x.progress ?? []), ev.text] } : x)));
              break;
            case "tool_result": {
              blocks((b) => b.map((x) => (x.k === "tool" && x.id === ev.id ? { ...x, done: true, ok: ev.ok, output: ev.output } : x)));
              const tool = get().threads[threadId]?.turns.flatMap((t) => (t.role === "assistant" ? t.blocks : [])).find((x) => x.k === "tool" && x.id === ev.id);
              if (tool?.k !== "tool") break;
              if (/web_search|WebSearch/i.test(tool.name)) parseSearch(ev.output).flatMap((p) => p.results).forEach((c) => set((s) => ({ citations: { ...s.citations, [c.url]: c } })));
              const file = tool.input.file_path as string | undefined;
              if (file && /^(Edit|Write|MultiEdit)$/.test(tool.name) && ev.ok) {
                get().wave("file:" + file);
                if (get().prefs.autoDock && get().active === "thread:" + threadId) get().previewFile(file, !get().dock.open || get().dock.tab !== "files");
              }
              // A dev server or build just came up: open the preview beside the chat.
              if (tool.name === "Bash" && ev.ok && get().prefs.autoDock && /localhost:\d+|built in|ready in/i.test(ev.output ?? "")) { const url = (ev.output ?? "").match(/https?:\/\/(?:localhost|127\.0\.0\.1):\d+[^\s"'\x1b]*/)?.[0]; if (url) { set((s) => ({ dock: { ...s.dock, urls: { ...(s.dock.urls ?? {}), [threadId]: url } } })); get().openDock("browser", true); } }
              break;
            }
            case "done":
            case "error": {
              const ok = ev.type === "done" && ev.ok !== false;
              patchTurn(threadId, turnId, (t) => ({
                status: ok ? "done" : "error",
                blocks: ev.type === "error" ? [...t.blocks, { k: "error", text: ev.message }] : t.blocks,
                meta: { ...t.meta, ...(ev.type === "done" ? { durationMs: ev.durationMs, tokens: (ev.usage?.output_tokens ?? 0) + (ev.usage?.input_tokens ?? 0) } : {}) },
              }));
              const stopped = ev.type === "error" && ev.message === "Stopped";
              const urgent = interrupting.delete(threadId);
              patchThread(threadId, (t) => ({ status: ok ? "done" : stopped ? "idle" : "needs", queuePaused: stopped && !urgent && (t.queue?.length ?? 0) > 0 ? true : t.queuePaused }));
              if (ok || urgent) setTimeout(() => drainQueue(threadId), urgent ? 120 : 600);
              // Auto-compact once the live context passes ~70% of the model's window.
              if (ok && get().prefs.autoCompact !== false) {
                const th0 = get().threads[threadId];
                if (th0 && th0.compact?.status !== "running" && contextTokens(th0) > windowOf(modelOf(th0.turns[th0.turns.length - 1]?.role === "assistant" ? (th0.turns[th0.turns.length - 1] as AiTurn).model : th0.model).provider) * ((get().prefs.compactAt ?? 70) / 100)) setTimeout(() => get().compactThread(threadId, true), 400);
              }
              const th = get().threads[threadId];
              if (!stopped) notify(ok ? "Agent finished" : "Agent needs you", th.title, ok ? "ok" : "error", { kind: "thread", ref: threadId }, MODELS.find((m) => m.id === th.model)?.brand);
              set((s) => ({ questions: s.questions.filter((q) => q.runId !== runId) }));
              routes.delete(runId);
              break;
            }
          }
        },
      };
    },
    {
      name: "zero-code",
      version: 7,
      storage: lazyStorage,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<S>;
        // Runs can't survive a restart: anything that was running is now idle.
        const threads = p.threads ? Object.fromEntries(Object.entries(p.threads).map(([k, t]) => [k, { ...t, status: t.status === "running" ? "idle" : t.status, turns: t.turns.map((x) => (x.role === "assistant" && x.status === "running" ? { ...x, status: "error" as const, blocks: [...x.blocks, { k: "error" as const, text: "Interrupted when Zero closed." }] } : x)) }])) : current.threads;
        const projects = isDesktop ? (p.projects ?? []).filter((x) => !x.path.startsWith("~")).map((x) => (x.env === "cloud" ? { ...x, env: "local" as const } : x)) : p.projects ?? current.projects;
        const projectId = projects.some((x) => x.id === p.projectId) ? p.projectId! : projects[0]?.id ?? "";
        const realThreads = isDesktop ? Object.fromEntries(Object.entries(threads).filter(([, t]) => t.projectId === CHAT_PID || t.projectId?.startsWith("__bot:") || projects.some((x) => x.id === t.projectId))) : threads;
        return { ...current, ...p, projects, projectId, threads: realThreads, prefs: { ...current.prefs, ...(p.prefs ?? {}) }, appearance: { ...current.appearance, ...(p.appearance ?? {}) }, keybinds: { ...current.keybinds, ...(p.keybinds ?? {}) } };
      },
      migrate: () => ({}) as never,
      partialize: (s) => ({ mode: s.mode, artifacts: s.artifacts, entities: Object.fromEntries(Object.entries(s.entities).filter(([, e]) => e.status === "done").sort((a, b) => b[1].at - a[1].at).slice(0, 60)), ...(isDesktop ? { threads: trimThreads(s.threads), docs: s.docs, research: s.research } : {}), keybinds: s.keybinds, projects: s.projects, projectId: s.projectId, appearance: s.appearance, prefs: s.prefs, model: s.model, effort: s.effort, rules: s.rules, side: s.side, dock: { ...s.dock, flash: 0, files: [], file: undefined, artifact: undefined, urls: Object.fromEntries(Object.entries(s.dock.urls ?? {}).filter(([k]) => s.threads[k])) } }),
    },
  ),
);

// Streams arrive a few characters at a time. Apply them once per frame, merging consecutive
// text and thinking deltas, so the UI re-renders ~60x a second at most instead of per token.
let evQueue: [string, AgentEvent][] = [];
let evFlush = 0;
const flushEvents = () => {
  evFlush = 0;
  const q = evQueue; evQueue = [];
  const merged: [string, AgentEvent][] = [];
  for (const [id, ev] of q) {
    const prev = merged[merged.length - 1];
    if (prev && prev[0] === id && (ev.type === "text" || ev.type === "thinking") && prev[1].type === ev.type) prev[1] = { ...prev[1], delta: (prev[1] as { delta: string }).delta + ev.delta } as AgentEvent;
    else merged.push([id, ev]);
  }
  for (const [id, ev] of merged) useStore.getState().onEvent(id, ev);
};
agentApi.onEvent((runId, ev) => {
  evQueue.push([runId, ev]);
  if (ev.type !== "text" && ev.type !== "thinking") { if (evFlush) cancelAnimationFrame(evFlush); flushEvents(); return; }
  if (!evFlush) evFlush = requestAnimationFrame(flushEvents);
});
questionApi.onQuestion((q) => {
  const s = useStore.getState();
  useStore.setState({ questions: [...s.questions, q] });
  const route = routes.get(q.runId);
  const tab = route?.kind === "thread" ? { kind: "thread" as const, ref: route.threadId } : undefined;
  if (s.prefs.sounds) sound("ask");
  if (tab && route?.kind === "thread") useStore.setState((st) => ({ threads: { ...st.threads, [route.threadId]: { ...st.threads[route.threadId], status: "needs" } } }));
  if (!tab || s.active !== `thread:${tab.ref}`) s.toast({ title: "Question from your agent", body: q.question, tone: "ask", tab });
  if (s.prefs.notifications) sysApi.notify("Your agent has a question", q.question);
});
questionApi.onMessage((m) => useStore.setState((s) => ({ messages: [...s.messages.slice(-50), m] })));
questionApi.onMemory((m) => useStore.setState((s) => ({ memories: [m, ...s.memories] })));

export const routeOf = (runId: string) => routes.get(runId);
// This module holds a store: hot-swapping it would leave parts of the UI on the old copy, so edits reload the window.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());

export const modelOf = (id: string) => (id === "auto" ? AUTO : MODELS.find((m) => m.id === id) ?? MODELS[0]);

const toolHints = (t: Tools) => [
  ...(t.computer ? ["The user switched on computer use for this task: use the mcp__zero__computer tool (start with a screenshot) for anything on their desktop."] : []),
  ...(t.browser ? ["The user switched on the browser for this task: use the mcp__zero__browser tool and let them watch in the side panel."] : []),
  ...(t.research ? ["The user switched on web search for this task: research with mcp__zero__web_search (several queries at once) and cite sources."] : []),
];
const permOpts = (pp?: PermPrefs) => { const x = pp ?? DEFAULT_PERMS; return { perm: x.mode, allow: cliAllow(x), allowBrowser: x.browser, allowComputer: x.computer }; };
const liveOpened = new Set<string>();
const sepOf = (p: string) => (p.includes("\\") ? "\\" : "/");
/** A free path for a doc's .md in `dir`: its title as the name, numbered if a different file already has it. */
async function docFileIn(dir: string | undefined, title: string): Promise<string | undefined> {
  if (!dir || dir.startsWith("~")) return undefined;
  await fsApi.allow(dir).catch(() => false);
  const sep = sepOf(dir);
  const base = (title || "Untitled").replace(/[<>:"/\\|?*\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 80) || "Untitled";
  for (let n = 1; n < 50; n++) {
    const path = `${dir}${sep}${base}${n > 1 ? ` (${n})` : ""}.md`;
    const taken = await fsApi.read(path).then(() => true, () => false);
    if (!taken) return path;
  }
  return `${dir}${sep}${base} ${Date.now()}.md`;
}


/** Things agents make open beside the conversation when you are in one, otherwise as a tab. */
const showArtifact = (ref: string, tab: Omit<Tab, "id">) => {
  if (ref.startsWith("artifact:")) { openArtifact(ref.slice(9)); return; }
  const st = useStore.getState();
  const cur = st.tabs.find((t) => t.id === st.active);
  if (cur?.kind === "thread" || cur?.kind === "agent") st.previewFile(ref, true);
  else st.open(tab);
};

native?.onRequest(async (r) => {
  const st = useStore.getState();
  const runToThread = (runId: string) => { const route = routeOf(runId); return route?.kind === "thread" ? route.threadId : undefined; };
  const summary = (id: string) => {
    const t = useStore.getState().threads[id];
    if (!t) return { id, error: "not found" };
    const last = [...t.turns].reverse().find((x) => x.role === "assistant") as AiTurn | undefined;
    const text = last ? last.blocks.filter((b) => b.k === "text").map((b) => (b as { text: string }).text).join("").slice(-1200) : "";
    return { id, title: t.title, status: t.status, model: t.model, latest: text };
  };
  let result: unknown = { error: "unknown request" };
  if (r.type === "spawn") {
    const parent = runToThread(String(r.payload.parentRun));
    if (!parent) result = { error: "parent session not found" };
    else result = { id: st.spawnChild(parent, { title: String(r.payload.title), prompt: String(r.payload.prompt), agent: r.payload.agent as string | undefined, model: r.payload.model as string | undefined, by: st.threads[parent]?.title }) };
  } else if (r.type === "status") {
    if (r.payload.id) result = summary(String(r.payload.id));
    else result = Object.values(st.threads).filter((t) => st.projects.find((p) => p.id === t.projectId)?.path === r.payload.project && (t.status === "running" || t.status === "needs" || Date.now() - t.updated < 3.6e6)).map((t) => summary(t.id));
  } else if (r.type === "wake") result = st.wakeThread(String(r.payload.id), String(r.payload.message), String(r.payload.from ?? ""));
  else if (r.type === "stop") { st.stop(String(r.payload.id)); result = { ok: true }; }
  else if (r.type === "approve") {
    const pl = r.payload as { runId: string; tool_name: string; input: Record<string, unknown>; kind: "tool" | "browser" | "computer" };
    result = await requestApproval({ runId: pl.runId, tool: pl.tool_name, input: pl.input ?? {}, kind: pl.kind });
  } else if (r.type === "doc_create") {
    const pl = r.payload as { runId: string; project: string; title: string; markdown: string };
    const id = uid("d");
    const proj = st.projects.find((p) => p.path === pl.project)?.id ?? st.projectId;
    const tid = runToThread(pl.runId);
    const file = await docFileIn(tid ? st.threads[tid]?.cwd ?? pl.project : pl.project, pl.title);
    useStore.setState((s) => ({ docs: { ...s.docs, [id]: { id, projectId: proj, title: pl.title, body: pl.markdown, status: "idle", file } } }));
    showArtifact("doc:" + id, { kind: "doc", ref: id });
    st.wave("doc:" + id);
    result = { id, title: pl.title, chars: pl.markdown.length, ...(file ? { file } : {}) };
  } else if (r.type === "doc_update") {
    const pl = r.payload as { id: string; markdown: string; mode: "replace" | "append"; title?: string };
    const d = st.docs[pl.id];
    if (!d) result = { error: "No document with that id. Call doc_list." };
    else {
      useStore.setState((s) => ({ docs: { ...s.docs, [pl.id]: { ...d, title: pl.title ?? d.title, body: pl.mode === "append" ? d.body.trimEnd() + "\n\n" + pl.markdown : pl.markdown } } }));
      st.wave("doc:" + pl.id);
      result = { id: pl.id, ok: true };
    }
  } else if (r.type === "doc_list") {
    const proj = st.projects.find((p) => p.path === r.payload.project)?.id ?? st.projectId;
    result = Object.values(st.docs).filter((d) => d.projectId === proj).map((d) => ({ id: d.id, title: d.title, markdown: d.body.slice(0, 1500) }));
  } else if (r.type === "open_file") {
    const path = String(r.payload.path);
    await fsApi.allow(path.slice(0, path.lastIndexOf(sepOf(path)))).catch(() => false);
    showArtifact(path, { kind: "file", ref: path });
    st.wave("file:" + path);
    result = { ok: true };
  } else if (r.type === "browser_show") {
    const tab = st.tabs.find((t) => t.id === st.active);
    const route = routeOf(String(r.payload.runId ?? ""));
    if (route?.kind === "thread" && tab?.ref !== route.threadId) st.open({ kind: "thread", ref: route.threadId });
    else if (tab?.kind !== "thread" && tab?.kind !== "agent") { const t = Object.values(st.threads).sort((a, b) => b.updated - a.updated)[0]; if (t) st.open({ kind: "thread", ref: t.id }); }
    st.openDock("browser", true);
    result = { ok: true };
  } else if (r.type === "artifact") {
    const route = routeOf(String(r.payload.runId ?? ""));
    const out = handleArtifactRequest({ ...(r.payload as Parameters<typeof handleArtifactRequest>[0]), runThread: route?.kind === "thread" ? route.threadId : undefined });
    const made = (r.payload.op === "create" || r.payload.op === "update") && (out as { id?: string }).id;
    if (made) showArtifact("artifact:" + (out as { id: string }).id, { kind: "artifacts", ref: "" });
    // Render it once off screen and hand any crash back to the agent, so it fixes its own mistakes.
    if (made) { const a = useStore.getState().artifacts[(out as { id: string }).id]; const err = a ? await checkArtifact(a.kind, a.versions[a.versions.length - 1].code) : null; result = err ? { ...(out as object), renderError: err, fix: /^It renders, but/.test(err) ? "Fix these layout problems (check the phone layout especially), then call artifact_update with the complete corrected code." : "The artifact crashed when Zero rendered it. Read the error, fix the cause and call artifact_update with the complete corrected code." } : { ...(out as object), rendered: "ok, no errors" }; }
    else result = out;
  } else if (r.type === "skills") {
    const p = r.payload as { op: string; name?: string; on?: boolean };
    if (p.op === "toggle" && p.name) { const off = st.prefs.skillsOff ?? []; st.setPrefs({ skillsOff: p.on ? off.filter((x) => x !== p.name) : [...new Set([...off, p.name])] }); }
    window.dispatchEvent(new Event("zero:skills"));
    result = { ok: true };
  } else if (r.type === "mods") {
    result = handleModRequest(r.payload as Parameters<typeof handleModRequest>[0]);
  } else if (r.type === "app") {
    const p = r.payload as { op: string; app: { id: string; name: string; path: string; url?: string; status?: string; kind?: string } };
    const route = routeOf(String((r.payload as { runId?: string }).runId ?? ""));
    upsertApp({ ...p.app, threadId: route?.kind === "thread" ? route.threadId : undefined });
    if (p.app.status === "running") openArtifact(p.app.id);
    result = { ok: true };
  } else if (r.type === "server_started") {
    // A dev server the agent started: show it in this thread's Preview.
    const route = routeOf(String(r.payload.runId ?? ""));
    const tid = route?.kind === "thread" ? route.threadId : st.active.startsWith("thread:") ? st.active.slice(7) : "";
    if (tid) { st.set({ dock: { ...st.dock, urls: { ...(st.dock.urls ?? {}), [tid]: String(r.payload.url) } } }); if (st.prefs.autoDock && st.active === "thread:" + tid) st.openDock("browser", true); }
    result = { ok: true };
  } else if (r.type === "browser_device") {
    const d = String(r.payload.device ?? "desktop");
    st.set({ dock: { ...st.dock, device: d } });
    st.openDock("browser");
    await new Promise((res) => setTimeout(res, 900));
    result = { ok: true, device: d };
  } else if (r.type === "browser_captcha") {
    st.openDock("browser", true);
    st.toast({ title: "A site wants a human check", body: "Complete it in the browser panel; the agent continues after you reply.", tone: "ask" });
    if (st.prefs.notifications) sysApi.notify("A site wants a human check", "Complete it in Zero's browser panel.");
    result = { ok: true };
  } else if (r.type === "bot_activity") {
    onBotActivity(r.payload as Parameters<typeof onBotActivity>[0]);
    result = { ok: true };
  } else if (r.type === "bots") {
    result = handleBotRequest(r.payload as Parameters<typeof handleBotRequest>[0], routeOf(String(r.payload.runId ?? "")));
  } else if (r.type === "computer_frame") {
    const route = routeOf(String(r.payload.runId ?? ""));
    const tid = route?.kind === "thread" ? route.threadId : undefined;
    const first = useAgentComputer.getState().live?.runId !== r.payload.runId;
    onComputerFrame(r.payload as Parameters<typeof onComputerFrame>[0], tid);
    if (first && tid && st.prefs.autoDock && st.active === "thread:" + tid) st.set({ dock: { ...st.dock, open: true, tab: "computer", artifact: undefined } });
    result = { ok: true };
  } else if (r.type === "tool_image") {
    // A screenshot from a step: under that step, or (shared) as its own image in the reply.
    const p = r.payload as { runId: string; tool?: string; url: string; share?: boolean; caption?: string; action?: string; intent?: string; cursor?: Shot["cursor"] };
    const route = routeOf(String(p.runId ?? ""));
    if (route?.kind === "thread") {
      const th = st.threads[route.threadId];
      const turn = th?.turns.find((x) => x.id === route.turnId);
      if (th && turn && turn.role === "assistant") {
        let blocks: Block[];
        if (p.share) blocks = [...turn.blocks, { k: "shot", url: p.url, caption: p.caption }];
        else {
          const want = String(p.tool ?? "");
          let i = turn.blocks.length - 1;
          while (i >= 0 && !(turn.blocks[i].k === "tool" && (turn.blocks[i] as { name: string }).name.replace(/^mcp__\w+?__/, "").endsWith(want))) i--;
          blocks = i < 0 ? turn.blocks : turn.blocks.map((b, j) => (j === i && b.k === "tool" ? { ...b, shots: [...(b.shots ?? []), { url: p.url, action: p.action, intent: p.intent, cursor: p.cursor, at: Date.now() }].slice(-3) } : b));
        }
        st.set({ threads: { ...st.threads, [th.id]: { ...th, turns: th.turns.map((x) => (x.id === turn.id ? { ...turn, blocks } : x)) } } });
      }
    }
    result = { ok: true };
  } else if (r.type === "computer_active") {
    window.dispatchEvent(new CustomEvent("zero:computer-active", { detail: r.payload }));
    result = { ok: true };
  }
  native?.respond(r.id, result);
});

// Tell the desktop shell which sign-in method each agent uses.
if (isDesktop) Object.entries(useStore.getState().prefs.authMethods ?? {}).forEach(([id, m]) => keysApi.setMethod(id, m));

// Dev-only handle for automated checks.
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__zeroStore = useStore;

/* A whole-store hook for chrome (sidebar, tabs, dock, composer) that ignores streaming message
   content: it re-renders when a thread is added, renamed, changes status or gains a turn, not
   for every token. Views that show message text keep using useStore directly. */
const sigCache = new WeakMap<object, string>();
const threadSig = (ts: Record<string, Thread>) => {
  let v = sigCache.get(ts);
  if (v === undefined) {
    v = Object.values(ts).map((t) => `${t.id}|${t.status}|${t.title}|${t.pinned ? 1 : 0}|${t.tags.join(",")}|${t.column ?? ""}|${t.branch ?? ""}|${t.projectId}|${t.parentId ?? ""}|${t.cwd ?? ""}|${t.model}|${t.queue?.length ?? 0}|${t.queuePaused ? 1 : 0}|${t.turns.length}|${t.sessionId ?? ""}`).join("\n");
    sigCache.set(ts, v);
  }
  return v;
};
export function useCoarse(): S {
  const ref = useRef<S>(useStore.getState());
  return useSyncExternalStore(useStore.subscribe, () => {
    const n = useStore.getState();
    const p = ref.current;
    if (p === n) return p;
    for (const k of Object.keys(n) as (keyof S)[]) {
      if (k === "threads") { if (p.threads !== n.threads && threadSig(p.threads) !== threadSig(n.threads)) { ref.current = n; return n; } continue; }
      if (!Object.is(p[k], n[k])) { ref.current = n; return n; }
    }
    return p;
  });
}

// Keep the sound player in step with the setting.
soundState.on = useStore.getState().prefs.sounds;
useStore.subscribe((s) => { soundState.on = s.prefs.sounds; });

// Entity links in replies open their page beside the conversation.
window.addEventListener("zero:entity", (e) => { const d = (e as CustomEvent<{ name: string; context: string }>).detail; useStore.getState().openEntity(d.name, d.context); });

/* Docs with a file stay mirrored to disk: agent updates, your edits and Ask Zero all land in the .md a moment later. */
const docTimers = new Map<string, number>();
const docText = (d: Doc) => (/^\s*# /.test(d.body) || !d.title.trim() ? d.body : `# ${d.title.trim()}\n\n${d.body}`).trimEnd() + "\n";
useStore.subscribe((s, prev) => {
  if (s.docs === prev.docs) return;
  for (const d of Object.values(s.docs)) {
    const was = prev.docs[d.id];
    if (!d.file || d.status === "writing" || (was && was.body === d.body && was.title === d.title && was.file === d.file && was.status === d.status)) continue;
    clearTimeout(docTimers.get(d.id));
    docTimers.set(d.id, window.setTimeout(() => {
      docTimers.delete(d.id);
      const cur = useStore.getState().docs[d.id];
      if (cur?.file) fsApi.write(cur.file, docText(cur)).catch((e) => console.warn("doc save:", e));
    }, was ? 400 : 0));
  }
});
// Docs made before they were kept on disk: give each one a file in the folder of the chat that made it.
const backfillDocs = async () => {
  const st = useStore.getState();
  const loose = Object.values(st.docs).filter((d) => !d.file && d.body.trim());
  if (!loose.length) return;
  const chats = Object.values(st.threads).filter((t) => t.cwd).map((t) => ({ cwd: t.cwd!, json: JSON.stringify(t.turns) }));
  for (const d of loose) {
    const from = chats.find((c) => c.json.includes(d.id));
    if (!from) continue;
    const file = await docFileIn(from.cwd, d.title);
    if (file) useStore.setState((s) => ({ docs: { ...s.docs, [d.id]: { ...s.docs[d.id], file } } }));
  }
};
if (isDesktop) { if (useStore.persist.hasHydrated()) setTimeout(backfillDocs, 1500); else useStore.persist.onFinishHydration(() => setTimeout(backfillDocs, 1500)); }
