/* Where bots' computers run, chosen the first time you open Bots: on this PC (WSL, free, private) or in the
   cloud (E2B, nothing to install). Once set up it folds into a one-line status you can change later. */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ComputerIcon, CloudIcon, Tick02Icon, ArrowRight01Icon, Alert02Icon, LinkSquare02Icon, Key01Icon, Copy01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { spring } from "../ui";
import { sysApi } from "../bridge";
import { useStore } from "../store";
import { create } from "zustand";

type Status = { provider: "wsl" | "e2b"; chosen: boolean; ready: boolean; wsl: { wsl: boolean; ready: boolean; desktop?: boolean; chrome?: boolean; error?: string }; e2b: { key: boolean; ready: boolean } };
type API = { status: () => Promise<Status>; setup: () => Promise<{ ok: boolean; error?: string }>; use: (p: "wsl" | "e2b") => Promise<Status>; e2bKey: (k: string) => Promise<Status & { error?: string }>; onProgress: (cb: (line: string) => void) => () => void };
const api = () => (window.zero as unknown as { sandbox?: API } | undefined)?.sandbox;

const STEPS = [
  { k: "Updating", t: "Getting package lists" },
  { k: "Installing the desktop", t: "Installing the desktop" },
  { k: "Downloading Chrome", t: "Downloading Chrome" },
  { k: "Installing Chrome", t: "Installing Chrome" },
];

// Shared by the chooser (top of Bots) and its card in Connections.
const useComputer = create<{ st: Status | null; editing: boolean }>(() => ({ st: null, editing: false }));
const load = () => api()?.status().then((st) => useComputer.setState({ st }));

export function ComputerSetup() {
  const { st, editing } = useComputer();
  const setSt = (s: Status) => useComputer.setState({ st: s });
  const setEditing = (v: boolean) => useComputer.setState({ editing: v });
  const [pick, setPick] = useState<"wsl" | "e2b">("wsl");
  const box = useRef<HTMLElement>(null);
  useEffect(() => { void load(); }, []);
  useEffect(() => { if (st) setPick(st.chosen ? st.provider : st.wsl.wsl ? "wsl" : "e2b"); }, [st?.provider, st?.chosen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (editing) box.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [editing]);
  if (!api() || !st || (st.ready && st.chosen && !editing)) return null;

  const done = (s: Status) => { setSt(s); setEditing(false); useStore.getState().toast({ title: "Bots have their computers", body: s.provider === "e2b" ? "Each bot gets its own cloud desktop the first time it needs one." : "Each bot gets its own desktop in WSL. Your screen stays yours.", tone: "ok" }); };

  return (
    <motion.section ref={box} layout className="cps" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <div className="cps-h">
        <h2>Give your bots their own computer</h2>
        <p>Each bot works on a desktop of its own, with a browser and files, so it never uses your mouse, keyboard or screen. Pick where those desktops run.</p>
      </div>
      <div className="cps-opts" role="radiogroup">
        <Option on={pick === "wsl"} onPick={() => setPick("wsl")} icon={ComputerIcon} title="On this PC" tag="Free" meta={st.wsl.wsl ? (st.wsl.ready ? "Installed" : "About 650 MB, once") : "Needs WSL"}
          points={["Free, as many bots as you like", "Everything stays on your computer", "Works offline once installed"]} />
        <Option on={pick === "e2b"} onPick={() => setPick("e2b")} icon={CloudIcon} title="In the cloud" tag="E2B" meta={st.e2b.key ? "Key added" : "Needs an E2B key"}
          points={["Nothing to install, starts in seconds", "Keeps running while your PC sleeps", "Billed to your E2B account by the minute"]} />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={pick} className="cps-act" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
          {pick === "wsl" ? <WslSetup st={st} onDone={done} /> : <E2bSetup st={st} onDone={done} />}
        </motion.div>
      </AnimatePresence>
      {editing && <button className="cps-cancel btn sm ghost" onClick={() => setEditing(false)}>Keep {st.provider === "e2b" ? "the cloud" : "this PC"}</button>}
    </motion.section>
  );
}

/** In Connections, once set up: where the computers run, and a way to change it. */
export function ComputerCard() {
  const { st } = useComputer();
  if (!api() || !st || !st.ready || !st.chosen) return null;
  const cloud = st.provider === "e2b";
  return (
    <div className="cx-card on">
      <span className="cx-ic"><Icon i={cloud ? CloudIcon : ComputerIcon} size={18} /></span>
      <span className="cx-tx"><b>Their computers</b><span>{cloud ? "In the cloud with E2B" : "On this PC, in WSL"}</span></span>
      <button className="btn sm" onClick={() => useComputer.setState({ editing: true })}>Change</button>
    </div>
  );
}

function Option({ on, onPick, icon, title, tag, meta, points }: { on: boolean; onPick: () => void; icon: Parameters<typeof Icon>[0]["i"]; title: string; tag: string; meta: string; points: string[] }) {
  return (
    <button className={`cps-opt ${on ? "on" : ""}`} role="radio" aria-checked={on} onClick={onPick}>
      {on && <motion.span layoutId="cps-ring" className="cps-ring" transition={spring} />}
      <span className="cps-opt-h">
        <span className="cps-opt-ic"><Icon i={icon} size={18} /></span>
        <b>{title}</b><em>{tag}</em>
        <span className="cps-radio">{on && <motion.i layoutId="cps-dot" transition={spring} />}</span>
      </span>
      <ul>{points.map((p) => <li key={p}><Icon i={Tick02Icon} size={12} stroke={2.2} />{p}</li>)}</ul>
      <span className="cps-meta">{meta}</span>
    </button>
  );
}

function WslSetup({ st, onDone }: { st: Status; onDone: (s: Status) => void }) {
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => api()?.onProgress((l) => setSeen((s) => [...s, l])), []);
  if (!st.wsl.wsl) {
    return (
      <div className="cps-need">
        <Icon i={Alert02Icon} size={16} />
        <span><b>WSL isn't set up on this PC.</b> Run this in PowerShell as administrator, restart, then come back. Or use the cloud instead.</span>
        <button className="cps-cmd" onClick={() => { void navigator.clipboard?.writeText("wsl --install -d Ubuntu"); setCopied(true); setTimeout(() => setCopied(false), 1400); }}>
          <code>wsl --install -d Ubuntu</code><Icon i={copied ? Tick02Icon : Copy01Icon} size={13} />
        </button>
      </div>
    );
  }
  const run = async () => {
    const a = api()!;
    setBusy(true); setErr(""); setSeen([]);
    if (!st.wsl.ready) { const r = await a.setup(); if (!r.ok) { setBusy(false); setErr(r.error || "Setup didn't finish."); return; } }
    const s = await a.use("wsl");
    setBusy(false);
    onDone(s);
  };
  const at = STEPS.reduce((n, x, i) => (seen.some((l) => l.startsWith(x.k)) ? i : n), -1);
  return (
    <div className="cps-wsl">
      {busy && !st.wsl.ready ? (
        <ol className="cps-steps">
          {STEPS.map((x, i) => {
            const state = seen.includes("Done") || i < at ? "done" : i === at ? "now" : "todo";
            return (
              <motion.li key={x.k} className={state} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: i * 0.04 }}>
                <span className="cps-step-ic">{state === "done" ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring}><Icon i={Tick02Icon} size={11} stroke={2.6} /></motion.span> : state === "now" ? <span className="spinner" /> : null}</span>
                {x.t}
              </motion.li>
            );
          })}
        </ol>
      ) : (
        <p className="cps-note">{st.wsl.ready ? "The desktop is already installed in your Ubuntu." : "Installs a small Linux desktop and Chrome into your Ubuntu. It takes a few minutes and you can keep working."}</p>
      )}
      {err && <p className="cps-err">{err}</p>}
      <button className="cps-go" disabled={busy} onClick={() => void run()}>{busy ? "Setting up…" : st.wsl.ready ? "Use this PC" : "Set up on this PC"}<Icon i={ArrowRight01Icon} size={14} /></button>
    </div>
  );
}

function E2bSetup({ st, onDone }: { st: Status; onDone: (s: Status) => void }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!st.e2b.key) inp.current?.focus(); }, [st.e2b.key]);
  const connect = async () => {
    const a = api()!;
    setBusy(true); setErr("");
    const r = st.e2b.key && !key.trim() ? await a.use("e2b") : await a.e2bKey(key);
    setBusy(false);
    const bad = (r as { error?: string }).error;
    if (bad) { setErr(bad); return; }
    setKey("");
    onDone(r as Status);
  };
  return (
    <div className="cps-e2b">
      <label className={`cps-key ${err ? "bad" : ""}`}>
        <Icon i={Key01Icon} size={15} />
        <input ref={inp} type="password" value={key} onChange={(e) => { setKey(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter" && (key.trim() || st.e2b.key)) void connect(); }} placeholder={st.e2b.key ? "Key saved. Paste a new one to replace it" : "Paste your E2B API key (e2b_…)"} spellCheck={false} autoComplete="off" />
        <button type="button" className="cps-link" onClick={() => sysApi.open("https://e2b.dev/dashboard?tab=keys")}>Get a key<Icon i={LinkSquare02Icon} size={12} /></button>
      </label>
      {err ? <p className="cps-err">{err}</p> : <p className="cps-note">Your key is encrypted with Windows' keychain and only sent to E2B. Computers pause when Zero closes, so nothing runs unattended.</p>}
      <button className="cps-go" disabled={busy || (!key.trim() && !st.e2b.key)} onClick={() => void connect()}>{busy ? "Checking the key…" : st.e2b.key && !key.trim() ? "Use the cloud" : "Connect E2B"}<Icon i={ArrowRight01Icon} size={14} /></button>
    </div>
  );
}
