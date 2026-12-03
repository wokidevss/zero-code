/* Settings › Skills: Zero's built-in playbooks and anything installed for the agents.
   Turn skills on or off, read them, install from GitHub, a folder or by writing one, and remove them. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Add01Icon, Search01Icon, Delete02Icon, Loading03Icon, Folder01Icon, Github01Icon, PencilEdit02Icon, Cancel01Icon, ArrowRight01Icon, PaintBrush04Icon, WebDesign01Icon, DatabaseIcon, TestTube01Icon, BookOpen01Icon, Rocket01Icon, Shield01Icon, GitBranchIcon, Image01Icon, Megaphone01Icon, SourceCodeIcon, MagicWand01Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { ArtifactGlyph } from "./Artifacts";
import { useStore } from "../store";
import { Markdown } from "../effects";
import { Switch, spring } from "../ui";

export type Skill = { name: string; description: string; builtin: boolean; enabled: boolean; agents: string[]; path: string };
type Api = { list: () => Promise<Skill[]>; read: (n: string) => Promise<{ instructions?: string; files?: string[]; error?: string }>; install: (a: object) => Promise<{ installed: string }>; enable: (n: string, on: boolean) => Promise<unknown>; remove: (n: string) => Promise<unknown>; pick: () => Promise<string | null> };
const api = () => (window.zero as unknown as { skills?: Api } | undefined)?.skills;

/** Each skill gets a fitting icon: built-ins by name, the rest by what they say they do. */
const ICON_RULES: [RegExp, IconData][] = [
  [/design|ui|ux|style|brand|visual|pixel|figma/i, PaintBrush04Icon], [/front|react|web|css|html|browser/i, WebDesign01Icon],
  [/back|api|server|database|sql|auth/i, DatabaseIcon], [/test|qa|e2e|spec/i, TestTube01Icon], [/doc|write|report|pdf|word|readme/i, BookOpen01Icon],
  [/deploy|ship|release|ci/i, Rocket01Icon], [/secur|audit|review/i, Shield01Icon], [/git|commit|branch/i, GitBranchIcon], [/image|photo|video|media/i, Image01Icon],
  [/market|seo|copy|social/i, Megaphone01Icon], [/code|refactor|debug/i, SourceCodeIcon],
];
function SkillMark({ name, description, builtin }: { name: string; description: string; builtin: boolean }) {
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const icon = name === "artifacts" ? null : (ICON_RULES.find(([re]) => re.test(name)) ?? ICON_RULES.find(([re]) => re.test(description)))?.[1] ?? MagicWand01Icon;
  return <span className={`sk-mark ${builtin ? "b" : ""}`} style={{ ["--h" as string]: hue }}>{icon ? <Icon i={icon} size={17} /> : <ArtifactGlyph size={17} />}</span>;
}

export function SkillsSettings() {
  const prefs = useStore((s) => s.prefs);
  const setPrefs = useStore((s) => s.setPrefs);
  const toast = useStore((s) => s.toast);
  const [skills, setSkills] = useState<Skill[] | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [body, setBody] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState<"" | "github" | "write">("");
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [draft, setDraft] = useState({ name: "", description: "", instructions: "" });

  const load = useCallback(async () => { const a = api(); setSkills(a ? await a.list().catch(() => []) : []); }, []);
  useEffect(() => { void load(); const h = () => void load(); window.addEventListener("zero:skills", h); return () => window.removeEventListener("zero:skills", h); }, [load, prefs.skillsOff]);

  const off = prefs.skillsOff ?? [];
  const list = useMemo(() => (skills ?? []).map((s) => (s.builtin ? { ...s, enabled: !off.includes(s.name) } : s)).filter((s) => !q || `${s.name} ${s.description}`.toLowerCase().includes(q.toLowerCase())), [skills, off, q]);

  const toggle = async (s: Skill, on: boolean) => {
    if (s.builtin) { setPrefs({ skillsOff: on ? off.filter((x) => x !== s.name) : [...off, s.name] }); return; }
    setSkills((cur) => cur?.map((x) => (x.name === s.name ? { ...x, enabled: on } : x)) ?? null);
    await api()?.enable(s.name, on).catch((e: Error) => toast({ title: "Couldn't change the skill", body: e.message, tone: "error" }));
    void load();
  };
  const expand = async (s: Skill) => {
    if (open === s.name) { setOpen(null); return; }
    setOpen(s.name);
    if (!body[s.name]) { const r = await api()?.read(s.name).catch(() => null); setBody((b) => ({ ...b, [s.name]: r?.instructions ?? r?.error ?? "" })); }
  };
  const remove = async (s: Skill) => { await api()?.remove(s.name).catch((e: Error) => toast({ title: "Couldn't remove it", body: e.message, tone: "error" })); toast({ title: `Removed ${s.name}`, tone: "ok" }); setOpen(null); void load(); };
  const install = async (a: object) => {
    setBusy(true);
    try { const r = await api()!.install(a); toast({ title: `Installed ${r.installed}`, body: "Every agent can use it from the next message.", tone: "ok" }); setAdding(""); setUrl(""); setDraft({ name: "", description: "", instructions: "" }); void load(); }
    catch (e) { toast({ title: "Couldn't install the skill", body: (e as Error).message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ""), tone: "error" }); }
    setBusy(false);
  };
  const fromFolder = async () => { const f = await api()?.pick(); if (f) void install({ folder: f }); };

  const builtins = list.filter((s) => s.builtin), mine = list.filter((s) => !s.builtin);
  const row = (s: Skill, n: number) => (
    <motion.div key={s.name} layout="position" className={`sk-row ${open === s.name ? "open" : ""} ${s.enabled ? "" : "off"}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: n * 0.025 }}>
      <div className="sk-head">
        <button className="sk-main" onClick={() => void expand(s)}>
          <SkillMark name={s.name} description={s.description} builtin={s.builtin} />
          <span className="sk-tx">
            <span className="sk-n">{s.name}{s.builtin && <span className="sk-tag">Built in</span>}{!s.builtin && s.agents.length > 0 && <span className="sk-tag soft">{s.agents.join(" · ")}</span>}</span>
            <span className="sk-d">{s.description || "No description."}</span>
          </span>
          <Icon i={ArrowRight01Icon} size={11} className="sk-chev" />
        </button>
        <Switch on={s.enabled} onChange={(v) => void toggle(s, v)} />
      </div>
      <AnimatePresence initial={false}>
        {open === s.name && (
          <motion.div className="sk-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
            <div className="sk-doc">{body[s.name] === undefined ? <span className="muted">Loading…</span> : <Markdown text={body[s.name]} />}</div>
            <div className="sk-foot"><span className="mono muted trunc">{s.path}</span><span className="grow" />{!s.builtin && <button className="btn sm ghost danger" onClick={() => void remove(s)}><Icon i={Delete02Icon} size={12} /> Remove</button>}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );

  return (
    <>
      <div className="set-title"><h1>Skills</h1>
        <div className="sk-add-row">
          <button className="btn" onClick={() => setAdding(adding === "github" ? "" : "github")}><Icon i={Github01Icon} size={13} /> From GitHub</button>
          <button className="btn" onClick={() => void fromFolder()}><Icon i={Folder01Icon} size={13} /> From folder</button>
          <button className="btn ink" onClick={() => setAdding(adding === "write" ? "" : "write")}><Icon i={Add01Icon} size={13} /> New skill</button>
        </div>
      </div>
      <p className="lead">Skills are expert playbooks agents load before a matching task: how to design, build a front end, write a backend or make an artifact. Every agent (Claude, Codex and the rest) gets the ones that are on. You can also ask an agent to install or turn off a skill.</p>

      <AnimatePresence initial={false}>
        {adding && (
          <motion.div className="set-card sk-new" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
            <div className="sk-new-in">
              <div className="sk-new-h"><b>{adding === "github" ? "Install from GitHub" : "Write a skill"}</b><button className="ib sm" onClick={() => setAdding("")}><Icon i={Cancel01Icon} size={12} /></button></div>
              {adding === "github" ? (
                <>
                  <span className="muted sk-hint">Paste a link to a folder that contains a SKILL.md, for example a folder in github.com/anthropics/skills.</span>
                  <div className="sk-line"><input className="input" autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/owner/repo/tree/main/skills/name" onKeyDown={(e) => { if (e.key === "Enter" && url.trim()) void install({ url: url.trim() }); }} />
                    <button className="btn ink" disabled={!url.trim() || busy} onClick={() => void install({ url: url.trim() })}>{busy ? <Icon i={Loading03Icon} size={13} className="spin" /> : "Install"}</button></div>
                </>
              ) : (
                <>
                  <input className="input" autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Name, e.g. brand-voice" />
                  <input className="input" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="When should agents use it? One or two sentences." />
                  <textarea className="input mono" rows={8} value={draft.instructions} onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} placeholder={"# Instructions\n\nWrite the playbook in Markdown: what to do, in what order, and how to check the result."} />
                  <div className="sk-line end"><button className="btn ink" disabled={!draft.name.trim() || !draft.instructions.trim() || busy} onClick={() => void install(draft)}><Icon i={PencilEdit02Icon} size={13} /> Save skill</button></div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="search-field sk-search"><Icon i={Search01Icon} size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search skills" /></div>
      {skills === null ? <div className="sk-loading"><span /><span /><span /></div> : (
        <>
          {builtins.length > 0 && <div className="set-sec"><div className="h">Built in</div><div className="sk-list">{builtins.map(row)}</div></div>}
          <div className="set-sec"><div className="h">Installed {mine.length > 0 && <span className="muted">{mine.length}</span>}</div>
            {mine.length ? <div className="sk-list">{mine.map((s, n) => row(s, n + builtins.length))}</div>
              : <div className="sk-empty">No other skills yet. Install one from GitHub or a folder, write your own, or ask an agent to make one.</div>}
          </div>
        </>
      )}
    </>
  );
}
