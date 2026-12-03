/* Usage: live subscription limits and 30 days of token activity, read from the agents' own logs. */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, animate } from "motion/react";
import { RefreshIcon, ArrowUpRight01Icon, Clock01Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Brand } from "../brand";
import { native } from "../bridge";
import { useStore, modelOf } from "../store";
import { Popover, Segmented, spring } from "../ui";

export type Window = { id: string; label: string; minutes: number; used: number; resetsAt: number | null };
export type Limits = { plan: string | null; windows: Window[]; error?: string; asOf?: number } | null;
export type ModelUse = { provider: "claude" | "codex"; model: string; in: number; out: number; cr: number; cw: number; total: number; calls: number; last: number };
export type UsageSummary = {
  generatedAt: number; days: { date: number; claude: number; codex: number }[]; models: ModelUse[]; hours: number[];
  totals: { input: number; output: number; cacheRead: number; cacheWrite: number; sessions: number; calls: number };
  limits: { claude: Limits; codex: Limits }; sources: { claude: number; codex: number };
  accounts?: AccountUse[];
};
export type AccountUse = { id: string; agent: "claude" | "codex"; label: string; signedIn: boolean; plan: string | null; windows: Window[]; error?: string; asOf?: number; tokens: number };

/* ---- one shared, self-refreshing source ---- */
const api = (native as unknown as { usage?: { summary: (d: number, accts: unknown[]) => Promise<UsageSummary> } } | undefined)?.usage;
const DAY = 864e5;
let data: Record<number, UsageSummary | undefined> = {};
let loading = false;
const subs = new Set<() => void>();
const ping = () => subs.forEach((f) => f());
async function load(days: number) {
  if (loading) return; loading = true; ping();
  try { data = { ...data, [days]: api ? await api.summary(days, useStore.getState().prefs.accounts ?? []) : undefined }; } catch { /* keep the last good numbers */ }
  loading = false; ping();
}
/** The freshest 30-day summary, for Auto routing outside React. */
export const latestUsage = () => data[30] ?? data[7];

export function useUsage(days = 30) {
  const snap = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => data[days]);
  const busy = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => loading);
  useEffect(() => {
    if (!data[days] || Date.now() - data[days]!.generatedAt > 60_000) void load(days);
    const t = setInterval(() => { if (document.visibilityState === "visible") void load(days); }, 90_000);
    const r = () => void load(days);
    window.addEventListener("zero:usage-refresh", r);
    return () => { clearInterval(t); window.removeEventListener("zero:usage-refresh", r); };
  }, [days]);
  return { u: snap, busy, refresh: () => load(days) };
}

/* ---- formatting ---- */
export const fmtTok = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : String(Math.round(n)));
export const fmtReset = (t: number | null) => {
  if (!t) return "";
  const m = Math.max(0, Math.round((t - Date.now()) / 6e4));
  if (m < 60) return `resets in ${m}m`;
  if (m < 1440) return `resets in ${Math.floor(m / 60)}h ${m % 60}m`;
  return `resets ${new Date(t).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}`;
};
const tone = (p: number) => (p >= 90 ? "crit" : p >= 70 ? "warn" : "ok");
const PLAN: Record<string, string> = { pro: "Pro", max: "Max", team: "Team", enterprise: "Enterprise", free: "Free", plus: "Plus" };
const prettyModel = (id: string) => { const m = modelOf(id); return m && m.id === id ? m.name : id.replace(/^claude-/, "Claude ").replace(/-(\d+)-(\d+)$/, " $1.$2").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()); };

function Count({ to, f = fmtTok }: { to: number; f?: (n: number) => string }) {
  const el = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  useEffect(() => { const c = animate(prev.current, to, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => { if (el.current) el.current.textContent = f(v); } }); prev.current = to; return () => c.stop(); }, [to, f]);
  return <span ref={el}>{f(0)}</span>;
}

export function LimitBar({ w, compact }: { w: Window; compact?: boolean }) {
  return (
    <div className={`lim ${tone(w.used)} ${compact ? "compact" : ""}`}>
      <div className="lim-top"><span className="lim-l">{w.label}</span><span className="lim-v"><Count to={w.used} f={(n) => `${Math.round(n)}%`} /></span></div>
      <div className="lim-track"><motion.i initial={{ width: 0 }} animate={{ width: `${Math.min(100, w.used)}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} /></div>
      {w.resetsAt && <div className="lim-reset"><Icon i={Clock01Icon} size={10} />{fmtReset(w.resetsAt)}</div>}
    </div>
  );
}

function Plan({ id, l, compact, label }: { id: "claude" | "codex"; l: Limits; compact?: boolean; label?: string }) {
  const name = (id === "claude" ? "Claude" : "ChatGPT · Codex") + (label && label !== "Default" ? ` · ${label}` : "");
  return (
    <div className={`plan-c ${compact ? "compact" : ""}`}>
      <div className="plan-h"><Brand id={id === "claude" ? "claudecode" : "codex"} size={compact ? 14 : 18} /><b>{name}</b>{l?.plan && <span className="chip">{PLAN[l.plan] ?? l.plan}</span>}</div>
      {!l ? <div className="plan-none">Not signed in on this computer.</div>
        : l.error ? <div className="plan-none">{l.error}</div>
        : !l.windows.length ? <div className="plan-none">No limits reported yet. Run something first.</div>
        : l.windows.map((w) => <LimitBar key={w.id} w={w} compact={compact} />)}
      {!compact && id === "codex" && l?.asOf && <div className="plan-none">As of your last Codex run, {new Date(l.asOf).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.</div>}
    </div>
  );
}

/* ---- activity chart (stacked bars, Claude + Codex) ---- */
function Activity({ days }: { days: UsageSummary["days"] }) {
  const [hov, setHov] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.claude + d.codex));
  const H = 150;
  const ticks = [0.5, 1].map((f) => max * f);
  const d = hov !== null ? days[hov] : null;
  return (
    <div className="act">
      <div className="act-head">
        <div className="act-legend"><span><i className="c" />Claude</span><span><i className="x" />Codex</span></div>
        <AnimatePresence mode="wait">
          {d ? <motion.span key={hov} className="act-tip" initial={{ opacity: 0, y: 2 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
            <b>{new Date(d.date).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</b> · {fmtTok(d.claude + d.codex)} tokens{d.codex ? ` (${fmtTok(d.codex)} Codex)` : ""}
          </motion.span> : <motion.span key="x" className="act-tip muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>Hover a day</motion.span>}
        </AnimatePresence>
      </div>
      <div className="act-plot" style={{ height: H }} onMouseLeave={() => setHov(null)}>
        {ticks.map((t) => <div key={t} className="act-grid" style={{ bottom: (t / max) * H }}><span>{fmtTok(t)}</span></div>)}
        <div className="act-bars">
          {days.map((x, i) => {
            const c = (x.claude / max) * H, o = (x.codex / max) * H;
            return (
              <div key={x.date} className={`act-col ${hov === i ? "on" : ""} ${hov !== null && hov !== i ? "dim" : ""}`} onMouseEnter={() => setHov(i)}>
                <motion.i className="x" initial={{ height: 0 }} animate={{ height: o }} transition={{ ...spring, delay: i * 0.012 }} />
                <motion.i className="c" initial={{ height: 0 }} animate={{ height: Math.max(x.claude ? 2 : 0, c) }} transition={{ ...spring, delay: i * 0.012 }} />
              </div>
            );
          })}
        </div>
      </div>
      <div className="act-x"><span>{new Date(days[0]?.date ?? 0).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span><span>Today</span></div>
    </div>
  );
}

function Hours({ hours }: { hours: number[] }) {
  const max = Math.max(1, ...hours);
  return (
    <div className="hours">
      {hours.map((h, i) => <span key={i} title={`${i}:00 · ${fmtTok(h)} tokens`} style={{ ["--a" as string]: String(0.08 + (h / max) * 0.92) }} />)}
      <div className="hours-x"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></div>
    </div>
  );
}

export function UsageSettings() {
  const [days, setDays] = useState<"7" | "30">("30");
  const { u, busy, refresh } = useUsage(Number(days));
  const total = u ? u.totals.input + u.totals.output + u.totals.cacheWrite : 0;
  const shown = useMemo(() => (u ? u.days.slice(-Number(days)) : []), [u, days]);
  return (
    <>
      <div className="set-title"><h1>Usage</h1>
        <Segmented id="u-days" value={days} onChange={setDays} options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }]} />
        <button className="btn" onClick={() => void refresh()} disabled={busy}><Icon i={busy ? Loading03Icon : RefreshIcon} size={13} className={busy ? "spin" : ""} /> Refresh</button>
      </div>
      <p className="lead">Your plan limits come live from each provider. Token activity is read from Claude Code’s and Codex’s logs on this computer, so it includes work done outside Zero too.</p>
      {!u ? <div className="u-skel"><span /><span /><span /></div> : (
        <>
          <div className="plans">
            {(u.accounts ?? [{ id: "claude", agent: "claude", label: "Default", signedIn: Boolean(u.limits.claude), plan: u.limits.claude?.plan ?? null, windows: u.limits.claude?.windows ?? [], tokens: 0 }, { id: "codex", agent: "codex", label: "Default", signedIn: Boolean(u.limits.codex), plan: u.limits.codex?.plan ?? null, windows: u.limits.codex?.windows ?? [], tokens: 0 }] as AccountUse[]).map((a) => (
              <Plan key={a.id} id={a.agent} label={a.label} l={a.signedIn ? { plan: a.plan, windows: a.windows, error: a.error, asOf: a.asOf } : null} />
            ))}
          </div>
          <div className="u-stats">
            {[["Tokens", total, "input + output + cache writes"], ["Output", u.totals.output, "what the models wrote"], ["Cache reads", u.totals.cacheRead, "context reused, billed far lower"], ["Sessions", u.totals.sessions, `${u.totals.calls.toLocaleString()} model calls`]].map(([k, v, d], i) => (
              <motion.div key={k as string} className="u-stat" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.05 }}>
                <span className="k">{k}</span><span className="v"><Count to={v as number} f={k === "Sessions" ? (n) => String(Math.round(n)) : fmtTok} /></span><span className="d">{d}</span>
              </motion.div>
            ))}
          </div>
          <div className="set-sec"><div className="h">Activity</div><div className="u-card"><Activity days={shown} /></div></div>
          <div className="set-sec">
            <div className="h">Models</div>
            <div className="u-card u-models">
              {u.models.map((m, i) => (
                <motion.div key={m.provider + m.model} className="um-row" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: i * 0.04 }}>
                  <Brand id={m.provider === "claude" ? "claudecode" : "codex"} size={16} />
                  <div className="um-l"><b>{prettyModel(m.model)}</b><span>{m.calls.toLocaleString()} calls · last used {new Date(m.last).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span></div>
                  <div className="um-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${(m.total / (u.models[0]?.total || 1)) * 100}%` }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1], delay: 0.1 + i * 0.04 }} /></div>
                  <div className="um-n"><b>{fmtTok(m.total)}</b><span>{fmtTok(m.out)} out · {fmtTok(m.cr)} cached</span></div>
                </motion.div>
              ))}
              {!u.models.length && <div className="plan-none" style={{ padding: 16 }}>No model calls in this period.</div>}
            </div>
          </div>
          <div className="set-sec"><div className="h">When you work</div><div className="u-card"><Hours hours={u.hours} /></div></div>
        </>
      )}
    </>
  );
}

/* ---- compact meter in the prompt bar ---- */
export function UsageMeter() {
  const s = useStore();
  const { u, busy, refresh } = useUsage(30);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const prov = modelOf(s.model).provider === "codex" ? "codex" : "claude";
  const lim = u?.limits[prov as "claude" | "codex"];
  const top = lim?.windows.reduce<Window | null>((a, w) => (!a || w.used > a.used ? w : a), null) ?? null;
  const p = top?.used ?? 0;
  const R = 7, C = 2 * Math.PI * R;
  if (!u) return null;
  return (
    <>
      <button ref={btn} className={`umeter ${top ? tone(p) : "none"} ${open ? "on" : ""}`} onClick={() => setOpen((o) => !o)} title={top ? `${top.label}: ${p}% used` : "Usage"}>
        <svg width={18} height={18} viewBox="0 0 18 18">
          <circle cx={9} cy={9} r={R} className="bg" />
          <motion.circle cx={9} cy={9} r={R} className="fg" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - Math.min(100, p) / 100) }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} transform="rotate(-90 9 9)" />
        </svg>
        {top && <span>{p}%</span>}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={btn} place="top-end" width={290} className="um-pop">
        <div className="um-pop-in">
          {(u.accounts ?? []).length ? (u.accounts ?? []).map((a, i) => <div key={a.id}>{i > 0 && <div className="pop-sep" />}<Plan id={a.agent} label={a.label} l={a.signedIn ? { plan: a.plan, windows: a.windows, error: a.error, asOf: a.asOf } : null} compact /></div>) : <><Plan id="claude" l={u.limits.claude} compact /><div className="pop-sep" /><Plan id="codex" l={u.limits.codex} compact /></>}
          <div className="pop-sep" />
          <div className="um-spark">
            <span className="k">Last 14 days</span>
            <div className="sp">{u.days.slice(-14).map((d, i, a) => { const mx = Math.max(1, ...a.map((x) => x.claude + x.codex)); return <motion.i key={d.date} initial={{ height: 0 }} animate={{ height: `${Math.max(4, ((d.claude + d.codex) / mx) * 100)}%` }} transition={{ ...spring, delay: i * 0.02 }} />; })}</div>
            <span className="v">{fmtTok(u.days.slice(-14).reduce((a, d) => a + d.claude + d.codex, 0))}</span>
          </div>
          <div className="um-foot">
            <button className="lnk" onClick={() => void refresh()} disabled={busy}>{busy ? "Refreshing…" : "Refresh"}</button>
            <span className="grow" />
            <button className="lnk" onClick={() => { setOpen(false); s.openSettings("usage"); }}>All usage <Icon i={ArrowUpRight01Icon} size={11} /></button>
          </div>
        </div>
      </Popover>
    </>
  );
}

/** Warns once per window per threshold (80% and 95%), with the real reset time. */
export function UsageAlerts() {
  const { u } = useUsage(30);
  const toast = useStore((s) => s.toast);
  const on = useStore((s) => s.prefs.usageAlerts !== false);
  useEffect(() => {
    if (!u?.accounts || !on) return;
    for (const a of u.accounts) for (const w of a.windows) for (const th of [95, 80]) {
      if (w.used < th) continue;
      const key = `zero-alert:${a.id}:${w.id}:${w.resetsAt ?? 0}:${th}`;
      try { if (localStorage.getItem(key)) break; localStorage.setItem(key, "1"); } catch { /* storage off: still alert once this session */ }
      const who = `${a.agent === "claude" ? "Claude" : "Codex"}${a.label !== "Default" ? ` · ${a.label}` : ""}`;
      const when = w.resetsAt ? `${new Date(w.resetsAt).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })} (${fmtReset(w.resetsAt).replace(/^resets /, "")})` : "soon";
      toast({ title: `${who}: ${w.used}% of ${w.label.toLowerCase()} used`, body: `Resets ${when}.${th >= 95 ? " Auto will route new work to another plan." : ""}`, tone: th >= 95 ? "error" : "ask", brand: a.agent === "claude" ? "claudecode" : "codex" });
      break;
    }
  }, [u, on, toast]);
  return null;
}
