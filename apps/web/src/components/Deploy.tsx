/* Deploy, agent first. The main button hands the job to the agent in this thread with full context
   (project, framework, build, provider, branch): it builds, checks the login, deploys, opens the live
   URL to verify it and reports back. Sign-in status per provider is checked for real, and you can
   still run a deploy yourself. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Rocket01Icon, Loading03Icon, ArrowUpRight01Icon, Tick02Icon, Login03Icon, ComputerTerminal01Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Brand } from "../brand";
import { useStore } from "../store";
import { fsApi, isDesktop } from "../bridge";
import { termApi } from "../bridge2";
import { Favicon, Shimmer } from "../effects";
import { spring } from "../ui";

type Pid = "vercel" | "cloudflare" | "netlify" | "github";
const PROVIDERS: Record<Pid, { name: string; deploy: string; whoami: string; login: string; url: RegExp; note: string }> = {
  vercel: { name: "Vercel", deploy: "npx --yes vercel deploy --yes", whoami: "npx --yes vercel whoami", login: "npx --yes vercel login", url: /https:\/\/[\w.-]+\.vercel\.app\S*/, note: "Best for Next.js and most front ends" },
  cloudflare: { name: "Cloudflare Pages", deploy: "npx --yes wrangler pages deploy", whoami: "npx --yes wrangler whoami", login: "npx --yes wrangler login", url: /https:\/\/[\w.-]+\.pages\.dev\S*/, note: "Fast static sites on a global edge" },
  netlify: { name: "Netlify", deploy: "npx --yes netlify-cli deploy --prod", whoami: "npx --yes netlify-cli status", login: "npx --yes netlify-cli login", url: /https:\/\/[\w.-]+\.netlify\.app\S*/, note: "Static sites with forms and functions" },
  github: { name: "GitHub Pages", deploy: "npx --yes gh-pages -d dist", whoami: "gh auth status", login: "gh auth login --web", url: /https:\/\/[\w.-]+\.github\.io\S*/, note: "Free hosting from your repository" },
};
const LIVE = /https:\/\/[\w.-]+\.(?:vercel\.app|pages\.dev|netlify\.app|github\.io)\S*/g;
const Mark = ({ id, size = 18 }: { id: Pid; size?: number }) => (id === "netlify" ? <Favicon host="netlify.com" size={size} /> : <Brand id={id} size={size} />);
type Auth = { state: "unknown" | "checking" | "in" | "out"; who?: string };

export function Deploy() {
  const projects = useStore((s) => s.projects);
  const projectId = useStore((s) => s.projectId);
  const active = useStore((s) => s.active);
  const threads = useStore((s) => s.threads);
  const thread = active.startsWith("thread:") ? threads[active.slice(7)] : undefined;
  const p = projects.find((x) => x.id === (thread?.projectId ?? projectId)) ?? projects[0];
  const cwd = thread?.cwd || p?.path || "";
  const [pid, setPid] = useState<Pid>(() => (localStorage.getItem("zero.deploy") as Pid) || "vercel");
  const [auth, setAuth] = useState<Record<string, Auth>>({});
  const [info, setInfo] = useState<{ framework: string; build: string; out: string } | null>(null);
  const [note, setNote] = useState("");
  const [manual, setManual] = useState<{ st: "idle" | "running" | "ok" | "fail"; log: string[]; url: string }>({ st: "idle", log: [], url: "" });
  const runs = useRef<Record<string, (ev: { type: string; text?: string; code?: number }) => void>>({});

  useEffect(() => termApi.onEvent((ev) => runs.current[ev.id]?.(ev)), []);
  useEffect(() => { try { localStorage.setItem("zero.deploy", pid); } catch { /* private */ } }, [pid]);

  // What is this project? Framework and build command from package.json.
  useEffect(() => {
    if (!cwd) return;
    const sep = cwd.includes("\\") ? "\\" : "/";
    void fsApi.read(cwd + sep + "package.json").then((r) => {
      const pkg = JSON.parse(r.text ?? "{}") as { scripts?: Record<string, string>; dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      const framework = deps.next ? "Next.js" : deps.astro ? "Astro" : deps["@sveltejs/kit"] ? "SvelteKit" : deps.nuxt ? "Nuxt" : deps.vite ? "Vite" : deps["react-scripts"] ? "Create React App" : "Node";
      const out = deps.next ? ".next" : deps.astro || deps.vite ? "dist" : "build";
      setInfo({ framework, build: pkg.scripts?.build ? "npm run build" : "none", out });
    }, () => setInfo({ framework: "Static site", build: "none", out: "." }));
  }, [cwd]);

  /** Run a command quietly and collect its output. */
  const runQuiet = (cmd: string) => new Promise<{ code: number; out: string }>((resolve) => {
    const id = "dq" + Date.now() + Math.random().toString(36).slice(2, 6);
    let out = "";
    runs.current[id] = (ev) => { if (ev.type === "data") out += ev.text ?? ""; else { delete runs.current[id]; resolve({ code: ev.code ?? 1, out }); } };
    void termApi.run(id, cwd, cmd);
    setTimeout(() => { if (runs.current[id]) { delete runs.current[id]; resolve({ code: 1, out }); } }, 45000);
  });
  // Sign-in status comes from the credentials each CLI saved. No CLI runs here, so nothing ever opens a
  // browser login by itself; that only happens when the user presses Sign in.
  const check = async (_id?: Pid) => {
    const api = (window.zero as unknown as { deploy?: { auth: () => Promise<Record<Pid, { in: boolean; who?: string }>> } } | undefined)?.deploy;
    if (!api) return;
    const r = await api.auth().catch(() => null);
    if (r) setAuth(Object.fromEntries((Object.keys(PROVIDERS) as Pid[]).map((id) => [id, { state: r[id]?.in ? "in" : "out", who: r[id]?.who }])) as Record<string, Auth>);
  };
  useEffect(() => { void check(); const f = () => void check(); window.addEventListener("focus", f); return () => window.removeEventListener("focus", f); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = async (id: Pid) => {
    const { runInShell } = await import("./Terminal");
    runInShell(PROVIDERS[id].login, cwd);
    useStore.getState().toast({ title: `Sign in to ${PROVIDERS[id].name}`, body: "Finish in the browser window that opens, then come back here.", tone: "ask" });
    setAuth((a) => ({ ...a, [id]: { state: "unknown" } }));
  };

  // Live URLs already in this thread (from earlier deploys).
  const lives = useMemo(() => {
    const seen = new Set<string>();
    for (const t of thread?.turns ?? []) if (t.role === "assistant") for (const b of t.blocks) { const txt = b.k === "tool" ? b.output ?? "" : b.k === "text" ? b.text : ""; for (const m of txt.matchAll(LIVE)) seen.add(m[0].replace(/[).,]+$/, "")); }
    return [...seen].slice(-4).reverse();
  }, [thread?.turns]);

  const ask = () => {
    if (!thread) return;
    const pr = PROVIDERS[pid], a = auth[pid];
    const ctx = [
      `Deploy this project to ${pr.name}.`,
      `Project: ${p?.name ?? "this project"} at ${cwd}${p?.branch ? `, branch ${p.branch}` : ""}. Framework: ${info?.framework ?? "unknown"}; build: ${info?.build ?? "unknown"}; output: ${info?.out ?? "unknown"}.`,
      a?.state === "in" ? `I'm signed in to ${pr.name}${a.who ? ` as ${a.who}` : ""}.` : a?.state === "out" ? `I'm not signed in to ${pr.name} yet: run \`${pr.login}\` for me and wait for me to finish signing in.` : `Check I'm signed in with \`${pr.whoami}\` first; if not, run \`${pr.login}\` and wait for me.`,
      "Steps: run the build and fix any errors; deploy (non-interactive flags, production); open the live URL with the browser tool and check it loads on desktop and mobile; then give me the URL and anything I need to set (env vars, domain).",
      ...(note.trim() ? [`Also: ${note.trim()}`] : []),
    ].join("\n");
    useStore.getState().send(thread.id, ctx);
    setNote("");
  };

  const runMyself = () => {
    const id = "dm" + Date.now();
    const pr = PROVIDERS[pid];
    setManual({ st: "running", log: [`$ ${pr.deploy}`], url: "" });
    runs.current[id] = (ev) => {
      if (ev.type === "data") setManual((m) => ({ ...m, log: [...m.log, ...(ev.text ?? "").replace(/\x1b\[[0-9;]*m/g, "").split("\n").filter(Boolean)].slice(-120), url: m.url || ((ev.text ?? "").match(pr.url)?.[0] ?? "") }));
      else { delete runs.current[id]; setManual((m) => ({ ...m, st: ev.code === 0 ? "ok" : "fail" })); }
    };
    void termApi.run(id, cwd, pr.deploy);
  };
  const preview = (url: string) => { const s = useStore.getState(); s.set({ dock: { ...s.dock, tab: "browser", urls: { ...(s.dock.urls ?? {}), [active.slice(7)]: url } } }); };

  const a = auth[pid];
  return (
    <div className="dpx">
      <div className="dpx-proj">
        <div className="l"><b className="trunc">{thread?.projectId === "__chat" ? (cwd.split(/[\/]/).pop() || "This chat") : p?.name ?? "No project"}</b><span>{info ? `${info.framework} · build ${info.build === "none" ? "not needed" : info.build}` : "Reading project…"}{p?.branch && thread?.projectId !== "__chat" ? ` · ${p.branch}` : ""}</span></div>
      </div>

      <div className="dpx-list" role="radiogroup" aria-label="Where to deploy">
        {(Object.keys(PROVIDERS) as Pid[]).map((id) => {
          const st = auth[id];
          return (
            <button key={id} role="radio" aria-checked={pid === id} className={`dpx-p ${pid === id ? "on" : ""}`} onClick={() => setPid(id)}>
              {pid === id && <motion.span layoutId="dpx-on" className="dpx-on" transition={spring} />}
              <span className="dpx-mark"><Mark id={id} /></span>
              <span className="dpx-tx"><b>{PROVIDERS[id].name}</b><span className={st?.state === "in" ? "ok" : ""}>{st?.state === "in" ? <><Icon i={Tick02Icon} size={11} /> Signed in{st.who ? ` as ${st.who}` : ""}</> : st?.state === "out" ? "Not signed in" : st?.state === "checking" ? <Shimmer>Checking sign-in</Shimmer> : PROVIDERS[id].note}</span></span>
            </button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {a?.state === "out" && (
          <motion.div className="dpx-login" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            <span>Sign in to {PROVIDERS[pid].name} once and every deploy after that just works.</span>
            <button className="btn sm" onClick={() => void login(pid)}><Icon i={Login03Icon} size={12} /> Sign in</button>
            <button className="ib sm" title="Check again" onClick={() => void check(pid)}><Icon i={RefreshIcon} size={12} /></button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="dpx-ask">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder={`Anything the agent should know? A domain, env vars, a preview deploy…`} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) ask(); }} />
        <button className="dpx-go" onClick={ask} disabled={!thread || thread.status === "running"}>
          {thread?.status === "running" ? <><Icon i={Loading03Icon} size={14} className="spin" /> Agent is working</> : <><Icon i={Rocket01Icon} size={14} /> Ask the agent to deploy</>}
        </button>
        <span className="dpx-hint">The agent builds it, checks your login, deploys to {PROVIDERS[pid].name}, opens the live site to verify it, then reports back here.</span>
      </div>

      {lives.length > 0 && (
        <div className="dpx-sec">
          <div className="dpx-h">Live from this thread</div>
          {lives.map((u) => (
            <div key={u} className="dpx-live"><span className="dot ok" /><button className="trunc" onClick={() => preview(u)}>{u.replace(/^https:\/\//, "")}</button><a className="ib sm" href={u} target="_blank" rel="noreferrer" title="Open in browser"><Icon i={ArrowUpRight01Icon} size={12} /></a></div>
          ))}
        </div>
      )}

      <div className="dpx-sec">
        <div className="dpx-h">Or run it yourself <button className="dpx-run" onClick={runMyself} disabled={manual.st === "running" || !isDesktop}>{manual.st === "running" ? <Shimmer>Deploying…</Shimmer> : <><Icon i={ComputerTerminal01Icon} size={12} /> {PROVIDERS[pid].deploy.replace("npx --yes ", "")}</>}</button></div>
        <AnimatePresence initial={false}>
          {manual.st !== "idle" && (
            <motion.div className="dpx-log" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}>
              {manual.log.slice(-14).map((l, i) => <div key={i} className={/error|fail/i.test(l) ? "err" : /success|complete|ready|✨/i.test(l) ? "ok" : ""}>{l}</div>)}
              {manual.url && <div className="dpx-live"><Icon i={Tick02Icon} size={12} /><button className="trunc" onClick={() => preview(manual.url)}>{manual.url.replace(/^https:\/\//, "")}</button></div>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
