import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Search01Icon, Tick02Icon, AlertCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Brand } from "../brand";
import { PROVIDERS, MODELS, EFFORTS, AUTO } from "../data";
import { useStore, modelOf } from "../store";
import { EffortBars } from "../effects";
import { spring } from "../ui";
import { useUsage } from "./Usage";
import { contextTokens } from "../compact";
import type { AiTurn } from "../store";

const tone = (p: number) => (p >= 90 ? "crit" : p >= 70 ? "warn" : "ok");

/** Keyboard-first model list: Auto on top, then each agent's models and, when you have several, its plans. */
export function ModelPicker({ onClose }: { onClose: () => void }) {
  const { model, effort, set, agents, prefs, setPrefs } = useStore();
  const { u } = useUsage(30);
  const [q, setQ] = useState("");
  const [kb, setKb] = useState(0);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { inp.current?.focus(); }, []);
  const installed = (k: string) => !agents.length || agents.some((a) => a.id === k && a.installed);
  const list = useMemo(() => { const s = q.trim().toLowerCase(); return [AUTO, ...MODELS].filter((m) => !s || `${m.name} ${m.note} ${m.provider}`.toLowerCase().includes(s)); }, [q]);
  useEffect(() => { setKb(Math.max(0, list.findIndex((m) => m.id === model))); }, [list, model]);
  const [confirm, setConfirm] = useState<{ id: string; tokens: number; sameProvider: boolean } | null>(null);
  const [never, setNever] = useState(false);
  const commit = (id: string) => { if (never) setPrefs({ hideSwitchCost: true }); set({ model: id }); onClose(); };
  // Switching model mid-conversation costs more on the next message: each model has its own prompt cache.
  const pick = (id: string) => {
    const st = useStore.getState();
    const th = st.active.startsWith("thread:") ? st.threads[st.active.slice(7)] : undefined;
    const last = th && ([...th.turns].reverse().find((t) => t.role === "assistant") as AiTurn | undefined);
    if (!th || !last || id === "auto" || id === last.model || prefs.hideSwitchCost) return commit(id);
    setConfirm({ id, tokens: contextTokens(th), sameProvider: modelOf(id).provider === modelOf(last.model).provider });
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setKb((k) => Math.min(list.length - 1, k + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setKb((k) => Math.max(0, k - 1)); }
    if (e.key === "Enter" && list[kb]) pick(list[kb].id);
  };
  const cur = modelOf(model);
  const accountsOf = (provider: string) => {
    const extra = (prefs.accounts ?? []).filter((a) => a.agent === provider);
    if (!extra.length) return [];
    return [{ id: provider, label: "Default" }, ...extra.map((a) => ({ id: a.id, label: a.label }))].map((a) => {
      const use = u?.accounts?.find((x) => x.id === a.id);
      return { ...a, used: use?.windows.length ? Math.max(...use.windows.map((w) => w.used)) : null, plan: use?.plan };
    });
  };
  const showAuto = list[0]?.id === "auto";
  let idx = showAuto ? 0 : -1;
  if (confirm) {
    const to = modelOf(confirm.id);
    const k = confirm.tokens >= 1000 ? `${Math.round(confirm.tokens / 100) / 10}K` : String(confirm.tokens);
    return (
      <motion.div className="mp mp-warn" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
        <div className="mp-warn-h"><Icon i={AlertCircleIcon} size={15} /><b>Switch to {to.name}?</b></div>
        <p>{confirm.sameProvider
          ? <>Each model keeps its own cache, so {to.name}'s next reply reads the whole conversation again (about <b>{k} tokens</b>) at full price. Later replies are cached as usual.</>
          : <>{to.name} can't continue the other agent's session, so Zero hands over a summary of this conversation plus your attached files. The next message costs a fresh read (about <b>{k} tokens</b> before the summary), and some detail stays behind.</>}</p>
        <label className="mp-never"><input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} /> Don't show this again</label>
        <div className="mp-warn-f">
          <button className="btn sm ghost" onClick={() => setConfirm(null)}>Cancel</button>
          <button className="btn sm ink" autoFocus onClick={() => commit(confirm.id)}>Switch</button>
        </div>
      </motion.div>
    );
  }
  return (
    <div className="mp">
      <div className="mp-search"><Icon i={Search01Icon} size={13} /><input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key} placeholder="Model" /></div>
      <div className="mp-list">
        {showAuto && (
          <button className="mrow" title="Picks the best model and plan for each message" onMouseMove={() => setKb(0)} onClick={() => pick("auto")}>
            {kb === 0 && <motion.span layoutId="mp-hl" className="hl" transition={spring} />}
            <Brand id="auto" size={14} />
            <span className="trunc">Auto</span>
            <span className="ck">{model === "auto" && <Icon i={Tick02Icon} size={13} stroke={2} />}</span>
          </button>
        )}
        {PROVIDERS.map((p) => {
          const ms = list.filter((m) => m.provider === p.key && m.id !== "auto");
          if (!ms.length) return null;
          const ok = installed(p.key);
          const accts = accountsOf(p.key);
          const active = prefs.activeAccount?.[p.key] ?? p.key;
          return (
            <div key={p.key}>
              <div className="mp-g">{p.name}{!ok && <span className="st">not installed</span>}</div>
              {accts.length > 0 && (
                <div className="mp-accts">
                  {accts.map((a) => (
                    <button key={a.id} className={`mp-acct ${active === a.id ? "on" : ""} ${a.used !== null ? tone(a.used) : ""}`} title={a.used !== null ? `${a.used}% of the plan used` : "No limit data yet"} onClick={() => setPrefs({ activeAccount: { ...(prefs.activeAccount ?? {}), [p.key]: a.id } })}>
                      {active === a.id && <motion.span layoutId={`acct-${p.key}`} className="bg" transition={spring} />}
                      <span className="trunc">{a.label}</span>{a.used !== null && <span className="u">{100 - a.used}%</span>}
                    </button>
                  ))}
                </div>
              )}
              {ms.map((m) => {
                const i = ++idx;
                return (
                  <button key={m.id} className={`mrow ${ok ? "" : "off"}`} title={m.note} onMouseMove={() => setKb(i)} onClick={() => pick(m.id)}>
                    {kb === i && <motion.span layoutId="mp-hl" className="hl" transition={spring} />}
                    <Brand id={m.brand} size={14} />
                    <span className="trunc">{m.name}</span>
                    {m.tag && <span className={`tag ${m.tag}`}>{m.tag}</span>}
                    <span className="ck">{m.id === model && <Icon i={Tick02Icon} size={13} stroke={2} />}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      {model === "auto" && (
        <div className="mp-bias">
          <span>Auto prefers</span>
          <div className="effort">
            {([["quality", "Quality"], ["balanced", "Balanced"], ["save", "Save usage"]] as const).map(([k, l]) => (
              <button key={k} className={(prefs.autoBias ?? "balanced") === k ? "on" : ""} onClick={() => setPrefs({ autoBias: k })}>
                {(prefs.autoBias ?? "balanced") === k && <motion.span layoutId="bias-thumb" className="thumb" transition={spring} />}
                <span>{l}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="mp-foot">
        <span className="mp-eff-l"><EffortBars effort={effort} size={10} /></span>
        <div className={`effort ${cur.effort ? "" : "disabled"}`}>
          {EFFORTS.map((e) => (
            <button key={e} className={e === effort ? "on" : ""} onClick={() => set({ effort: e })}>
              {e === effort && <motion.span layoutId="effort-thumb" className="thumb" transition={spring} />}
              <span>{e}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
