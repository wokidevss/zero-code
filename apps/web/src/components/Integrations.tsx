import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  GithubIcon, Tick02Icon, Loading03Icon, Copy01Icon, ArrowUpRight01Icon, Logout01Icon, Download04Icon, Search01Icon,
  ServerStack01Icon, AlertCircleIcon, Key01Icon, LockIcon, StarIcon, RefreshIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Brand } from "../brand";
import { useStore } from "../store";
import { Connectors } from "./Connectors";
import { sysApi, isDesktop } from "../bridge";
import { githubApi, gitX, sshApi, deployApi, type GhStatus, type GhRepo, type SshHost, type DeployState } from "../bridge3";
import { Shimmer } from "../effects";
import { spring } from "../ui";
import { sound } from "../sound";

const ago = (iso: string) => { const h = (Date.now() - new Date(iso).getTime()) / 3.6e6; return h < 1 ? "just now" : h < 24 ? `${Math.round(h)}h ago` : `${Math.round(h / 24)}d ago`; };

function GitHubCard() {
  const s = useStore();
  const [st, setSt] = useState<GhStatus | null>(null);
  const [flow, setFlow] = useState<{ code?: string; url?: string; error?: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [repos, setRepos] = useState<GhRepo[] | null>(null);
  const [q, setQ] = useState("");
  const [cloning, setCloning] = useState("");
  const [ident, setIdent] = useState({ name: "", email: "" });
  const [identDirty, setIdentDirty] = useState(false);
  const load = useCallback(async () => { const r = await githubApi.status(); setSt(r); if (r.signedIn) githubApi.repos().then(setRepos).catch(() => setRepos([])); }, []);
  useEffect(() => { load(); gitX.identity().then(setIdent); }, [load]);
  useEffect(() => githubApi.onEvent((ev) => {
    if (ev.type === "code") { setFlow({ code: ev.code, url: ev.url }); navigator.clipboard?.writeText(ev.code ?? ""); }
    else if (ev.type === "done") { setFlow(null); sound("done"); load(); githubApi.setupGit(); s.toast({ title: "GitHub connected", tone: "ok" }); }
    else if (ev.type === "error") setFlow({ error: ev.message ?? "Sign-in failed" });
  }), [load, s]);

  const clone = async (r: GhRepo) => {
    setCloning(r.nameWithOwner);
    try {
      const res = await githubApi.clone(r.nameWithOwner);
      if (res) {
        const colors = ["#1f6bff", "#8b5cf6", "#e5488f", "#f2711c", "#138a4a", "#0b6e99"];
        const id = "p_" + Date.now().toString(36);
        s.set({ projects: [...s.projects, { id, name: r.name, path: res.path, color: colors[s.projects.length % colors.length], remote: r.url, description: r.description }], projectId: id });
        s.toast({ title: "Cloned", body: r.nameWithOwner, tone: "ok" });
      }
    } catch (e) { s.toast({ title: "Clone failed", body: String(e), tone: "error" }); }
    setCloning("");
  };

  if (!st) return <div className="ig-card"><div className="ig-head"><span className="ig-logo dark"><Brand id="github" size={18} /></span><div className="l"><div className="n">GitHub</div><div className="d"><Shimmer>Checking sign-in…</Shimmer></div></div></div></div>;
  return (
    <div className="ig-card gh">
      <div className="ig-head">
        <span className="ig-logo dark"><Icon i={GithubIcon} size={20} /></span>
        <div className="l"><div className="n">GitHub</div><div className="d">Pull requests, checks, issues, clone and publish. Uses the official GitHub CLI; tokens stay in its credential store.</div></div>
        {st.signedIn && <span className="acct-st ok"><Icon i={Tick02Icon} size={12} /> Connected</span>}
      </div>

      {!st.installed ? (
        <div className="ig-body"><div className="ac-d">The GitHub CLI isn't installed.</div><div className="cmd-box">winget install GitHub.cli<span className="grow" /><button className="ib sm" onClick={() => navigator.clipboard?.writeText("winget install GitHub.cli")}><Icon i={Copy01Icon} size={12} /></button></div></div>
      ) : !st.signedIn ? (
        <div className="ig-body">
          <AnimatePresence mode="wait">
            {flow?.code ? (
              <motion.div key="code" className="gh-code" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}>
                <div className="mi-hint">Enter this code on GitHub (it's copied)</div>
                <div className="gh-code-val">{flow.code.split("").map((c, i) => <motion.span key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.03 }}>{c}</motion.span>)}</div>
                <div className="ac-row">
                  <button className="btn ink sm" onClick={() => flow.url && sysApi.open(flow.url)}><Icon i={ArrowUpRight01Icon} size={12} /> Open github.com/login/device</button>
                  <button className="btn ghost sm" onClick={() => { navigator.clipboard?.writeText(flow.code!); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>{copied ? <Icon i={Tick02Icon} size={12} /> : <Icon i={Copy01Icon} size={12} />} Copy</button>
                  <span className="grow" />
                  <Shimmer>Waiting for approval</Shimmer>
                  <button className="btn ghost sm" onClick={() => { githubApi.cancel(); setFlow(null); }}>Cancel</button>
                </div>
              </motion.div>
            ) : flow?.error ? (
              <motion.div key="err" className="ac-err"><Icon i={AlertCircleIcon} size={12} /> {flow.error} <button className="lnk" onClick={() => { setFlow({}); githubApi.login(); }}>Try again</button></motion.div>
            ) : (
              <motion.button key="btn" className="btn ink ac-main gh-btn" onClick={() => { setFlow({}); githubApi.login(); }} disabled={Boolean(flow) || !isDesktop}>
                {flow ? <><Icon i={Loading03Icon} size={13} className="spin" /> Starting…</> : <><Icon i={GithubIcon} size={15} /> Sign in with GitHub</>}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div className="ig-body">
          <div className="gh-user">
            <img src={st.user!.avatar} alt="" />
            <div className="l"><div className="n">{st.user!.name || st.user!.login}</div><div className="d">@{st.user!.login}{st.scopes ? ` · ${st.scopes}` : ""}</div></div>
            <button className="btn ghost sm" onClick={() => sysApi.open(st.user!.url)}><Icon i={ArrowUpRight01Icon} size={12} /> Profile</button>
            <button className="btn ghost sm" onClick={async () => { await githubApi.logout(); load(); }}><Icon i={Logout01Icon} size={12} /> Sign out</button>
          </div>
          <div className="ig-sub">Commit identity</div>
          <div className="gh-ident">
            <input className="input" value={ident.name} placeholder="Name" onChange={(e) => { setIdent({ ...ident, name: e.target.value }); setIdentDirty(true); }} />
            <input className="input" value={ident.email} placeholder="Email" onChange={(e) => { setIdent({ ...ident, email: e.target.value }); setIdentDirty(true); }} />
            <button className="btn" disabled={!identDirty} onClick={async () => { setIdent(await gitX.setIdentity(ident.name, ident.email)); setIdentDirty(false); sound("done"); }}>Save</button>
          </div>
          <div className="ig-sub">Your repositories<span className="grow" /><div className="search-field mini"><Icon i={Search01Icon} size={12} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" /></div></div>
          <div className="gh-repos">
            {repos === null ? <Shimmer>Loading repositories…</Shimmer> : repos.filter((r) => !q || r.nameWithOwner.toLowerCase().includes(q.toLowerCase())).slice(0, 30).map((r, i) => {
              const opened = s.projects.some((p) => p.remote?.toLowerCase().includes(r.nameWithOwner.toLowerCase()));
              return (
                <motion.div key={r.nameWithOwner} className="gh-repo" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: Math.min(i, 10) * 0.02 }}>
                  <div className="l">
                    <div className="n">{r.name}{r.isPrivate && <Icon i={LockIcon} size={11} className="muted" />}</div>
                    <div className="d trunc">{r.description || r.nameWithOwner}</div>
                  </div>
                  <span className="gh-meta">{r.primaryLanguage?.name && <span>{r.primaryLanguage.name}</span>}{r.stargazerCount > 0 && <span><Icon i={StarIcon} size={10} />{r.stargazerCount}</span>}<span>{ago(r.updatedAt)}</span></span>
                  {opened ? <span className="chip">Open in Zero</span> : (
                    <button className="btn sm" onClick={() => clone(r)} disabled={Boolean(cloning)}>{cloning === r.nameWithOwner ? <><Icon i={Loading03Icon} size={12} className="spin" /> Cloning</> : <><Icon i={Download04Icon} size={12} /> Clone</>}</button>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function DeployCard() {
  const [st, setSt] = useState<DeployState | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(() => deployApi.status().then(setSt), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => deployApi.onEvent((ev) => { if (ev.type !== "window") { setBusy(""); load(); } }), [load]);
  const rows: { id: "cloudflare" | "vercel"; name: string; brand: "cloudflare" | "vercel"; cmd: string }[] = [
    { id: "cloudflare", name: "Cloudflare", brand: "cloudflare", cmd: "npm i -g wrangler" },
    { id: "vercel", name: "Vercel", brand: "vercel", cmd: "npm i -g vercel" },
  ];
  return (
    <div className="ig-card">
      <div className="ig-head">
        <span className="ig-logo"><Icon i={ArrowUpRight01Icon} size={18} /></span>
        <div className="l"><div className="n">Deploy</div><div className="d">Preview and production deploys from the side panel, through each platform's own CLI.</div></div>
        <button className="ib sm" onClick={load} title="Refresh"><Icon i={RefreshIcon} size={13} /></button>
      </div>
      <div className="ig-list">
        {rows.map((r) => {
          const x = st?.[r.id];
          return (
            <div key={r.id} className="ig-row">
              <Brand id={r.brand} size={16} tile />
              <div className="l"><div className="n">{r.name}</div><div className="d">{!st ? "Checking…" : !x?.installed ? "CLI not installed" : x.signedIn ? x.account ?? "Signed in" : "Signed out"}</div></div>
              {!st ? <span className="spinner" /> : !x?.installed ? <div className="cmd-box">{r.cmd}</div> : x.signedIn ? <span className="acct-st ok"><Icon i={Tick02Icon} size={12} /> Connected</span> : (
                <button className="btn ink sm" disabled={busy === r.id} onClick={() => { setBusy(r.id); deployApi.login(r.id); setTimeout(() => setBusy((b) => (b === r.id ? "" : b)), 60000); }}>
                  {busy === r.id ? <><Icon i={Loading03Icon} size={12} className="spin" /> Finish in browser</> : "Sign in"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SshCard() {
  const [data, setData] = useState<{ hosts: SshHost[]; keys: string[] } | null>(null);
  const [tests, setTests] = useState<Record<string, { ok?: boolean; info?: string; error?: string; busy?: boolean }>>({});
  const [all, setAll] = useState(false);
  useEffect(() => { sshApi.hosts().then(setData); }, []);
  const test = async (h: string) => { setTests((t) => ({ ...t, [h]: { busy: true } })); const r = await sshApi.test(h); setTests((t) => ({ ...t, [h]: r })); };
  return (
    <div className="ig-card">
      <div className="ig-head">
        <span className="ig-logo"><Icon i={ServerStack01Icon} size={18} /></span>
        <div className="l"><div className="n">Remote devices (SSH)</div><div className="d">Machines you can run agents on. Read from your SSH config and known hosts; uses your existing keys.</div></div>
      </div>
      <div className="ig-list">
        {!data ? <Shimmer>Reading SSH config…</Shimmer> : data.hosts.length === 0 ? <div className="ac-d">No SSH hosts found. Add one to ~/.ssh/config.</div> : (all ? data.hosts : data.hosts.slice(0, 3)).map((h) => {
          const t = tests[h.host];
          return (
            <div key={h.host} className="ig-row">
              <span className={`dot ${t?.ok ? "ok" : t && !t.busy ? "err" : ""}`} />
              <div className="l"><div className="n mono">{h.host}</div><div className="d">{t?.busy ? "Connecting…" : t?.ok ? t.info || "Reachable" : t?.error ? t.error : h.source}</div></div>
              <button className="btn sm" onClick={() => test(h.host)} disabled={t?.busy}>{t?.busy ? <Icon i={Loading03Icon} size={12} className="spin" /> : "Test"}</button>
            </div>
          );
        })}
        {data && data.hosts.length > 3 && <button className="ig-more" onClick={() => setAll((x) => !x)}>{all ? "Show fewer" : `Show all ${data.hosts.length} hosts`}</button>}
        {data && data.keys.length > 0 && <div className="ig-keys"><Icon i={Key01Icon} size={12} /> Keys: {data.keys.join(", ")}</div>}
      </div>
    </div>
  );
}

export function Integrations() {
  return (
    <>
      <div className="set-title"><h1>Integrations</h1></div>
      <p className="lead">Connect your tools once and every agent can use them, in Code and Chat. Sign-in happens on each service’s own page; tokens are encrypted on this PC.</p>
      <div className="set-sec"><div className="h">Developer</div><div className="ig-stack"><GitHubCard /><DeployCard /><SshCard /></div></div>
      <div className="set-sec"><div className="h">Apps and services</div><Connectors /></div>
    </>
  );
}
