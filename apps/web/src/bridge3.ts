/* GitHub, multi-session git, SSH devices and deploy sign-in, through the desktop app. */
import { native } from "./bridge";

export type GhUser = { login: string; name?: string; avatar: string; url: string };
export type GhStatus = { installed: boolean; version?: string; signedIn?: boolean; user?: GhUser; scopes?: string };
export type GhRepo = { name: string; nameWithOwner: string; description?: string; isPrivate: boolean; updatedAt: string; url: string; primaryLanguage?: { name: string } | null; stargazerCount: number };
export type GhCheck = { name?: string; context?: string; status?: string; conclusion?: string; state?: string };
export type GhPr = { number: number; title: string; state: string; isDraft: boolean; headRefName: string; baseRefName: string; author: { login: string }; url: string; updatedAt: string; reviewDecision?: string; statusCheckRollup?: GhCheck[]; additions: number; deletions: number };
export type GhIssue = { number: number; title: string; state: string; labels: { name: string; color: string }[]; author: { login: string }; url: string; updatedAt: string };
export type GhRun = { databaseId: number; displayTitle: string; status: string; conclusion: string; headBranch: string; event: string; url: string; createdAt: string; workflowName: string };
export type GhRepoView = { name: string; nameWithOwner: string; description?: string; url: string; defaultBranchRef?: { name: string }; isPrivate: boolean; stargazerCount: number; forkCount: number; openGraphImageUrl?: string; owner: { login: string } };
export type GraphCommit = { hash: string; parents: string[]; refs: string[]; head: boolean; subject: string; author: string; when: string };
export type Worktree = { path: string; head: string; branch?: string; detached: boolean };
export type SshHost = { host: string; source: string };
export type DeployState = Record<"cloudflare" | "vercel", { installed: boolean; signedIn: boolean; account: string | null }>;

type N = {
  github: {
    status: () => Promise<GhStatus>; login: () => Promise<boolean>; cancel: () => Promise<void>; logout: () => Promise<void>; setupGit: () => Promise<void>;
    repos: () => Promise<GhRepo[]>; clone: (repo: string) => Promise<{ path: string; name: string } | null>;
    repoView: (cwd: string) => Promise<GhRepoView>; prs: (cwd: string, state?: string) => Promise<GhPr[]>; issues: (cwd: string) => Promise<GhIssue[]>; runs: (cwd: string) => Promise<GhRun[]>;
    prCreate: (cwd: string, o: { title: string; body: string; base?: string; head: string; draft?: boolean }) => Promise<string>;
    prMerge: (cwd: string, n: number, method?: string) => Promise<void>; prCheckout: (cwd: string, n: number) => Promise<void>; createRepo: (cwd: string, name: string, priv: boolean) => Promise<void>;
    onEvent: (cb: (ev: { type: "code" | "done" | "error"; code?: string; url?: string; message?: string }) => void) => () => void;
  };
  git: {
    graph: (cwd: string) => Promise<GraphCommit[]>; worktrees: (cwd: string) => Promise<Worktree[]>; compare: (cwd: string, b: string, base: string) => Promise<{ ahead: number; behind: number; stat: string }>;
    merge: (cwd: string, b: string) => Promise<string>; deleteBranch: (cwd: string, b: string, force?: boolean) => Promise<string>; removeWorktree: (cwd: string, dir: string) => Promise<string>;
    fetch: (cwd: string) => Promise<string>; pull: (cwd: string) => Promise<string>; defaultBranch: (cwd: string) => Promise<string>; worktree: (cwd: string, b: string) => Promise<string>;
    identity: () => Promise<{ name: string; email: string }>; setIdentity: (n: string, e: string) => Promise<{ name: string; email: string }>;
  };
  ssh: { hosts: () => Promise<{ hosts: SshHost[]; keys: string[] }>; test: (h: string) => Promise<{ ok: boolean; info?: string; error?: string }> };
  deploy: { status: () => Promise<DeployState>; login: (id: string) => Promise<boolean>; onEvent: (cb: (ev: { id: string; type: string }) => void) => () => void };
};
const z = native as unknown as N;

export const githubApi = {
  status: (): Promise<GhStatus> => z.github.status(),
  login: () => z.github.login(),
  cancel: () => z.github.cancel(),
  logout: () => z.github.logout(),
  setupGit: () => z.github.setupGit(),
  repos: (): Promise<GhRepo[]> => z.github.repos(),
  clone: (repo: string) => z.github.clone(repo),
  repoView: (cwd: string): Promise<GhRepoView | null> => z.github.repoView(cwd).catch(() => null),
  prs: (cwd: string, state = "open"): Promise<GhPr[]> => z.github.prs(cwd, state).catch(() => []),
  issues: (cwd: string): Promise<GhIssue[]> => z.github.issues(cwd).catch(() => []),
  runs: (cwd: string): Promise<GhRun[]> => z.github.runs(cwd).catch(() => []),
  prCreate: (cwd: string, o: { title: string; body: string; base?: string; head: string; draft?: boolean }) => z.github.prCreate(cwd, o),
  prMerge: (cwd: string, n: number) => z.github.prMerge(cwd, n),
  prCheckout: (cwd: string, n: number) => z.github.prCheckout(cwd, n),
  createRepo: (cwd: string, name: string, priv: boolean) => z.github.createRepo(cwd, name, priv),
  onEvent: (cb: Parameters<N["github"]["onEvent"]>[0]) => z.github.onEvent(cb),
};

export const gitX = {
  graph: (cwd: string) => z.git.graph(cwd).catch(() => [] as GraphCommit[]),
  worktrees: (cwd: string): Promise<Worktree[]> => z.git.worktrees(cwd).catch(() => []),
  compare: (cwd: string, b: string, base: string) => z.git.compare(cwd, b, base).catch(() => ({ ahead: 0, behind: 0, stat: "" })),
  merge: (cwd: string, b: string) => z.git.merge(cwd, b),
  deleteBranch: (cwd: string, b: string, force?: boolean) => z.git.deleteBranch(cwd, b, force),
  removeWorktree: (cwd: string, dir: string) => z.git.removeWorktree(cwd, dir),
  fetch: (cwd: string) => z.git.fetch(cwd),
  pull: (cwd: string) => z.git.pull(cwd),
  defaultBranch: (cwd: string) => z.git.defaultBranch(cwd).catch(() => "main"),
  worktree: (cwd: string, b: string) => z.git.worktree(cwd, b),
  identity: () => z.git.identity(),
  setIdentity: (n: string, e: string) => z.git.setIdentity(n, e),
};

export const sshApi = {
  hosts: () => z.ssh.hosts(),
  test: (h: string) => z.ssh.test(h),
};
export const deployApi = {
  status: (): Promise<DeployState> => z.deploy.status(),
  login: (id: string) => z.deploy.login(id),
  onEvent: (cb: (ev: { id: string; type: string }) => void) => z.deploy.onEvent(cb),
};
