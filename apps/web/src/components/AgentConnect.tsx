import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Tick02Icon, Loading03Icon, Key01Icon, ArrowUpRight01Icon, Download04Icon, RefreshIcon, AlertCircleIcon, ViewOffSlashIcon, Delete02Icon, Add01Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Brand } from "../brand";
import { useStore } from "../store";
import { keysApi, isDesktop, loginApi, type AuthState } from "../bridge";
import { useUsage } from "./Usage";
import { authApi, termApi } from "../bridge2";
import { PROVIDERS } from "../data";
import { Segmented, spring } from "../ui";
import { Shimmer } from "../effects";
import { sound } from "../sound";

const SUB_LABEL: Record<string, string> = { claude: "Claude Pro / Max", codex: "ChatGPT Plus / Pro", gemini: "Google account", opencode: "OpenCode Zen", ollama: "Local" };
const KEY_LABEL: Record<string, string> = { claude: "Anthropic API key", codex: "OpenAI API key", gemini: "Gemini API key", opencode: "OpenRouter API key", ollama: "" };
const KEY_HINT: Record<string, string> = { claude: "sk-ant-…", codex: "sk-…", gemini: "AIza…", opencode: "sk-or-…", ollama: "" };

type St = AuthState & { checking?: boolean; waiting?: boolean };

function AgentCard({ id, compact }: { id: string; compact?: boolean }) {
  const s = useStore();
  const p = PROVIDERS.find((x) => x.key === id)!;
  const info = s.agents.find((a) => a.id === id);
  const method = s.prefs.authMethods?.[id] ?? "subscription";
  const [st, setSt] = useState<St>({ signedIn: false, checking: true });
  const [key, setKey] = useState("");
  const [saved, setSaved] = useState<{ last4: string } | null>(null);
  const [install, setInstall] = useState<{ running: boolean; log: string[]; ok?: boolean } | null>(null);
  const poll = useRef(0);
  const runId = useRef("");

  const check = useCallback(async () => { setSt((x) => ({ ...x, checking: true })); const r = await authApi.status(id); setSt((x) => ({ ...r, waiting: x.waiting && !r.signedIn })); return r; }, [id]);
  useEffect(() => { if (info?.installed) check(); keysApi.status().then((k) => setSaved(k[id] ?? null)); }, [info?.installed, method, check, id]);
  useEffect(() => () => clearInterval(poll.current), []);
  useEffect(() => termApi.onEvent((ev) => {
    if (ev.id !== runId.current) return;
    if (ev.type === "data") setInstall((x) => x && { ...x, log: [...x.log, ...ev.text!.split("\n").filter(Boolean)].slice(-6) });
    else { setInstall((x) => x && { ...x, running: false, ok: ev.code === 0 }); if (ev.code === 0) { sound("done"); s.detectAgents(); } }
  }), [s]);

  const setMethod = (m: "subscription" | "apikey") => { s.setPrefs({ authMethods: { ...(s.prefs.authMethods ?? {}), [id]: m } }); keysApi.setMethod(id, m); };
  const [flow, setFlow] = useState<{ step: "starting" | "browser" | "code" | "verifying" | "error"; url?: string; message?: string } | null>(null);
  const [code, setCode] = useState("");
  const [adding, setAdding] = useState<{ dir: string; id: string } | null>(null);
  useEffect(() => loginApi.onEvent((ev) => {
    if (ev.id !== id) return;
    if (ev.type === "url") setFlow((f) => ({ step: f?.step === "code" ? "code" : "browser", url: ev.url }));
    else if (ev.type === "prompt") setFlow((f) => ({ ...(f ?? {}), step: "code" }));
    else if (ev.type === "done") {
      setFlow(null); setCode("");
      if (adding) { setAdding(null); sound("done"); s.toast({ title: "Account added", body: `You can pick it in the model menu, or let Auto balance between your ${p.name} accounts.`, tone: "ok" }); window.dispatchEvent(new Event("zero:usage-refresh")); return; }
      check().then((r) => { if (r.signedIn) { sound("done"); s.toast({ title: `${p.name} connected`, body: r.account ?? r.method ?? undefined, tone: "ok" }); } });
    } else if (ev.type === "error") setFlow((f) => ({ ...(f ?? {}), step: "error", message: ev.message }));
  }), [id, check, p.name, s, adding]);
  const startInApp = async (accountDir?: string) => { setFlow({ step: "starting" }); setCode(""); await loginApi.start(id, accountDir); };
  const addAccount = async () => {
    const z = (window.zero as unknown as { accounts?: { create: (a: string) => Promise<{ id: string; dir: string }> } } | undefined)?.accounts;
    if (!z) return;
    const a = await z.create(id);
    const n = (s.prefs.accounts ?? []).filter((x) => x.agent === id).length + 2;
    s.setPrefs({ accounts: [...(s.prefs.accounts ?? []), { id: a.id, agent: id as "claude" | "codex", label: `Account ${n}`, dir: a.dir }] });
    setAdding(a);
    await startInApp(a.dir);
  };
  const cancelAdd = () => { if (adding) { s.setPrefs({ accounts: (s.prefs.accounts ?? []).filter((x) => x.id !== adding.id) }); (window.zero as unknown as { accounts: { remove: (d: string) => Promise<boolean> } }).accounts.remove(adding.dir); setAdding(null); } };
  const submitCode = async () => { if (!code.trim()) return; setFlow((f) => ({ ...(f ?? {}), step: "verifying" })); await loginApi.code(id, code.trim()); };
  const cancelFlow = () => { loginApi.cancel(id); setFlow(null); setCode(""); cancelAdd(); };

  const signIn = async () => {
    if (loginApi.inApp(id) && isDesktop) return startInApp();
    await authApi.login(id);
    setSt((x) => ({ ...x, waiting: true }));
    clearInterval(poll.current);
    let n = 0;
    poll.current = window.setInterval(async () => {
      const r = await check();
      if (r.signedIn || ++n > 90) { clearInterval(poll.current); if (r.signedIn) { sound("done"); s.toast({ title: `${p.name} connected`, body: r.method ?? undefined, tone: "ok" }); } }
    }, 2000);
  };
  const saveKey = async () => { const k = await keysApi.set(id, key); setSaved(k[id] ?? null); setKey(""); sound("done"); check(); };
  const runInstall = () => {
    runId.current = "install-" + id + Date.now();
    setInstall({ running: true, log: [`$ ${p.install}`] });
    authApi.install(id, runId.current);
  };

  const installed = info?.installed;
  const detecting = !s.agents.length;
  const ok = installed && st.signedIn;
  return (
    <motion.div className={`ac ${ok ? "ok" : ""} ${compact ? "compact" : ""}`} layout transition={spring}>
      <div className="ac-top">
        <Brand id={p.brand} size={compact ? 18 : 22} tile />
        <div className="l">
          <div className="n">{p.name}</div>
          <div className="d">{installed ? info?.version : detecting ? "Checking…" : "Not found on PATH"}</div>
        </div>
        <AnimatePresence mode="wait">
          <motion.span key={detecting ? "d" : ok ? "ok" : st.waiting ? "w" : installed ? "out" : "x"} className={`acct-st ${ok ? "ok" : st.waiting ? "wait" : ""}`} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={spring}>
            {detecting ? <><Icon i={Loading03Icon} size={12} className="spin" /> Checking</> : ok ? <><Icon i={Tick02Icon} size={12} /> Connected</> : st.waiting ? <><Icon i={Loading03Icon} size={12} className="spin" /> Waiting</> : installed ? (st.checking ? "Checking sign-in" : "Signed out") : "Not installed"}
          </motion.span>
        </AnimatePresence>
      </div>

      {detecting ? (
        <div className="ac-body"><div className="ac-d"><Shimmer>Looking for {p.name} on this computer…</Shimmer></div></div>
      ) : !installed ? (
        <div className="ac-body">
          {install ? (
            <div className="ac-log">
              {install.log.map((l, i) => <div key={i} className="trunc">{l}</div>)}
              {install.running ? <div className="muted"><Icon i={Loading03Icon} size={11} className="spin" /> Installing…</div> : install.ok ? <div className="add">Installed. Now connect it.</div> : <div className="del"><Icon i={AlertCircleIcon} size={11} /> Install failed. See the log above.</div>}
            </div>
          ) : <div className="ac-d">{p.desc}</div>}
          <button className="btn ink ac-main" onClick={runInstall} disabled={install?.running || !isDesktop}><Icon i={Download04Icon} size={13} /> {install?.running ? "Installing" : `Install ${p.name}`}</button>
        </div>
      ) : id === "ollama" ? (
        <div className="ac-body"><div className="ac-d">Runs models on this machine. No account needed.</div></div>
      ) : (
        <div className="ac-body">
          <Segmented id={"m-" + id} value={method} onChange={setMethod} options={[{ value: "subscription", label: SUB_LABEL[id] }, { value: "apikey", label: "API key" }]} />
          <AnimatePresence mode="wait" initial={false}>
            {method === "subscription" ? (
              <motion.div key="sub" className="ac-pane" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {st.signedIn && !flow ? (
                  <Accounts agent={id} primary={st.account ?? st.method ?? "Signed in"} onCheck={check} onAdd={loginApi.inApp(id) && isDesktop && (id === "claude" || id === "codex") ? addAccount : undefined} />
                ) : flow ? (
                  <div className="ac-flow">
                    <div className="ac-steps">
                      <span className={`ac-step ${flow.step === "starting" || flow.step === "browser" ? "now" : "done"}`}><i>1</i>Sign in in your browser</span>
                      <span className={`ac-step ${flow.step === "code" || flow.step === "error" ? "now" : flow.step === "verifying" ? "done" : ""}`}><i>2</i>{id === "claude" ? "Paste the code" : "Approve access"}</span>
                      <span className={`ac-step ${flow.step === "verifying" ? "now" : ""}`}><i>3</i>Connected</span>
                    </div>
                    {adding && <div className="ac-d">Signing in a second {p.name} account. Use a different login than your current one.</div>}
                    {flow.step === "starting" && <div className="ac-d"><Shimmer>Starting {p.name} sign-in…</Shimmer></div>}
                    {(flow.step === "browser" || flow.step === "code" || flow.step === "error") && id === "claude" && (
                      <div className="ac-code">
                        <input autoFocus value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitCode()} placeholder="Paste the code from the Claude page" spellCheck={false} />
                        <button className="btn ink sm" disabled={!code.trim()} onClick={submitCode}>Connect</button>
                      </div>
                    )}
                    {flow.step === "browser" && id !== "claude" && <div className="ac-d"><Shimmer>Waiting for you to approve in the browser…</Shimmer></div>}
                    {flow.step === "verifying" && <div className="ac-d"><Shimmer>Verifying with {p.name}…</Shimmer></div>}
                    {flow.step === "error" && <div className="ac-err"><Icon i={AlertCircleIcon} size={12} /> {flow.message ?? "Sign-in failed."} <button className="lnk" onClick={() => void startInApp(adding?.dir)}>Start again</button></div>}
                    <div className="ac-row">
                      {flow.url && <button className="lnk ac-reopen" title={flow.url} onClick={() => window.open(flow.url, "_blank")}><Icon i={ArrowUpRight01Icon} size={12} /> Browser didn&apos;t open? Open the page</button>}
                      <span className="grow" />
                      <button className="btn ghost sm" onClick={cancelFlow}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  st.waiting ? (
                    <div className="ac-wait"><span className="spinner" /><span className="tx">Finish signing in in the window that opened.</span><button className="lnk" onClick={check}>I&apos;m done</button></div>
                  ) : (
                    <button className="btn ink ac-main" onClick={signIn}><Brand id={p.brand} size={14} /> <span className="trunc">Sign in with {SUB_LABEL[id]}</span></button>
                  )
                )}
              </motion.div>
            ) : (
              <motion.div key="key" className="ac-pane" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {saved && !key ? (
                  <div className="ac-row"><span className="ac-acc"><Icon i={Key01Icon} size={12} /> {KEY_LABEL[id]} ····{saved.last4}</span><button className="btn ghost sm" onClick={() => setSaved(null)}>Replace</button></div>
                ) : (
                  <div className="ac-key">
                    <Icon i={ViewOffSlashIcon} size={13} className="muted" />
                    <input type="password" autoComplete="off" spellCheck={false} placeholder={`${KEY_LABEL[id]} (${KEY_HINT[id]})`} value={key} onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => e.key === "Enter" && key.trim() && saveKey()} />
                    <button className="btn ink sm" disabled={!key.trim()} onClick={saveKey}>Save</button>
                  </div>
                )}
                <div className="ac-note">Stored encrypted with your system keychain. Only passed to {p.name} when it runs.</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}

/** The default sign-in plus any extra subscriptions, with each one's plan and current limit. */
function Accounts({ agent, primary, onCheck, onAdd }: { agent: string; primary: string; onCheck: () => void; onAdd?: () => void }) {
  const s = useStore();
  const { u } = useUsage(30);
  const extra = (s.prefs.accounts ?? []).filter((a) => a.agent === agent);
  const info = (accId: string) => u?.accounts?.find((a) => a.id === accId);
  const Row = ({ accId, label, sub, editable }: { accId: string; label: string; sub?: string; editable?: boolean }) => {
    const i = info(accId);
    const top = i?.windows.reduce<number>((m, w) => Math.max(m, w.used), 0) ?? 0;
    return (
      <div className="acc-row">
        <span className={`acc-ring ${top >= 90 ? "crit" : top >= 70 ? "warn" : ""}`} style={{ ["--p" as string]: String(top) }} title={i?.windows.map((w) => `${w.label}: ${w.used}%`).join("\n")} />
        <div className="l">
          {editable ? <input className="acc-name" value={label} onChange={(e) => s.setPrefs({ accounts: (s.prefs.accounts ?? []).map((a) => (a.id === accId ? { ...a, label: e.target.value } : a)) })} /> : <b>{label}</b>}
          <span>{i?.plan ? i.plan[0].toUpperCase() + i.plan.slice(1) : i && !i.signedIn ? "Not signed in" : ""}{sub ? ` · ${sub}` : ""}{i?.windows.length ? ` · ${top}% used` : ""}</span>
        </div>
        {editable && <button className="ib sm" title="Remove this account" onClick={() => { s.setPrefs({ accounts: (s.prefs.accounts ?? []).filter((a) => a.id !== accId) }); void (window.zero as unknown as { accounts: { remove: (d: string) => Promise<boolean> } }).accounts.remove(extra.find((a) => a.id === accId)!.dir); }}><Icon i={Delete02Icon} size={12} /></button>}
      </div>
    );
  };
  return (
    <div className="accs">
      <Row accId={agent} label="Default" sub={primary} />
      {extra.map((a) => <Row key={a.id} accId={a.id} label={a.label} editable />)}
      <div className="ac-row">
        {onAdd && <button className="btn ghost sm" onClick={onAdd}><Icon i={Add01Icon} size={12} /> Add another account</button>}
        <span className="grow" />
        <button className="btn ghost sm" onClick={onCheck}><Icon i={RefreshIcon} size={12} /> Check</button>
      </div>
    </div>
  );
}

export function AgentConnect({ compact, only }: { compact?: boolean; only?: string[] }) {
  const s = useStore();
  useEffect(() => { if (!s.agents.length) s.detectAgents(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ids = (only ?? PROVIDERS.map((p) => p.key));
  return <div className={`ac-grid ${compact ? "compact" : ""}`}>{ids.map((id) => <AgentCard key={id} id={id} compact={compact} />)}</div>;
}

/** Key used for image generation (OpenAI), separate from agent sign-in. */
export function ImageKey() {
  const [saved, setSaved] = useState<{ last4: string } | null>(null);
  const [key, setKey] = useState("");
  useEffect(() => { keysApi.status().then((k) => setSaved(k.openai ?? null)); }, []);
  return saved && !key ? (
    <div className="ac-row"><span className="ac-acc"><Icon i={Key01Icon} size={12} /> OpenAI key ····{saved.last4}</span><button className="btn ghost sm" onClick={() => setSaved(null)}>Replace</button></div>
  ) : (
    <div className="ac-key"><Icon i={Key01Icon} size={13} className="muted" /><input type="password" placeholder="OpenAI API key for image generation (sk-…)" value={key} onChange={(e) => setKey(e.target.value)} /><button className="btn ink sm" disabled={!key.trim()} onClick={async () => { const k = await keysApi.set("openai", key); setSaved(k.openai ?? null); setKey(""); }}>Save</button></div>
  );
}
