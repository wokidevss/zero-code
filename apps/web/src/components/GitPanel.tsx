import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  GitBranchIcon, GitPullRequestIcon, GitMergeIcon, Tick02Icon, Loading03Icon, AlertCircleIcon, ArrowUpRight01Icon,
  RefreshIcon, Delete02Icon, Clock01Icon, Cancel01Icon, ArrowDown01Icon, CloudDownloadIcon, GithubIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Brand } from "../brand";
import { useCoarse, useStore, modelOf } from "../store";
import { sysApi } from "../bridge";
import { githubApi, gitX, type GhPr, type GhRun, type GraphCommit, type Worktree, type GhStatus } from "../bridge3";
import { Shimmer } from "../effects";
import { Segmented, spring } from "../ui";

const ago = (iso: string) => { const h = (Date.now() - new Date(iso).getTime()) / 3.6e6; return h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : h < 24 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`; };
const checkState = (pr: GhPr) => {
  const c = pr.statusCheckRollup ?? [];
  if (!c.length) return "none";
  if (c.some((x) => /FAIL|ERROR/i.test(x.conclusion ?? x.state ?? ""))) return "fail";
  if (c.some((x) => /PENDING|IN_PROGRESS|QUEUED/i.test(x.status ?? x.state ?? ""))) return "pending";
  return "pass";
};
function Checks({ pr }: { pr: GhPr }) {
  const st = checkState(pr);
  if (st === "none") return null;
  return <span className={`ck-badge ${st}`}>{st === "pass" ? <Icon i={Tick02Icon} size={10} stroke={2.6} /> : st === "fail" ? <Icon i={Cancel01Icon} size={10} stroke={2.6} /> : <span className="ck-spin" />}{(pr.statusCheckRollup ?? []).length}</span>;
}

function Sessions({ cwd, base, prs, reload }: { cwd: string; base: string; prs: GhPr[]; reload: () => void }) {
  const s = useCoarse();
  const [wts, setWts] = useState<Worktree[]>([]);
  const [cmp, setCmp] = useState<Record<string, { ahead: number; behind: number; stat: string }>>({});
  const [busy, setBusy] = useState("");
  const project = s.projects.find((p) => p.id === s.projectId);
  const threads = Object.values(s.threads).filter((t) => t.projectId === s.projectId && t.branch).sort((a, b) => b.updated - a.updated);
  useEffect(() => {
    gitX.worktrees(cwd).then(setWts);
    const branches = [...new Set([...threads.map((t) => t.branch!), ...wts.map((w) => w.branch).filter(Boolean) as string[]])].filter((b) => b !== base);
    branches.forEach((b) => gitX.compare(cwd, b, base).then((r) => setCmp((c) => ({ ...c, [b]: r }))));
  }, [cwd, base, threads.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const merge = async (branch: string) => {
    setBusy(branch + ":merge");
    try { await gitX.merge(cwd, branch); s.toast({ title: `Merged ${branch}`, body: `into ${base}`, tone: "ok" }); reload(); }
    catch (e) { s.toast({ title: "Merge needs attention", body: String(e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""), tone: "error" }); }
    setBusy("");
  };
  const pr = async (branch: string, title: string) => {
    setBusy(branch + ":pr");
    try {
      await gitX.fetch(cwd).catch(() => {});
      const url = await githubApi.prCreate(cwd, { title, body: `Opened from Zero Code.\n\nBranch \`${branch}\`.`, head: branch, base });
      s.toast({ title: "Pull request opened", body: url, tone: "ok" }); sysApi.open(url); reload();
    } catch (e) { s.toast({ title: "Couldn't open a pull request", body: String(e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""), tone: "error" }); }
    setBusy("");
  };
  const remove = async (w: Worktree) => {
    setBusy(w.path + ":rm");
    try { await gitX.removeWorktree(cwd, w.path); setWts((x) => x.filter((y) => y.path !== w.path)); } catch (e) { s.toast({ title: "Couldn't remove worktree", body: String(e), tone: "error" }); }
    setBusy("");
  };

  const rows = [
    ...threads.map((t) => ({ key: t.id, branch: t.branch!, title: t.title, thread: t, wt: wts.find((w) => w.branch === t.branch) })),
    ...wts.filter((w) => w.branch && w.branch !== base && !threads.some((t) => t.branch === w.branch) && w.path !== project?.path).map((w) => ({ key: w.path, branch: w.branch!, title: w.branch!, thread: undefined, wt: w })),
  ];
  if (!rows.length) return (
    <div className="dock-empty">
      <Icon i={GitBranchIcon} size={22} />
      <b>No parallel sessions yet</b>
      <span>Set this project to <b>Worktree</b> in the project bar. Each new thread then gets its own branch and folder, and shows up here.</span>
    </div>
  );
  return (
    <div className="sess">
      {rows.map((r, i) => {
        const c = cmp[r.branch];
        const open = prs.find((p) => p.headRefName === r.branch);
        return (
          <motion.div key={r.key} className="sess-row" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.04 }}>
            <div className="sess-top">
              {r.thread ? <Brand id={modelOf(r.thread.model).brand} size={15} /> : <Icon i={GitBranchIcon} size={14} />}
              <button className="sess-title trunc" onClick={() => r.thread && s.open({ kind: "thread", ref: r.thread.id })}>{r.title}</button>
              {r.thread?.status === "running" && <span className="run-dot" />}
              {open && <button className="pr-chip" onClick={() => sysApi.open(open.url)}><Icon i={GitPullRequestIcon} size={11} />#{open.number}<Checks pr={open} /></button>}
            </div>
            <div className="sess-meta">
              <span className="mono trunc"><Icon i={GitBranchIcon} size={11} /> {r.branch}</span>
              {c && <span className="ab">{c.ahead > 0 && <span className="add">↑{c.ahead}</span>}{c.behind > 0 && <span className="muted">↓{c.behind}</span>}{c.ahead === 0 && c.behind === 0 && <span className="muted">even with {base}</span>}</span>}
              {c?.stat && <span className="muted trunc">{c.stat.replace(/ changed| insertions?\(\+\)| deletions?\(-\)/g, (m) => (m.includes("changed") ? " files" : m.includes("+") ? "+" : "−")).replace(/,/g, " ·")}</span>}
            </div>
            <div className="sess-act">
              <button className="btn sm" disabled={Boolean(busy) || !c?.ahead} onClick={() => merge(r.branch)}>{busy === r.branch + ":merge" ? <Icon i={Loading03Icon} size={12} className="spin" /> : <Icon i={GitMergeIcon} size={12} />} Merge into {base}</button>
              {!open && <button className="btn sm" disabled={Boolean(busy) || !c?.ahead} onClick={() => pr(r.branch, r.title)}>{busy === r.branch + ":pr" ? <Icon i={Loading03Icon} size={12} className="spin" /> : <Icon i={GitPullRequestIcon} size={12} />} Open PR</button>}
              <span className="grow" />
              {r.wt && r.wt.path !== project?.path && <button className="ib sm" title="Remove worktree folder" disabled={Boolean(busy)} onClick={() => remove(r.wt!)}><Icon i={Delete02Icon} size={13} /></button>}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

function Graph({ cwd }: { cwd: string }) {
  const [g, setG] = useState<GraphCommit[] | null>(null);
  useEffect(() => { gitX.graph(cwd).then(setG); }, [cwd]);
  if (!g) return <div className="dp"><Shimmer>Reading history…</Shimmer></div>;
  // Assign each commit a lane: follow first parents so a branch stays in one column.
  const lanes: (string | null)[] = [];
  const rows = g.map((c) => {
    const hits = lanes.map((x, i) => (x === c.hash ? i : -1)).filter((i) => i >= 0);
    let lane = hits[0] ?? -1;
    if (lane < 0) { lane = lanes.indexOf(null); if (lane < 0) { lane = lanes.length; lanes.push(null); } }
    const joins = hits.slice(1); // other branches that end here curve into this node
    const active = lanes.map((x) => x !== null);
    joins.forEach((j) => { lanes[j] = null; });
    lanes[lane] = c.parents[0] ?? null;
    for (const p of c.parents.slice(1)) if (!lanes.includes(p)) { const free = lanes.indexOf(null); if (free < 0) lanes.push(p); else lanes[free] = p; }
    const below = lanes.map((x) => x !== null);
    while (lanes.length && lanes[lanes.length - 1] === null) lanes.pop();
    return { c, lane, width: Math.max(active.length, below.length), active, below, joins };
  });
  const COLORS = ["var(--ac)", "#8b5cf6", "#e5488f", "#f2711c", "#138a4a", "#0b6e99"];
  return (
    <div className="graph">
      {rows.map(({ c, lane, width, active, below, joins }) => (
        <div key={c.hash} className="g-row">
          <svg width={Math.max(1, width) * 14 + 6} height={36} className="g-lanes">
            {active.map((on, i) => on && i !== lane && !joins.includes(i) && below[i] ? <line key={i} x1={i * 14 + 9} y1={0} x2={i * 14 + 9} y2={36} stroke={COLORS[i % COLORS.length]} strokeWidth={1.6} /> : null)}
            {joins.map((j) => <path key={"j" + j} d={`M ${j * 14 + 9} 0 C ${j * 14 + 9} 12, ${lane * 14 + 9} 8, ${lane * 14 + 9} 18`} fill="none" stroke={COLORS[j % COLORS.length]} strokeWidth={1.6} />)}
            {below.map((on, i) => on && !active[i] && i !== lane ? <path key={"b" + i} d={`M ${lane * 14 + 9} 18 C ${lane * 14 + 9} 28, ${i * 14 + 9} 24, ${i * 14 + 9} 36`} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth={1.6} /> : null)}
            <line x1={lane * 14 + 9} y1={active[lane] ? 0 : 18} x2={lane * 14 + 9} y2={c.parents.length ? 36 : 18} stroke={COLORS[lane % COLORS.length]} strokeWidth={1.6} />
            <circle cx={lane * 14 + 9} cy={18} r={c.head ? 5 : 4} fill={c.head ? COLORS[lane % COLORS.length] : "var(--bg)"} stroke={COLORS[lane % COLORS.length]} strokeWidth={2} />
          </svg>
          <div className="g-tx">
            <div className="g-subj trunc">{c.refs.filter((r) => r && !r.startsWith("tag:")).map((r) => <span key={r} className={`g-ref ${r.startsWith("origin/") ? "remote" : ""}`}>{r}</span>)}{c.subject}</div>
            <div className="g-meta"><span className="mono">{c.hash}</span> · {c.author} · {c.when}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Prs({ cwd, prs, reload, gh }: { cwd: string; prs: GhPr[] | null; reload: () => void; gh: GhStatus | null }) {
  const s = useCoarse();
  const [busy, setBusy] = useState(0);
  if (gh && !gh.signedIn) return <div className="dock-empty"><Icon i={GithubIcon} size={22} /><b>Connect GitHub</b><span>Sign in to see pull requests, checks and CI runs.</span><button className="btn ink" onClick={() => s.openSettings("integrations")}>Open Integrations</button></div>;
  if (!prs) return <div className="dp"><Shimmer>Loading pull requests…</Shimmer></div>;
  if (!prs.length) return <div className="dock-empty"><Icon i={GitPullRequestIcon} size={22} /><b>No open pull requests</b><span>Open one from a session's branch.</span></div>;
  const act = async (n: number, fn: () => Promise<void>, ok: string) => { setBusy(n); try { await fn(); s.toast({ title: ok, tone: "ok" }); reload(); } catch (e) { s.toast({ title: "GitHub said no", body: String(e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""), tone: "error" }); } setBusy(0); };
  return (
    <div className="prs">
      {prs.map((p, i) => (
        <motion.div key={p.number} className="pr-row" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.03 }}>
          <span className={`pr-ico ${p.isDraft ? "draft" : "open"}`}><Icon i={GitPullRequestIcon} size={14} /></span>
          <div className="l">
            <button className="pr-title" onClick={() => sysApi.open(p.url)}>{p.title} <span className="muted">#{p.number}</span></button>
            <div className="pr-meta"><span className="mono">{p.headRefName}</span> → <span className="mono">{p.baseRefName}</span> · <span className="add">+{p.additions}</span> <span className="del">−{p.deletions}</span> · {ago(p.updatedAt)}{p.reviewDecision === "APPROVED" && <span className="chip ac">Approved</span>}{p.isDraft && <span className="chip">Draft</span>}<Checks pr={p} /></div>
          </div>
          <div className="pr-act">
            <button className="ib sm" title="Check out locally" disabled={busy === p.number} onClick={() => act(p.number, () => githubApi.prCheckout(cwd, p.number), `Checked out #${p.number}`)}><Icon i={CloudDownloadIcon} size={13} /></button>
            <button className="btn sm" disabled={busy === p.number || p.isDraft || checkState(p) === "fail"} onClick={() => act(p.number, () => githubApi.prMerge(cwd, p.number), `Merged #${p.number}`)}>{busy === p.number ? <Icon i={Loading03Icon} size={12} className="spin" /> : <Icon i={GitMergeIcon} size={12} />} Merge</button>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function Runs({ cwd }: { cwd: string }) {
  const [runs, setRuns] = useState<GhRun[] | null>(null);
  useEffect(() => { githubApi.runs(cwd).then(setRuns); }, [cwd]);
  if (!runs) return <div className="dp"><Shimmer>Loading runs…</Shimmer></div>;
  if (!runs.length) return <div className="dock-empty"><Icon i={Clock01Icon} size={22} /><b>No workflow runs</b><span>GitHub Actions runs for this repository show here.</span></div>;
  return (
    <div className="prs">
      {runs.map((r) => (
        <button key={r.databaseId} className="pr-row run" onClick={() => sysApi.open(r.url)}>
          <span className={`run-st ${r.status !== "completed" ? "pending" : r.conclusion === "success" ? "pass" : "fail"}`}>{r.status !== "completed" ? <span className="ck-spin" /> : r.conclusion === "success" ? <Icon i={Tick02Icon} size={11} stroke={2.4} /> : <Icon i={AlertCircleIcon} size={11} />}</span>
          <div className="l"><div className="pr-title">{r.displayTitle}</div><div className="pr-meta">{r.workflowName} · <span className="mono">{r.headBranch}</span> · {r.event} · {ago(r.createdAt)}</div></div>
          <Icon i={ArrowUpRight01Icon} size={13} className="muted" />
        </button>
      ))}
    </div>
  );
}

export function GitPanel({ changes }: { changes: React.ReactNode }) {
  const s = useCoarse();
  const project = s.projects.find((p) => p.id === s.projectId);
  const cwd = project?.path ?? "";
  const [view, setView] = useState<"changes" | "sessions" | "graph" | "prs" | "runs">("changes");
  const [base, setBase] = useState("main");
  const [prs, setPrs] = useState<GhPr[] | null>(null);
  const [gh, setGh] = useState<GhStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const loadPrs = useCallback(() => { githubApi.status().then((g) => { setGh(g); if (g.signedIn) githubApi.prs(cwd).then(setPrs); else setPrs([]); }); }, [cwd]);
  useEffect(() => { gitX.defaultBranch(cwd).then(setBase); loadPrs(); }, [cwd, loadPrs]);
  const sync = async () => { setSyncing(true); try { await gitX.fetch(cwd); await gitX.pull(cwd).catch(() => {}); s.toast({ title: "Synced with remote", tone: "ok" }); loadPrs(); } catch (e) { s.toast({ title: "Sync failed", body: String(e), tone: "error" }); } setSyncing(false); };
  return (
    <>
      <div className="git-nav">
        <Segmented id="git-view" value={view} onChange={setView} options={[
          { value: "changes", label: "Changes" }, { value: "sessions", label: "Sessions" }, { value: "graph", label: "Graph" },
          { value: "prs", label: <>PRs{prs && prs.length > 0 ? <span className="seg-count">{prs.length}</span> : null}</> }, { value: "runs", label: "Actions" },
        ]} />
        <button className="ib sm" title="Fetch and pull" onClick={sync} disabled={syncing}><Icon i={syncing ? Loading03Icon : RefreshIcon} size={13} className={syncing ? "spin" : ""} /></button>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={view} className="git-body" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          {view === "changes" && changes}
          {view === "sessions" && <Sessions cwd={cwd} base={base} prs={prs ?? []} reload={loadPrs} />}
          {view === "graph" && <Graph cwd={cwd} />}
          {view === "prs" && <Prs cwd={cwd} prs={prs} reload={loadPrs} gh={gh} />}
          {view === "runs" && <Runs cwd={cwd} />}
        </motion.div>
      </AnimatePresence>
    </>
  );
}
void ArrowDown01Icon;
