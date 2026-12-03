/* Terminal, sign-in, file search and git remote, through the desktop app. */
import { native, type TermEvent, type AuthState, type FileHit, type GitRemote } from "./bridge";

const z = native!;

export const termApi = {
  run: (id: string, cwd: string, cmd: string) => z.term.run(id, cwd, cmd),
  kill: (id: string) => z.term.kill(id),
  onEvent: (cb: (ev: TermEvent) => void) => z.term.onEvent(cb),
};

export const authApi = {
  status: (id: string): Promise<AuthState> => z.agents.auth(id),
  login: (id: string) => z.agents.login(id),
  install: (id: string, runId: string) => z.agents.install(id, runId),
};

export const searchFiles = (root: string, q: string, limit = 40): Promise<FileHit[]> => z.fs.search(root, q, limit);

export const gitRemote = (cwd: string): Promise<GitRemote> => z.git.remote(cwd);
