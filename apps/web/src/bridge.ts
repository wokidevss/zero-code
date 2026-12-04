/* The renderer's only door to the machine: everything goes through Electron's preload (window.zero).
   Zero runs as a desktop app; in a plain browser main.tsx shows the download page instead. */

export type Entry = { name: string; path: string; dir: boolean };
export type AgentInfo = { id: string; name: string; installed: boolean; version: string | null; path?: string | null; models?: { slug: string; name: string; note: string }[] };
export type AgentEvent =
  | { type: "session"; sessionId: string }
  | { type: "text"; delta: string }
  | { type: "thinking"; delta: string }
  | { type: "tool"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_progress"; id: string; text: string }
  | { type: "tool_result"; id: string; ok: boolean; output?: string }
  | { type: "done"; ok?: boolean; durationMs?: number; costUsd?: number; usage?: { output_tokens?: number; input_tokens?: number } }
  | { type: "error"; message: string; code?: string };
export type RunOpts = { userName?: string; accountDir?: string; perm?: "ask" | "edits" | "all"; allow?: string[]; allowBrowser?: boolean; allowComputer?: boolean; ssh?: { host: string; path: string }; agent: string; prompt: string; cwd: string; model?: string; effort?: string; mode?: string; sessionId?: string; rules?: string[]; title?: string; projectRoot?: string; tools?: boolean; botId?: string };
export type Question = { id: string; runId: string; question: string; options: string[]; multi?: boolean };
export type SessionMsg = { from: string; fromTitle: string; to: string; text: string; at: number };
export type Memory = { id: string; text: string; scope: "project" | "global"; project?: string; source?: string; at: number };
export type SearchResult = { query: string; results: { title: string; url: string; host: string; snippet: string }[]; error?: string };
export type GitFile = { path: string; code: "M" | "A" | "D"; add: number; del: number };
export type GitStatus = { repo: boolean; branch?: string; upstream?: string | null; ahead?: number; behind?: number; files?: GitFile[] };
export type Branch = { name: string; current: boolean; when: string };
export type Commit = { hash: string; subject: string; author: string; when: string };
export type LoginEvent = { id: string; type: "url" | "prompt" | "done" | "error"; url?: string; message?: string };
export type TermEvent = { id: string; type: "data" | "exit"; text?: string; code?: number };
export type FileHit = { path: string; rel: string; name: string };
export type AuthState = { signedIn: boolean; method?: string | null; account?: string | null };
export type UpdateState = { status: "idle" | "checking" | "available" | "downloading" | "ready" | "latest"; current: string; version?: string; notes?: string; url?: string; percent?: number; manual?: boolean; error?: string; checkedAt?: number };
export type GitRemote = { repo: boolean; url?: string | null; web?: string | null; branch?: string };

type Native = {
  platform: string;
  setTheme: (t: string, color?: string) => void;
  setPrefs: (p: Record<string, unknown>) => void;
  notify: (title: string, body: string) => void;
  openExternal: (u: string) => void;
  update?: { state: () => Promise<UpdateState>; check: () => Promise<UpdateState>; download: () => Promise<UpdateState>; install: () => Promise<void>; open: () => Promise<void>; onState: (cb: (s: UpdateState) => void) => () => void };
  web: { search: (q: string[]) => Promise<SearchResult[]> };
  keys: { set: (id: string, key: string) => Promise<Record<string, { last4: string; at: number }>>; status: () => Promise<Record<string, { last4: string; at: number }>> };
  setAuthMethod: (id: string, method: string) => Promise<boolean>;
  login: { start: (id: string, accountDir?: string) => Promise<boolean>; code: (id: string, code: string) => Promise<boolean>; cancel: (id: string) => Promise<void>; onEvent: (cb: (ev: LoginEvent) => void) => () => void };
  genImage: (prompt: string) => Promise<string>;
  onRequest: (cb: (r: { id: string; type: string; payload: Record<string, unknown> }) => void) => () => void;
  respond: (id: string, result: unknown) => Promise<void>;
  term: { run: (id: string, cwd: string, cmd: string) => Promise<boolean>; kill: (id: string) => Promise<void>; onEvent: (cb: (ev: TermEvent) => void) => () => void };
  memory: { list: () => Promise<Memory[]>; add: (m: Partial<Memory>) => Promise<Memory>; remove: (id: string) => Promise<void>; update: (id: string, text: string) => Promise<void> };
  git: {
    status: (cwd: string) => Promise<GitStatus>; remote: (cwd: string) => Promise<GitRemote>; branches: (cwd: string) => Promise<Branch[]>; diff: (cwd: string, f: string) => Promise<string>;
    log: (cwd: string) => Promise<Commit[]>; commit: (cwd: string, msg: string, files?: string[]) => Promise<GitStatus>;
    checkout: (cwd: string, b: string, create?: boolean) => Promise<GitStatus>; push: (cwd: string) => Promise<string>;
    init: (cwd: string) => Promise<GitStatus>; worktree: (cwd: string, b: string) => Promise<string>;
  };
  fs: {
    pick: () => Promise<{ path: string; name: string } | null>;
    pickFiles: () => Promise<{ path: string; name: string; size?: number }[]>;
    allowFile: (f: string) => Promise<boolean>; stat: (f: string) => Promise<{ size: number; mtime: number; dir: boolean }>;
    watch: (f: string) => Promise<boolean>; unwatch: (f: string) => Promise<boolean>; onChanged: (cb: (f: string) => void) => () => void; pathFor: (file: File) => string;
    search: (root: string, q: string, limit?: number) => Promise<FileHit[]>;
    rename: (from: string, to: string) => Promise<boolean>;
    delete: (p: string) => Promise<boolean>;
    mkdir: (p: string) => Promise<boolean>;
    reveal: (p: string) => Promise<boolean>;
    url: (file: string) => Promise<string>;
    allow: (root: string) => Promise<boolean>;
    list: (dir: string) => Promise<Entry[]>;
    read: (file: string) => Promise<{ text?: string; tooLarge?: boolean; dir?: boolean; size: number }>;
    write: (file: string, text: string) => Promise<boolean>;
  };
  agents: {
    detect: () => Promise<AgentInfo[]>;
    auth: (id: string) => Promise<AuthState>;
    login: (id: string) => Promise<boolean>;
    install: (id: string, runId: string) => Promise<boolean>;
    run: (o: RunOpts) => Promise<string>;
    stop: (id: string) => Promise<void>;
    onEvent: (cb: (runId: string, ev: AgentEvent) => void) => () => void;
    answer: (id: string, text: string) => Promise<void>;
    onQuestion: (cb: (q: Question) => void) => () => void;
    onMessage: (cb: (m: SessionMsg) => void) => () => void;
    onMemory: (cb: (m: Memory) => void) => () => void;
  };
};
declare global { interface Window { zero?: Native } }

export const native = window.zero;
export const isDesktop = Boolean(native);
/** Set whenever the app renders: main.tsx only mounts it inside the desktop app. */
const z = window.zero as Native;

export const fsApi = {
  pick: () => z.fs.pick(),
  allow: (root: string) => z.fs.allow(root),
  list: (dir: string) => z.fs.list(dir),
  read: (file: string) => z.fs.read(file),
  write: (file: string, text: string) => z.fs.write(file, text),
};

export const agentApi = {
  detect: (): Promise<AgentInfo[]> => z.agents.detect(),
  run: (o: RunOpts, _kind?: "code" | "write"): Promise<string> => z.agents.run(o),
  stop: (id: string) => z.agents.stop(id),
  onEvent: (cb: (runId: string, ev: AgentEvent) => void) => z.agents.onEvent(cb),
};

/* ---------------- system, web, memory, git, questions ---------------- */
export const sysApi = {
  notify: (title: string, body: string) => z.notify(title, body),
  setPrefs: (p: Record<string, unknown>) => z.setPrefs(p),
  pickFiles: () => z.fs.pickFiles(),
  fileUrl: async (file: string) => (/^(blob:|data:|https?:)/.test(file) ? file.split("#")[0] : z.fs.url(file)),
  open: (url: string) => z.openExternal(url),
};

export const questionApi = {
  answer: (id: string, text: string) => z.agents.answer(id, text),
  onQuestion: (cb: (q: Question) => void) => z.agents.onQuestion(cb),
  onMessage: (cb: (m: SessionMsg) => void) => z.agents.onMessage(cb),
  onMemory: (cb: (m: Memory) => void) => z.agents.onMemory(cb),
};

export const memoryApi = {
  list: () => z.memory.list(),
  add: (m: Partial<Memory>) => z.memory.add(m),
  remove: (id: string) => z.memory.remove(id),
  update: (id: string, text: string) => z.memory.update(id, text),
};

export const gitApi = {
  status: (cwd: string): Promise<GitStatus> => z.git.status(cwd),
  branches: (cwd: string): Promise<Branch[]> => z.git.branches(cwd),
  diff: (cwd: string, f: string) => z.git.diff(cwd, f),
  log: (cwd: string) => z.git.log(cwd),
  commit: (cwd: string, msg: string): Promise<GitStatus> => z.git.commit(cwd, msg),
  checkout: (cwd: string, b: string, create?: boolean): Promise<GitStatus> => z.git.checkout(cwd, b, create),
  push: (cwd: string) => z.git.push(cwd),
  init: (cwd: string) => z.git.init(cwd),
};

export const fileOps = {
  rename: (from: string, to: string) => z.fs.rename(from, to),
  remove: (p: string) => z.fs.delete(p),
  mkdir: (p: string) => z.fs.mkdir(p),
  reveal: (p: string) => z.fs.reveal(p),
};

export const keysApi = {
  set: (id: string, key: string): Promise<Record<string, { last4: string; at: number }>> => z.keys.set(id, key),
  status: (): Promise<Record<string, { last4: string; at: number }>> => z.keys.status(),
  setMethod: (id: string, method: string) => z.setAuthMethod(id, method),
};
export const genImage = (prompt: string): Promise<string | null> => z.genImage(prompt);

export const loginApi = {
  inApp: (id: string) => id === "claude" || id === "codex",
  start: (id: string, accountDir?: string) => z.login.start(id, accountDir),
  code: (id: string, code: string) => z.login.code(id, code),
  cancel: (id: string) => z.login.cancel(id),
  onEvent: (cb: (ev: LoginEvent) => void) => z.login.onEvent(cb),
};

/** Live files: watch a path, get called when it changes on disk. */
export const liveFile = (file: string, cb: () => void) => {
  if (/^(blob:|data:|https?:)/.test(file)) return () => {};
  const norm = (p: string) => p.replace(/[\\/]+/g, "/").toLowerCase();
  const full = norm(file);
  z.fs.watch(file).catch(() => {});
  const off = z.fs.onChanged((f) => { if (norm(f) === full) cb(); });
  return () => { off(); z.fs.unwatch(file).catch(() => {}); };
};
export const allowFile = (f: string) => z.fs.allowFile(f).catch(() => false);
export const pathForFile = (f: File) => z.fs.pathFor(f);
