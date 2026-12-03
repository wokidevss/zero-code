import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Cancel01Icon, FolderOpenIcon, GitBranchIcon, LinkSquare02Icon, Delete02Icon, Tick02Icon, Settings02Icon, PaintBoardIcon,
  GithubIcon, ComputerIcon, GitForkIcon, CloudIcon, ServerStack01Icon, Alert02Icon, Loading03Icon, StarIcon,
  GitPullRequestIcon, BugIcon, PlayCircleIcon, CloudUploadIcon, LockIcon, Globe02Icon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { Brand } from "../brand";
import { useStore, type Project } from "../store";
import { fsApi, sysApi, gitApi, isDesktop, fileOps } from "../bridge";
import { gitRemote } from "../bridge2";
import { githubApi, gitX, sshApi, type GhRepoView, type GhStatus, type SshHost } from "../bridge3";
import { MODELS } from "../data";
import { Select, spring } from "../ui";
import { IconPicker, ProjectGlyph } from "./IconPicker";

export const editProject = (id: string, section?: Section) => window.dispatchEvent(new CustomEvent("zero:edit-project", { detail: { id, section } }));

type Section = "general" | "appearance" | "git" | "env" | "danger";
const SECTIONS: { id: Section; label: string; i: IconData }[] = [
  { id: "general", label: "General", i: Settings02Icon },
  { id: "appearance", label: "Icon & colour", i: PaintBoardIcon },
  { id: "git", label: "Git & GitHub", i: GithubIcon },
  { id: "env", label: "Environment", i: ServerStack01Icon },
  { id: "danger", label: "Danger zone", i: Alert02Icon },
];
const errText = (e: unknown) => String(e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "").replace(/^Error: /, "");

export function ProjectEditorHost() {
  const [st, setSt] = useState<{ id: string; section?: Section } | null>(null);
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; setSt(typeof d === "string" ? { id: d } : d); };
    window.addEventListener("zero:edit-project", h); return () => window.removeEventListener("zero:edit-project", h);
  }, []);
  return <AnimatePresence>{st && <ProjectEditor key={st.id} id={st.id} initial={st.section} onClose={() => setSt(null)} />}</AnimatePresence>;
}

function ProjectEditor({ id, initial, onClose }: { id: string; initial?: Section; onClose: () => void }) {
  const s = useStore();
  const p = s.projects.find((x) => x.id === id);
  const [sec, setSec] = useState<Section>(initial ?? "general");
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  if (!p) return null;
  const set = (x: Partial<Project>) => s.patchProject(p.id, x);
  const title = SECTIONS.find((x) => x.id === sec)!.label;

  return (
    <motion.div className="scrim" onMouseDown={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="pe2" onMouseDown={(e) => e.stopPropagation()} initial={{ opacity: 0, y: -10, scale: 0.97, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.98, filter: "blur(4px)" }} transition={spring}>
        <nav className="pe2-nav">
          <div className="pe2-id">
            <ProjectGlyph icon={p.icon} name={p.name} color={p.color} size={32} />
            <div style={{ minWidth: 0 }}><div className="n trunc">{p.name || "Untitled"}</div><div className="d">Project settings</div></div>
          </div>
          {SECTIONS.map((x) => (
            <button key={x.id} className={`pe2-tab ${sec === x.id ? "on" : ""} ${x.id === "danger" ? "danger" : ""}`} onClick={() => setSec(x.id)}>
              {sec === x.id && <motion.span layoutId="pe2-tab" className="bg" transition={spring} />}
              <Icon i={x.i} size={15} />{x.label}
            </button>
          ))}
        </nav>
        <div className="pe2-main">
          <div className="pe2-top"><h2>{title}</h2><button className="ib" onClick={onClose} title="Close (Esc)"><Icon i={Cancel01Icon} size={16} /></button></div>
          <div className="pe2-scroll">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={sec} className="pe2-sec" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }}>
                {sec === "general" && <General p={p} set={set} />}
                {sec === "appearance" && <Appearance p={p} set={set} />}
                {sec === "git" && <GitSection p={p} />}
                {sec === "env" && <EnvSection p={p} set={set} />}
                {sec === "danger" && <Danger p={p} onDone={onClose} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

type SecProps = { p: Project; set: (x: Partial<Project>) => void };

function General({ p, set }: SecProps) {
  const s = useStore();
  const changeFolder = async () => { const r = await fsApi.pick(); if (r) set({ path: r.path }); };
  return (
    <>
      <div className="pe2-hero" style={{ ["--pc" as string]: p.color ?? "#1f6bff" }}>
        <motion.span key={(p.icon ?? "") + p.color} initial={{ scale: 0.85, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={spring}><ProjectGlyph icon={p.icon} name={p.name} color={p.color} size={52} /></motion.span>
        <div className="tx">
          <input className="pe-name" value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="Project name" autoFocus />
          <div className="pe-path mono trunc">{p.path}</div>
        </div>
      </div>
      <div className="fld">
        <label>Description<span className="mi-hint">Agents read this before every run</span></label>
        <textarea className="input" rows={4} value={p.description ?? ""} onChange={(e) => set({ description: e.target.value })} placeholder="What is this project? Stack, conventions, commands to run, anything agents should know." />
      </div>
      <div className="fld">
        <label>Default model</label>
        <Select width={300} value={p.defaultModel ?? s.model} onChange={(v) => set({ defaultModel: v })} options={MODELS.map((m) => ({ value: m.id, label: m.name, icon: <Brand id={m.brand} size={14} />, hint: m.note }))} />
        <div className="fld-help">New threads in this project start with this model.</div>
      </div>
      <div className="fld">
        <label>Folder</label>
        <div className="pe2-path">
          <Icon i={FolderOpenIcon} size={14} className="muted" /><span className="mono trunc" style={{ flex: 1 }}>{p.path}</span>
          {isDesktop && <button className="btn sm ghost" onClick={() => fileOps.reveal(p.path)}>Show</button>}
          <button className="btn sm" onClick={changeFolder}>Change…</button>
        </div>
      </div>
    </>
  );
}

function Appearance({ p, set }: SecProps) {
  return (
    <>
      <div className="pe2-hero" style={{ ["--pc" as string]: p.color ?? "#1f6bff" }}>
        <motion.span key={(p.icon ?? "") + p.color} initial={{ scale: 0.8, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={spring}><ProjectGlyph icon={p.icon} name={p.name} color={p.color} size={64} /></motion.span>
        <div className="tx"><div style={{ fontWeight: 650 }}>{p.name}</div><div className="fld-help">Shown in the sidebar, tabs and project switcher.</div></div>
      </div>
      <IconPicker p={p} onChange={set} />
    </>
  );
}

function GitSection({ p }: { p: Project }) {
  const s = useStore();
  const [remote, setRemote] = useState<{ repo: boolean; branch?: string; web?: string | null; url?: string | null } | null>(null);
  const [gh, setGh] = useState<GhStatus | null>(null);
  const [view, setView] = useState<GhRepoView | null>(null);
  const [counts, setCounts] = useState<{ prs: number; issues: number; runs: string } | null>(null);
  const [base, setBase] = useState("");
  const [busy, setBusy] = useState("");
  const [pubName, setPubName] = useState(p.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-"));
  const [priv, setPriv] = useState(true);

  const load = () => {
    gitRemote(p.path).then(setRemote).catch(() => setRemote({ repo: false }));
    gitX.defaultBranch(p.path).then(setBase);
    githubApi.status().then((g) => {
      setGh(g);
      if (!g.signedIn) return;
      githubApi.repoView(p.path).then((v) => {
        setView(v);
        if (v) Promise.all([githubApi.prs(p.path), githubApi.issues(p.path), githubApi.runs(p.path)]).then(([a, b, c]) => setCounts({ prs: a.length, issues: b.length, runs: c[0] ? (c[0].status !== "completed" ? "running" : c[0].conclusion) : "—" }));
      });
    });
  };
  useEffect(load, [p.path]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (k: string, fn: () => Promise<unknown>, ok: string) => { setBusy(k); try { await fn(); s.toast({ title: ok, tone: "ok" }); load(); } catch (e) { s.toast({ title: "That didn't work", body: errText(e), tone: "error" }); } setBusy(""); };
  const openDock = () => { s.openDock("changes", true); };

  if (!remote) return <div className="fld-help">Reading repository…</div>;
  if (!remote.repo) return (
    <div className="pe2-box">
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}><Icon i={GitBranchIcon} size={20} /><div style={{ flex: 1 }}><b>Not a git repository</b><div className="fld-help">Turn on version control so agents can work on branches, and you can review, merge and undo their changes.</div></div></div>
      <button className="btn ink" style={{ justifySelf: "start" }} disabled={Boolean(busy)} onClick={() => run("init", () => gitApi.init(p.path), "Git repository created")}>{busy === "init" ? <Icon i={Loading03Icon} size={13} className="spin" /> : <Icon i={GitBranchIcon} size={13} />} Initialise git</button>
    </div>
  );

  return (
    <>
      <div className="stat-grid">
        <div className="stat"><span className="k"><Icon i={GitBranchIcon} size={12} /> Current branch</span><span className="v mono trunc" style={{ fontSize: "1rem" }}>{remote.branch}</span></div>
        <div className="stat"><span className="k"><Icon i={GitForkIcon} size={12} /> Default branch</span><span className="v mono trunc" style={{ fontSize: "1rem" }}>{base || "…"}</span></div>
        <button className="stat" onClick={openDock}><span className="k"><Icon i={ServerStack01Icon} size={12} /> Sessions</span><span className="v">{Object.values(s.threads).filter((t) => t.projectId === p.id && t.branch).length}</span></button>
      </div>

      {gh && !gh.signedIn && (
        <div className="pe2-box">
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}><span className="ig-logo dark"><Icon i={GithubIcon} size={18} /></span><div style={{ flex: 1 }}><b>Connect GitHub</b><div className="fld-help">See pull requests, checks and Actions here, and open PRs from agent branches.</div></div>
            <button className="btn ink" onClick={() => s.openSettings("integrations")}>Connect</button></div>
        </div>
      )}

      {view && (
        <div className="fld">
          <label>Repository</label>
          <div className="repo-card">
            <img src={view.openGraphImageUrl || `https://opengraph.githubassets.com/1/${view.nameWithOwner}`} alt="" />
            <div className="tx">
              <div className="n"><Icon i={view.isPrivate ? LockIcon : Globe02Icon} size={13} />{view.nameWithOwner}</div>
              {view.description && <div className="fld-help">{view.description}</div>}
              <div className="repo-stats"><span><Icon i={StarIcon} size={12} /> <b>{view.stargazerCount}</b></span><span><Icon i={GitForkIcon} size={12} /> <b>{view.forkCount}</b></span><span>{view.isPrivate ? "Private" : "Public"}</span></div>
              <div className="pe2-inline"><button className="btn sm" onClick={() => sysApi.open(view.url)}><Icon i={LinkSquare02Icon} size={12} /> Open on GitHub</button><button className="btn sm ghost" onClick={() => s.patchProject(p.id, { icon: `img:https://github.com/${view.owner.login}.png?size=160` })}>Use owner avatar as icon</button></div>
            </div>
          </div>
        </div>
      )}
      {view && (
        <div className="stat-grid">
          <button className="stat" onClick={openDock}><span className="k"><Icon i={GitPullRequestIcon} size={12} /> Open PRs</span><span className="v">{counts?.prs ?? "…"}</span></button>
          <button className="stat" onClick={() => sysApi.open(view.url + "/issues")}><span className="k"><Icon i={BugIcon} size={12} /> Open issues</span><span className="v">{counts?.issues ?? "…"}</span></button>
          <button className="stat" onClick={() => sysApi.open(view.url + "/actions")}><span className="k"><Icon i={PlayCircleIcon} size={12} /> Last CI run</span><span className="v" style={{ fontSize: "1rem", textTransform: "capitalize", color: counts?.runs === "success" ? "var(--add)" : counts?.runs === "failure" ? "var(--del)" : undefined }}>{counts?.runs ?? "…"}</span></button>
        </div>
      )}

      {gh?.signedIn && !view && !remote.url && (
        <div className="pe2-box">
          <div><b>Publish to GitHub</b><div className="fld-help">Creates a repository under <b>{gh.user?.login}</b>, adds it as <span className="mono">origin</span> and pushes your branches.</div></div>
          <div className="pe2-inline">
            <input className="input" value={pubName} onChange={(e) => setPubName(e.target.value)} placeholder="repository-name" />
            <button className={`btn sm ${priv ? "" : "ghost"}`} onClick={() => setPriv(true)}><Icon i={LockIcon} size={12} /> Private</button>
            <button className={`btn sm ${!priv ? "" : "ghost"}`} onClick={() => setPriv(false)}><Icon i={Globe02Icon} size={12} /> Public</button>
          </div>
          <button className="btn ink" style={{ justifySelf: "start" }} disabled={!pubName.trim() || Boolean(busy)} onClick={() => run("pub", () => githubApi.createRepo(p.path, pubName.trim(), priv), "Published to GitHub")}>{busy === "pub" ? <Icon i={Loading03Icon} size={13} className="spin" /> : <Icon i={CloudUploadIcon} size={13} />} Publish repository</button>
        </div>
      )}
      {remote.url && !view && gh?.signedIn && <div className="fld"><label>Remote</label><div className="pe2-path"><span className="mono trunc" style={{ flex: 1 }}>{remote.url}</span>{remote.web && <button className="btn sm" onClick={() => sysApi.open(remote.web!)}>Open</button>}</div></div>}

      <div className="pe2-inline">
        <button className="btn sm" disabled={Boolean(busy) || !remote.url} onClick={() => run("fetch", async () => { await gitX.fetch(p.path); await gitX.pull(p.path); }, "Up to date with remote")}>{busy === "fetch" ? <Icon i={Loading03Icon} size={12} className="spin" /> : null} Fetch & pull</button>
        <button className="btn sm" disabled={Boolean(busy) || !remote.url} onClick={() => run("push", () => gitApi.push(p.path), "Pushed")}>{busy === "push" ? <Icon i={Loading03Icon} size={12} className="spin" /> : null} Push</button>
        <button className="btn sm ghost" onClick={openDock}>Open version control panel</button>
      </div>
    </>
  );
}

const ENV_OPTS: { id: NonNullable<Project["env"]>; label: string; d: string; i: IconData; soon?: boolean }[] = [
  { id: "local", label: "Local", d: "Agents edit this folder directly. Simple, one thing at a time.", i: ComputerIcon },
  { id: "worktree", label: "Worktree", d: "Every thread gets its own branch and folder, so agents can work in parallel. Merge or open a PR when done.", i: GitForkIcon },
  { id: "ssh", label: "Remote (SSH)", d: "Run agents on another machine you can SSH into. Claude Code or Codex must be installed there.", i: ServerStack01Icon },
  { id: "cloud", label: "Cloud sandbox", d: "Hosted sandboxes are not available yet.", i: CloudIcon, soon: true },
];

function EnvSection({ p, set }: SecProps) {
  const [hosts, setHosts] = useState<SshHost[] | null>(null);
  const [test, setTest] = useState<{ busy?: boolean; ok?: boolean; msg?: string }>({});
  const [isRepo, setIsRepo] = useState<boolean | null>(null);
  const env = p.env ?? "local";
  useEffect(() => { sshApi.hosts().then((r) => setHosts(r.hosts)).catch(() => setHosts([])); gitRemote(p.path).then((r) => setIsRepo(r.repo)).catch(() => setIsRepo(false)); }, [p.path]);
  const host = p.device && p.device !== "This PC" ? p.device : "";
  const runTest = async () => { if (!host) return; setTest({ busy: true }); const r = await sshApi.test(host); setTest({ ok: r.ok, msg: r.ok ? r.info : (r as { error?: string }).error }); };
  return (
    <>
      <div className="envs">
        {ENV_OPTS.map((e) => (
          <button key={e.id} className={`env-c ${env === e.id ? "on" : ""}`} disabled={e.soon || (e.id === "worktree" && isRepo === false)} onClick={() => set({ env: e.id, ...(e.id !== "ssh" ? { device: "This PC" } : {}) })}>
            <span className="ico"><Icon i={e.i} size={16} /></span>
            <span className="n">{e.label}{e.soon && <span className="chip">Soon</span>}</span>
            <span className="d">{e.id === "worktree" && isRepo === false ? "Needs a git repository. Initialise git under Git & GitHub." : e.d}</span>
            {env === e.id && <motion.span className="tick" layoutId="env-tick" transition={spring}><Icon i={Tick02Icon} size={16} stroke={2.4} /></motion.span>}
          </button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {env === "ssh" && (
          <motion.div className="pe2-box" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} style={{ overflow: "hidden" }}>
            <div className="fld">
              <label>Host<span className="mi-hint">From ~/.ssh/config and known_hosts</span></label>
              {hosts && hosts.length ? (
                <Select width={320} value={host || ""} onChange={(v) => { set({ device: v }); setTest({}); }} options={[{ value: "", label: "Choose a host…" }, ...hosts.map((h) => ({ value: h.host, label: h.host, hint: h.source, icon: <Icon i={ServerStack01Icon} size={13} /> }))]} />
              ) : <div className="fld-help">{hosts ? "No SSH hosts found. Add one to ~/.ssh/config, then reopen this page." : "Looking for hosts…"}</div>}
            </div>
            <div className="fld">
              <label>Folder on that machine</label>
              <input className="input mono" value={p.remotePath ?? ""} onChange={(e) => set({ remotePath: e.target.value })} placeholder="~/code/my-project" />
            </div>
            <div className="pe2-inline">
              <button className="btn sm" disabled={!host || test.busy} onClick={runTest}>{test.busy ? <Icon i={Loading03Icon} size={12} className="spin" /> : <Icon i={ServerStack01Icon} size={12} />} Test connection</button>
              {test.ok !== undefined && <span className={`test-res ${test.ok ? "ok" : "bad"}`}><Icon i={test.ok ? Tick02Icon : Alert02Icon} size={12} />{test.ok ? `Connected · ${test.msg ?? ""}` : test.msg}</span>}
            </div>
            {(!host || !p.remotePath) && <div className="fld-help">Pick a host and a folder. Until both are set, threads run on this PC.</div>}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Danger({ p, onDone }: { p: Project; onDone: () => void }) {
  const s = useStore();
  const [confirm, setConfirm] = useState("");
  const n = Object.values(s.threads).filter((t) => t.projectId === p.id).length;
  return (
    <div className="danger-box" style={{ flexWrap: "wrap" }}>
      <div className="l"><div className="n">Remove {p.name} from Zero</div><div className="d">Removes the project and its {n} thread{n === 1 ? "" : "s"} from the sidebar. Files on disk and git history are not touched.</div></div>
      <div className="pe2-inline" style={{ width: "100%" }}>
        <input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={`Type "${p.name}" to confirm`} />
        <button className="btn danger" disabled={confirm !== p.name} onClick={() => { s.removeProject(p.id); onDone(); }}><Icon i={Delete02Icon} size={13} /> Remove</button>
      </div>
    </div>
  );
}
