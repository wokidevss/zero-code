/* First run, as a full page: meet Zero, see what it does, connect your agents, bring your setup from other AI
   tools, say who you are, make it yours, pick what to try, and start. Content on the left, a live preview on the
   right that follows each step. Every step can be skipped; nothing here is required. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SourceCodeIcon, Message01Icon, GhostIcon, ArrowRight01Icon, ArrowLeft01Icon, FolderAddIcon, Tick02Icon, ComputerIcon, AiMagicIcon, UserIcon, Camera01Icon, Download04Icon, PaintBoardIcon, CubeIcon } from "@hugeicons/core-free-icons";
import { Icon, LogoHero, type IconData } from "../icons";
import { Brand, type BrandId } from "../brand";
import { useStore, type Appearance } from "../store";
import { THEMES, ACCENTS } from "../data";
import { Switch, spring } from "../ui";
import { AgentConnect } from "./AgentConnect";
import { useAboutMe, BotAvatar } from "./Bots";
import { SystemOptions } from "./SystemSettings";

type Scan = { sources: { id: string; name: string; found: boolean; instructions: { path: string; label: string; chars: number }[]; mcp: { name: string; command?: string; url?: string }[] }[]; skills: { name: string; description?: string; agents: string[] }[] };
type SetupApi = { scan: () => Promise<Scan>; apply: (s: { instructions: string[]; mcp: { name: string; command?: string; url?: string }[] }) => Promise<{ rules: { source: string; text: string }[]; added: string[] }> };
const setupApi = () => (window.zero as unknown as { setup?: SetupApi } | undefined)?.setup;
const saveBlob = () => (window.zero as unknown as { attachments?: { save: (n: string, b64: string) => Promise<string> } } | undefined)?.attachments?.save;

const STEPS = ["Welcome", "Tour", "Agents", "Your setup", "You", "Look", "Labs", "Your computer", "Start"] as const;
const TOUR: { id: string; i: IconData; t: string; d: string }[] = [
  { id: "code", i: SourceCodeIcon, t: "Code with any agent", d: "Claude Code, Codex, Gemini and more work in your folders, with live previews, diffs, git and a terminal. Run several at once." },
  { id: "chat", i: Message01Icon, t: "Chat that gets things done", d: "Research, documents, sheets, images and full apps right in the reply, with sources you can check." },
  { id: "bots", i: GhostIcon, t: "Bots that keep working", d: "Teammates with their own computer, memory and schedule. Message them from your phone." },
  { id: "computer", i: ComputerIcon, t: "Uses your apps, not your mouse", d: "Agents open and work apps in the background, one window at a time, while you keep working." },
  { id: "art", i: CubeIcon, t: "Artifacts and apps", d: "Interactive pages and real full-stack apps, versioned, that you can run, share and keep improving." },
];
const LABS: { k: "bots" | "computer" | "learn" | "mods" | "telegram"; t: string; d: string }[] = [
  { k: "bots", t: "Zero Bots", d: "Teammates with their own Linux computer (WSL), routines and memory." },
  { k: "computer", t: "Background computer use", d: "Agents use your apps through accessibility, never your mouse." },
  { k: "learn", t: "Learn from my ratings", d: "Your 👍 and 👎 quietly tune how agents answer. Stays on this computer." },
  { k: "mods", t: "Mods", d: "Agents can restyle and extend Zero itself: themes, panels, backgrounds." },
  { k: "telegram", t: "Telegram remote", d: "Message your bots from your phone and get their replies there." },
];

export function Onboarding() {
  const s = useStore();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [tour, setTour] = useState("code");
  const [name, setName] = useState(s.prefs.userName ?? useAboutMe.getState().name ?? "");
  const [work, setWork] = useState(useAboutMe.getState().work ?? "");
  const [avatar, setAvatar] = useState<string | undefined>(s.prefs.avatar);
  const [labs, setLabs] = useState<Record<string, boolean>>({ bots: true, computer: true, learn: s.prefs.learn !== false, mods: true, telegram: false });
  const [scan, setScan] = useState<Scan | null>(null);
  const [pick, setPick] = useState<Record<string, boolean>>({});
  const [imported, setImported] = useState<string | null>(null);
  const [startMode, setStartMode] = useState<"code" | "chat" | "bots">(s.mode);
  const ready = s.agents.some((a) => a.installed);
  const go = (n: number) => { setDir(n > step ? 1 : -1); setStep(Math.max(0, Math.min(STEPS.length - 1, n))); };

  useEffect(() => { if (step === 3 && !scan) void setupApi()?.scan().then((r) => { setScan(r); const p: Record<string, boolean> = {}; r.sources.forEach((src) => { src.instructions.forEach((i) => (p["i:" + i.path] = true)); src.mcp.forEach((m) => (p[`m:${src.id}:${m.name}`] = true)); }); setPick(p); }); }, [step, scan]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement; if (/INPUT|TEXTAREA/.test(el.tagName)) return;
      if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); if (step < STEPS.length - 1) go(step + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(step - 1); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });

  const importNow = async () => {
    if (!scan) return;
    const instructions = scan.sources.flatMap((x) => x.instructions.filter((i) => pick["i:" + i.path]).map((i) => i.path));
    const mcp = scan.sources.flatMap((x) => x.mcp.filter((m) => pick[`m:${x.id}:${m.name}`]));
    const r = await setupApi()?.apply({ instructions, mcp });
    if (r?.rules.length) useStore.setState((st) => ({ rules: [...st.rules, ...r.rules.map((x, n) => ({ id: `imp-${Date.now()}-${n}`, text: `From ${x.source}: ${x.text}`, on: true }))] }));
    setImported(`${r?.rules.length ?? 0} instruction file${r?.rules.length === 1 ? "" : "s"} and ${r?.added.length ?? 0} MCP server${r?.added.length === 1 ? "" : "s"} imported`);
  };
  const pickAvatar = () => {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = () => { const f = inp.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const url = String(r.result); setAvatar(url); void saveBlob()?.(f.name, url.split(",")[1] ?? "").then((p) => s.setPrefs({ avatarFile: p })); }; r.readAsDataURL(f); };
    inp.click();
  };
  const finish = (then?: () => void) => {
    const nm = name.trim();
    s.setPrefs({ onboarded: true, learn: labs.learn, ...(nm ? { userName: nm } : {}), ...(avatar ? { avatar } : {}), labs: { bots: labs.bots, computer: labs.computer, mods: labs.mods, telegram: labs.telegram } });
    useAboutMe.setState({ ...(nm ? { name: nm } : {}), ...(work.trim() ? { work: work.trim() } : {}) });
    if (startMode !== s.mode) s.setMode(startMode);
    then?.();
  };
  const initials = (name.trim() || "You").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  const left: ReactNode = (() => {
    switch (step) {
      case 0: return (
        <>
          <motion.div initial={{ scale: 0.6, rotate: -10, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 240, damping: 16, delay: 0.05 }}><LogoHero size={56} /></motion.div>
          <h1>Meet Zero.</h1>
          <p className="ob2-lead">Every AI agent you already pay for, working together in one place: Claude, Codex, Gemini and more, on your own subscriptions.</p>
          <ul className="ob2-ben">
            {[[AiMagicIcon, "No new subscription", "Zero runs the agents and plans you already have, and picks the best one for each message."], [ComputerIcon, "Agents that do the work", "They browse, use your apps, build real apps and keep files, with every step visible."], [GhostIcon, "Help that keeps going", "Bots with their own computers run routines while you're away."]].map(([i, t, d], n) => (
              <motion.li key={n} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.15 + n * 0.07 }}><span><Icon i={i as IconData} size={16} /></span><b>{t as string}</b><small>{d as string}</small></motion.li>
            ))}
          </ul>
        </>
      );
      case 1: return (
        <>
          <span className="ob2-kick">What Zero does</span>
          <h2>One app for every way you work with AI</h2>
          <div className="ob2-tour">
            {TOUR.map((x) => (
              <button key={x.id} className={tour === x.id ? "on" : ""} onClick={() => setTour(x.id)}>
                {tour === x.id && <motion.span layoutId="ob2-tour" className="bg" transition={spring} />}
                <span className="ic"><Icon i={x.i} size={16} /></span><span className="tx"><b>{x.t}</b>{tour === x.id && <motion.small initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}>{x.d}</motion.small>}</span>
              </button>
            ))}
          </div>
        </>
      );
      case 2: return (
        <>
          <span className="ob2-kick">Step 1</span>
          <h2>Connect your agents</h2>
          <p className="ob2-lead">Sign in once with the subscriptions you already have. Add more any time in Settings.</p>
          <div className="ob2-agents"><AgentConnect compact only={["claude", "codex", "gemini", "opencode"]} /></div>
          {ready && <div className="ob2-ok"><span><Icon i={Tick02Icon} size={11} /></span>{s.agents.filter((a) => a.installed).map((a) => a.name).join(", ")} ready</div>}
        </>
      );
      case 3: return (
        <>
          <span className="ob2-kick">Step 2</span>
          <h2>Bring your setup</h2>
          <p className="ob2-lead">Zero found these in the AI tools on this computer. Pick what to bring over; nothing changes in those tools.</p>
          {!scan ? <div className="ob2-scan"><span className="spinner" /> Looking at Claude Code, Codex, Cursor and Grok Build…</div> : (
            <div className="ob2-src">
              {scan.sources.map((src) => (
                <div key={src.id} className={`ob2-srcg ${src.found ? "" : "none"}`}>
                  <div className="h"><Brand id={({ codex: "openai", cursor: "cursor", grok: "grok" } as Record<string, BrandId>)[src.id] ?? "claude"} size={16} /><b>{src.name}</b><span>{src.found ? `${src.instructions.length + src.mcp.length} item${src.instructions.length + src.mcp.length === 1 ? "" : "s"}` : "Not installed"}</span></div>
                  {src.instructions.map((i) => <label key={i.path}><input type="checkbox" checked={Boolean(pick["i:" + i.path])} onChange={(e) => setPick({ ...pick, ["i:" + i.path]: e.target.checked })} /><span><b>{i.label}</b><small>Your global instructions, {Math.round(i.chars / 100) / 10}k characters → Zero rules</small></span></label>)}
                  {src.mcp.map((m) => <label key={m.name}><input type="checkbox" checked={Boolean(pick[`m:${src.id}:${m.name}`])} onChange={(e) => setPick({ ...pick, [`m:${src.id}:${m.name}`]: e.target.checked })} /><span><b>{m.name}</b><small>MCP server · {m.url ?? m.command?.slice(0, 50)}</small></span></label>)}
                  {src.found && !src.instructions.length && !src.mcp.length && <div className="empty">Nothing to bring over.</div>}
                </div>
              ))}
              {scan.skills.length > 0 && <div className="ob2-skills"><Icon i={AiMagicIcon} size={14} /> {scan.skills.length} skill{scan.skills.length === 1 ? "" : "s"} from Claude Code and Codex are already shared with every agent.</div>}
              <div className="ob2-imp">{imported ? <span className="ob2-ok"><span><Icon i={Tick02Icon} size={11} /></span>{imported}</span> : <button className="btn" disabled={!Object.values(pick).some(Boolean)} onClick={() => void importNow()}><Icon i={Download04Icon} size={13} /> Import selected</button>}</div>
            </div>
          )}
        </>
      );
      case 4: return (
        <>
          <span className="ob2-kick">Step 3</span>
          <h2>A bit about you</h2>
          <p className="ob2-lead">So agents and bots don't have to ask. It stays on this computer.</p>
          <div className="ob2-me">
            <button className="ob2-pfp" onClick={pickAvatar} title="Choose a photo">{avatar ? <img src={avatar} alt="" /> : <span>{initials}</span>}<i><Icon i={Camera01Icon} size={13} /></i></button>
            <div className="ob2-f">
              <label><span>What should agents call you?</span><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></label>
              <label><span>What do you work on? <em>optional</em></span><input className="input" value={work} onChange={(e) => setWork(e.target.value)} placeholder="e.g. Student, building a startup, design" /></label>
            </div>
          </div>
        </>
      );
      case 5: return (
        <>
          <span className="ob2-kick">Step 4</span>
          <h2>Make it yours</h2>
          <div className="ob2-themes">
            {THEMES.map((t) => (
              <button key={t.id} className={s.appearance.theme === t.id ? "on" : ""} onClick={() => s.setAppearance({ theme: t.id as Appearance["theme"] })}>
                <span className="ob2-win" style={{ background: t.bg, color: t.ink, ["--side" as string]: t.side }}>
                  <span className="sd"><i /><i /><i /></span>
                  <span className="mn"><i className="u" /><i /><i className="s" /><span className="cp"><em /></span></span>
                </span>
                <span className="nm">{s.appearance.theme === t.id && <motion.span layoutId="ob2-theme" className="tick" transition={spring}><Icon i={Tick02Icon} size={10} stroke={2.6} /></motion.span>}{t.name}</span>
              </button>
            ))}
          </div>
          <div className="ob2-acc"><span>Accent</span>{ACCENTS.map((a) => <button key={a.id} className={s.appearance.accent === a.id ? "on" : ""} style={{ background: a.c }} onClick={() => s.setAppearance({ accent: a.id as Appearance["accent"] })} aria-label={a.id} />)}</div>
          <div className="ob2-mode"><span>Open Zero in</span>{(["code", "chat", "bots"] as const).map((m) => <button key={m} className={startMode === m ? "on" : ""} onClick={() => setStartMode(m)}>{startMode === m && <motion.span layoutId="ob2-mode" className="bg" transition={spring} />}<span>{m === "code" ? "Code" : m === "chat" ? "Chat" : "Bots"}</span></button>)}</div>
        </>
      );
      case 6: return (
        <>
          <span className="ob2-kick">Labs</span>
          <h2>Try what's new</h2>
          <p className="ob2-lead">These are newer and still improving. Turn any of them off later in Settings.</p>
          <div className="ob2-labs">
            {LABS.map((l) => <div key={l.k}><span><b>{l.t}<em>Experimental</em></b><small>{l.d}</small></span><Switch on={labs[l.k]} onChange={(v) => setLabs({ ...labs, [l.k]: v })} /></div>)}
          </div>
        </>
      );
      case 7: return (
        <>
          <span className="ob2-kick">Your computer</span>
          <h2>Keep Zero close</h2>
          <p className="ob2-lead">Choose where you can open Zero from and whether it starts with your computer. Change any of it later in Settings › System.</p>
          <SystemOptions compact />
        </>
      );
      default: return (
        <>
          <span className="ob2-kick">All set</span>
          <h2>{name.trim() ? `Ready when you are, ${name.trim().split(" ")[0]}.` : "Ready when you are."}</h2>
          <div className="ob2-start">
            <button onClick={() => { setStartMode("code"); finish(() => void s.addProject()); }}><span><Icon i={FolderAddIcon} size={18} /></span><b>Open a project folder</b><small>Agents build and fix things inside it.</small><Icon i={ArrowRight01Icon} size={14} /></button>
            <button onClick={() => { setStartMode("chat"); setTimeout(() => finish(), 0); }}><span><Icon i={Message01Icon} size={18} /></span><b>Start a chat</b><small>Ask, research, write, analyse files.</small><Icon i={ArrowRight01Icon} size={14} /></button>
            <button onClick={() => { setStartMode("bots"); setTimeout(() => finish(), 0); }}><span><Icon i={GhostIcon} size={18} /></span><b>Make a bot</b><small>A teammate with its own computer.</small><Icon i={ArrowRight01Icon} size={14} /></button>
          </div>
        </>
      );
    }
  })();

  return (
    <motion.div className="ob2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.25 } }}>
      <div className="ob2-drag" />
      <div className="ob2-prog">{STEPS.map((t, i) => <button key={t} className={i < step ? "done" : i === step ? "on" : ""} onClick={() => i <= step && go(i)} title={t}><i style={{ transform: `scaleX(${i < step ? 1 : i === step ? 1 : 0})` }} /></button>)}</div>
      <div className="ob2-grid">
        <div className="ob2-left">
          <AnimatePresence mode="popLayout" custom={dir} initial={false}>
            <motion.div key={step} className="ob2-step" initial={{ opacity: 0, y: dir * 14, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: dir * -10, filter: "blur(4px)" }} transition={{ type: "spring", stiffness: 300, damping: 30 }}>{left}</motion.div>
          </AnimatePresence>
          <div className="ob2-f-bar">
            {step > 0 ? <button className="btn ghost" onClick={() => go(step - 1)}><Icon i={ArrowLeft01Icon} size={13} /> Back</button> : <button className="btn ghost ob2-skip" onClick={() => finish()}>I've used Zero before</button>}
            <span className="grow" />
            {step > 0 && step < STEPS.length - 1 && <button className="btn ghost ob2-skip" onClick={() => go(step + 1)}>Skip</button>}
            {step < STEPS.length - 1 && <button className="ob-next" onClick={() => go(step + 1)}>{step === 0 ? "Get started" : "Continue"}<Icon i={ArrowRight01Icon} size={14} /></button>}
          </div>
        </div>
        <div className="ob2-right">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step === 1 ? "tour-" + tour : String(step)} className="ob2-stage" initial={{ opacity: 0, scale: 0.97, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ type: "spring", stiffness: 260, damping: 28 }}>
              <Stage step={step} tour={tour} name={name} avatar={avatar} initials={initials} work={work} labs={labs} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

/* ---------------- the preview stage ---------------- */
function Stage({ step, tour, name, avatar, initials, work, labs }: { step: number; tour: string; name: string; avatar?: string; initials: string; work: string; labs: Record<string, boolean> }) {
  const agents = useStore((s) => s.agents);
  if (step === 0) return (
    <div className="pv-collage">
      {[<PvThread key="t" />, <PvBot key="b" />, <PvArtifact key="a" />].map((c, i) => <motion.div key={i} className={`pv-tile t${i}`} initial={{ opacity: 0, y: 24, rotate: i === 1 ? 3 : i === 2 ? -2 : 0 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 200, damping: 22, delay: 0.15 + i * 0.12 }}>{c}</motion.div>)}
    </div>
  );
  if (step === 1) return <div className="pv-one">{tour === "code" ? <PvThread code /> : tour === "chat" ? <PvThread /> : tour === "bots" ? <PvBot big /> : tour === "computer" ? <PvComputer /> : <PvArtifact big />}</div>;
  if (step === 2) return (
    <div className="pv-agents">
      {[["claudecode", "Claude Code"], ["codex", "Codex"], ["geminicli", "Gemini CLI"], ["opencode", "OpenCode"]].map(([b, n], i) => {
        const on = agents.some((a) => a.installed && (a.name === n || a.id === ({ claudecode: "claude", codex: "codex", geminicli: "gemini", opencode: "opencode" } as Record<string, string>)[b]));
        return <motion.div key={b} className={`pv-agent ${on ? "on" : ""}`} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...spring, delay: i * 0.06 }}><Brand id={b as "claude"} size={28} /><b>{n}</b><span>{on ? "Connected" : "Not connected"}</span></motion.div>;
      })}
    </div>
  );
  if (step === 3) return (
    <div className="pv-setup">
      {[["claude", "~/.claude", ["CLAUDE.md", "skills/", "settings.json"]], ["openai", "~/.codex", ["AGENTS.md", "config.toml", "skills/"]], ["cursor", "~/.cursor", ["mcp.json"]], ["grok", "~/.grok", ["AGENTS.md", "config.toml"]]].map(([b, dir, files], i) => (
        <motion.div key={String(b)} className="pv-dir" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: i * 0.08 }}>
          <div className="h"><Brand id={String(b) as BrandId} size={14} /><code>{String(dir)}</code></div>
          {(files as string[]).map((f) => <div key={f} className="f"><code>{f}</code><Icon i={ArrowRight01Icon} size={11} /><span>Zero</span></div>)}
        </motion.div>
      ))}
    </div>
  );
  if (step === 4) return (
    <div className="pv-me">
      <div className="pv-side">
        <div className="pv-row" /><div className="pv-row s" /><div className="pv-row" /><div className="pv-row s" />
        <div className="pv-foot"><span className="pv-av">{avatar ? <img src={avatar} alt="" /> : initials}</span><span><b>{name.trim() || "Your name"}</b><small>{work.trim() || "What you work on"}</small></span></div>
      </div>
      <div className="pv-msg"><span className="pv-av sm">{avatar ? <img src={avatar} alt="" /> : initials}</span><p>Morning{name.trim() ? `, ${name.trim().split(" ")[0]}` : ""}. Picking up where we left off…</p></div>
    </div>
  );
  if (step === 5) return <div className="pv-one"><PvThread code /></div>;
  if (step === 7) return (
    <div className="pv-desk">
      <div className="pv-desk-icons">
        {["Zero Code", "Projects", "Notes"].map((n, i) => <motion.div key={n} className={`pv-desk-ic ${i === 0 ? "zero" : ""}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.08 * i }}><span>{i === 0 ? <LogoHero size={34} /> : <i />}</span><small>{n}</small></motion.div>)}
      </div>
      <motion.div className="pv-desk-bar" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.25 }}><i /><i /><span className="z"><LogoHero size={20} /></span><i /><i /></motion.div>
    </div>
  );
  if (step === 6) return (
    <div className="pv-labs">
      {LABS.map((l, i) => <motion.div key={l.k} className={`pv-lab ${labs[l.k] ? "on" : ""}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: labs[l.k] ? 1 : 0.45, y: 0 }} transition={{ ...spring, delay: i * 0.05 }}><Icon i={[GhostIcon, ComputerIcon, AiMagicIcon, PaintBoardIcon, Message01Icon][i]} size={16} /><b>{l.t}</b></motion.div>)}
    </div>
  );
  return <div className="pv-collage done"><PvThread /><motion.div className="pv-check" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.2 }}><Icon i={Tick02Icon} size={30} /></motion.div></div>;
}

function PvThread({ code }: { code?: boolean }) {
  return (
    <div className="pv-win">
      <div className="pv-bar"><i /><i /><i /><span>{code ? "Fix the login redirect" : "Compare standing desks"}</span></div>
      <div className="pv-body">
        <div className="pv-user">{code ? "The login page redirects to a 404 after sign-in. Fix it." : "Find the best standing desk under $500 and compare three."}</div>
        <div className="pv-ai"><span className="pv-who"><Brand id={code ? "openai" : "claude"} size={12} /> {code ? "Codex" : "Sonnet"}</span>
          {code ? (
            <>
              <div className="pv-step"><Icon i={UserIcon} size={10} /> Read auth/callback.ts</div>
              <div className="pv-diff"><div className="h"><b>callback.ts</b><span className="a">+3</span><span className="d">−1</span></div><div className="l d">- return redirect(next)</div><div className="l a">+ const safe = next?.startsWith("/") ? next : "/"</div><div className="l a">+ return redirect(safe)</div></div>
              <p>Fixed: the redirect now only follows paths on this site. Tests pass.</p>
            </>
          ) : (
            <>
              <div className="pv-prod">{["#e8e2d8", "#d9e4ef", "#e7dfee"].map((c, i) => <span key={i} style={{ background: c }}><i /><b /></span>)}</div>
              <p>The Flexispot E7 is the best value at $429: steady at full height and a 7-year warranty.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
function PvBot({ big }: { big?: boolean }) {
  const looks = useMemo(() => [{ art: "fox", tint: "#FFE9DB" }, { art: "owl", tint: "#ECE6FF" }, { art: "robot", tint: "#EEF0F3" }], []);
  return (
    <div className={`pv-win pv-botw ${big ? "big" : ""}`}>
      <div className="pv-bar"><i /><i /><i /><span>Bots</span></div>
      <div className="pv-bots">
        {looks.map((l, i) => <div key={i} className="pv-botrow"><BotAvatar look={l} size={big ? 34 : 26} state={i === 0 ? "working" : "idle"} hover={false} /><span><b>{["Scout", "Night Shift", "Forge"][i]}</b><small>{["Researching flights to Tokyo", "Morning digest · 7:30 AM", "Ready"][i]}</small></span></div>)}
        {big && <div className="pv-screen"><span className="pv-cur">Scout</span></div>}
      </div>
    </div>
  );
}
function PvArtifact({ big }: { big?: boolean }) {
  return (
    <div className={`pv-win ${big ? "big" : ""}`}>
      <div className="pv-bar"><i /><i /><i /><span>Sales dashboard</span></div>
      <div className="pv-art">
        <div className="kpis">{["$48.2k", "1,204", "3.1%"].map((k) => <span key={k}><b>{k}</b><i /></span>)}</div>
        <div className="bars">{[40, 62, 48, 75, 58, 88, 70].map((h, i) => <motion.i key={i} initial={{ height: 0 }} animate={{ height: `${h}%` }} transition={{ ...spring, delay: 0.2 + i * 0.04 }} />)}</div>
      </div>
    </div>
  );
}
function PvComputer() {
  return (
    <div className="pv-win big">
      <div className="pv-bar"><i /><i /><i /><span>Using Calculator</span></div>
      <div className="pv-comp">
        <div className="calc">{["7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+"].map((k) => <span key={k}>{k}</span>)}</div>
        <motion.div className="pv-ptr" animate={{ x: [0, 60, 120, 60, 0], y: [0, 40, 10, 70, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}><svg width="16" height="18" viewBox="0 0 20 22"><path d="M2.2 1.6 L17.4 10.3 L10.6 11.9 L7.4 18.6 Z" fill="var(--ac)" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg><span>Zero</span></motion.div>
      </div>
      <div className="pv-note">Your mouse stays yours</div>
    </div>
  );
}
