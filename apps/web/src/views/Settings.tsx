import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  PaintBoardIcon, UserCircleIcon, SparklesIcon, Notification01Icon, GitBranchIcon, KeyboardIcon, TextIcon, Copy01Icon,
  RefreshIcon, Add01Icon, Delete02Icon, Tick02Icon, BrainIcon, Folder01Icon, Search01Icon, PencilEdit02Icon, Loading03Icon,
  Logout01Icon, ArrowUpRight01Icon, PlugSocketIcon, ChartLineData02Icon, Shield01Icon, BubbleChatIcon, PuzzleIcon, CommandLineIcon, Globe02Icon, MagicWand01Icon, ComputerIcon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { Brand, type BrandId } from "../brand";
import { useStore, modelOf } from "../store";
import { type AuthState } from "../bridge";
import { MemorySettings } from "../components/MemorySettings";
import { authApi } from "../bridge2";
import { PROVIDERS, MODELS, AUTO, THEMES, ACCENTS, EFFORTS, GEN_MODELS } from "../data";
import { sound } from "../sound";
import { Switch, Select, Segmented, Popover, spring } from "../ui";
import { IconPicker } from "../components/IconPicker";
import { ProjectMark } from "../components/Sidebar";
import { Keybinds } from "../components/Keybinds";
import { Integrations } from "../components/Integrations";
import { UsageSettings } from "../components/Usage";
import { ChatSettings } from "../components/ChatMode";
import { RestoreSessions } from "../components/Restore";
import { ModsSettings, ExperimentalSettings } from "../components/Mods";
import { SystemSettings } from "../components/SystemSettings";
import { PermissionSettings } from "../components/Permissions";
import { BrowserSettings } from "../components/Preview";
import { SkillsSettings } from "../components/Skills";
import { editProject } from "../components/ProjectEditor";
import { AgentConnect, ImageKey } from "../components/AgentConnect";

const SECTIONS: [string, string, IconData][] = [
  ["account", "Account & agents", UserCircleIcon], ["integrations", "Integrations", PlugSocketIcon], ["chat", "Chat", BubbleChatIcon], ["usage", "Usage", ChartLineData02Icon], ["permissions", "Permissions", Shield01Icon], ["browser", "Browser", Globe02Icon], ["skills", "Skills", MagicWand01Icon], ["mods", "Mods", PuzzleIcon], ["experimental", "Experimental", CommandLineIcon], ["appearance", "Appearance", PaintBoardIcon], ["system", "System", ComputerIcon], ["models", "Models & generation", SparklesIcon],
  ["prompting", "Prompting", TextIcon], ["memory", "Memory", BrainIcon], ["projects", "Projects", Folder01Icon],
  ["notifications", "Notifications", Notification01Icon], ["git", "Git & workspace", GitBranchIcon], ["keys", "Keyboard", KeyboardIcon],
];
const Row = ({ n, d, children }: { n: string; d?: React.ReactNode; children?: React.ReactNode }) => (
  <div className="set-row"><div className="l"><div className="n">{n}</div>{d && <div className="d">{d}</div>}</div>{children}</div>
);

function Account() {
  const s = useStore();
  return (
    <>
      <div className="set-title"><h1>Account & agents</h1><button className="btn" onClick={() => s.detectAgents()}><Icon i={RefreshIcon} size={13} /> Check again</button></div>
      <p className="lead">Connect each agent with the subscription you already pay for, or with an API key. Subscription sign-in happens in the agent’s own login; Zero never sees those tokens.</p>
      <div className="set-card" style={{ marginBottom: 18 }}>
        <Row n="Your name" d="Agents use it to address you. Leave empty to use your computer account name."><input className="input" style={{ width: 210 }} value={s.prefs.userName ?? ""} onChange={(e) => s.setPrefs({ userName: e.target.value })} placeholder="e.g. Sam" /></Row>
        <Row n="Agents may use my mouse and keyboard" d="Off: computer use works in the background, one app window at a time, and never moves your mouse or types on your keyboard. On: agents can also click and type on your real screen when an app can't be used in the background."><Switch on={s.prefs.computerRealInput === true} onChange={(v) => s.setPrefs({ computerRealInput: v })} /></Row>
      </div>
      <AgentConnect />
      <div className="set-sec">
        <div className="h">Image generation</div>
        <div className="set-card" style={{ padding: 14, display: "grid", gap: 8 }}>
          <div className="mi-hint">Images are generated with OpenAI’s image model using your own key. Video generation isn’t connected yet.</div>
          <ImageKey />
        </div>
      </div>
    </>
  );
}

type FbStats = { count: number; up: number; down: number; pending: number; rules: string[]; at: number };
type FbApi = { stats: () => Promise<FbStats>; review: () => Promise<FbStats>; clear: () => Promise<FbStats> };
/** What Zero learned from thumbs up/down: on by default, reviewed in the background, all on this computer. */
type Sorter = { id: string; name: string; speed: string; available: boolean };
const SORTER_BRAND: Record<string, BrandId> = { "claude-api": "claude", "claude-cli": "claude", "gemini-api": "gemini", "gemini-cli": "gemini", "openrouter-api": "gemini", "openai-api": "openai", "codex-cli": "openai", ollama: "ollama" };
/** Which small model sorts messages for Auto: the fastest one you have, or one you pick. */
function SorterRow() {
  const sorter = useStore((x) => x.prefs.sorter ?? "auto");
  const setPrefs = useStore((x) => x.setPrefs);
  const [info, setInfo] = useState<{ auto: string | null; sorters: Sorter[] } | null>(null);
  useEffect(() => { void (window.zero as unknown as { agents?: { sorters?: (f?: boolean) => Promise<{ auto: string | null; sorters: Sorter[] }> } } | undefined)?.agents?.sorters?.(true).then(setInfo); }, []);
  const have = info?.sorters.filter((x) => x.available) ?? [];
  const auto = have.find((x) => x.id === info?.auto);
  const fast = have.some((x) => x.id.endsWith("-api") || x.id === "ollama");
  const opts = [
    { value: "auto", label: "Fastest available", icon: auto ? <Brand id={SORTER_BRAND[auto.id] ?? "auto"} size={14} /> : <Brand id="auto" size={14} />, hint: auto ? auto.name : "Nothing to sort with yet" },
    ...have.map((x) => ({ value: x.id, label: x.name, icon: <Brand id={SORTER_BRAND[x.id] ?? "auto"} size={14} />, hint: x.speed })),
  ];
  const cur = have.find((x) => x.id === sorter) ?? auto;
  return (
    <Row n="Sorts each message with" d={<>A small model reads your message and says what kind of work it is, so Auto picks the right model and plan. It starts while you type, so sending rarely waits.{cur && <> Now: <b>{cur.name}</b>, {cur.speed}.</>}{info && !fast && <> For under a second, add an Anthropic, Gemini or OpenAI API key, or run Ollama.</>}</>}>
      <Select width={250} value={have.some((x) => x.id === sorter) ? sorter : "auto"} onChange={(v) => setPrefs({ sorter: v === "auto" ? undefined : v })} options={opts} />
    </Row>
  );
}

const MODEL_OPTS = [AUTO, ...MODELS].map((m) => ({ value: m.id, label: m.name, icon: <Brand id={m.brand} size={14} />, hint: m.id === "auto" ? "Best for each message" : m.note }));

function RestoreButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>Restore past sessions</button>
      <AnimatePresence>{open && <RestoreSessions onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

function ProjectCard({ id }: { id: string }) {
  const s = useStore();
  const p = s.projects.find((x) => x.id === id)!;
  const [pick, setPick] = useState(false);
  const iconBtn = useRef<HTMLButtonElement>(null);
  return (
    <div className="proj-card">
      <div className="proj-card-top">
        <button ref={iconBtn} className="proj-icon-btn" onClick={() => setPick(!pick)} title="Change icon"><ProjectMark p={p} size={38} /></button>
        <Popover open={pick} onClose={() => setPick(false)} anchor={iconBtn} place="bottom-start" width={300}><IconPicker p={p} onChange={(x) => s.patchProject(p.id, x)} /></Popover>
        <div className="l" style={{ flex: 1, minWidth: 0 }}>
          <input className="inline-name big" value={p.name} onChange={(e) => s.patchProject(p.id, { name: e.target.value })} />
          <div className="d mono trunc">{p.path}{p.branch ? ` · ${p.branch}` : ""}</div>
        </div>
        {p.id === s.projectId ? <span className="cur-tag"><i />Current</span> : <button className="btn ghost sm" onClick={() => s.set({ projectId: p.id })}>Switch to</button>}
        <button className="btn sm" onClick={() => editProject(p.id)}>Settings</button>
        <button className="ib sm" title="Remove from Zero" onClick={() => editProject(p.id, "danger")}><Icon i={Delete02Icon} size={13} /></button>
      </div>
      <textarea className="proj-desc" rows={2} placeholder="What is this project? Agents read this before they start." value={p.description ?? ""} onChange={(e) => s.patchProject(p.id, { description: e.target.value })} />
      <div className="proj-meta">
        <span><Brand id={modelOf(p.defaultModel ?? s.model).brand} size={12} /> {modelOf(p.defaultModel ?? s.model).name}</span>
        <span>{p.env === "worktree" ? "Worktree per thread" : p.env === "ssh" ? `SSH · ${p.device}` : "Local"}</span>
        {p.branch && <span className="mono">{p.branch}</span>}
      </div>
    </div>
  );
}

function Projects() {
  const s = useStore();
  return (
    <>
      <div className="set-title"><h1>Projects</h1><RestoreButton /><button className="btn ink" onClick={s.addProject}><Icon i={Add01Icon} size={13} /> Open folder</button></div>
      <p className="lead">Icon, colour, description and defaults per project. Agents see the description and use the default model.</p>
      <div className="proj-list">{s.projects.map((p) => <ProjectCard key={p.id} id={p.id} />)}</div>
    </>
  );
}

export function SettingsView() {
  const s = useStore();
  const sec = s.settingsSection;
  const setSec = (x: string) => s.set({ settingsSection: x });
  const [newRule, setNewRule] = useState("");

  return (
    <div className="view">
      <div className="settings">
        <nav className="set-nav">
          <div className="h">Settings</div>
          {SECTIONS.map(([id, label, ic]) => (
            <button key={id} className={`nav-row ${sec === id ? "active" : ""}`} onClick={() => setSec(id)}>
              {sec === id && <motion.span layoutId="set-nav" className="nav-on" transition={spring} />}
              <Icon i={ic} size={15} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="set-body">
          <AnimatePresence mode="wait">
            <motion.div key={sec} className="set-in" initial={{ opacity: 0, y: 8, filter: "blur(3px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(3px)" }} transition={{ duration: 0.18 }}>
              {sec === "account" && <Account />}
              {sec === "integrations" && <Integrations />}
              {sec === "usage" && <UsageSettings />}
              {sec === "chat" && <ChatSettings />}
              {sec === "mods" && <ModsSettings />}
              {sec === "system" && <SystemSettings />}
              {sec === "experimental" && <ExperimentalSettings />}
              {sec === "permissions" && <PermissionSettings />}
              {sec === "browser" && <BrowserSettings />}
              {sec === "skills" && <SkillsSettings />}
              {sec === "memory" && <MemorySettings />}
              {sec === "projects" && <Projects />}

              {sec === "appearance" && (
                <>
                  <div className="set-title"><h1>Appearance</h1></div>
                  <div className="set-sec">
                    <div className="h">Theme</div>
                    <div className="theme-grid">
                      {THEMES.map((t) => (
                        <button key={t.id} className={`theme-card ${s.appearance.theme === t.id ? "on" : ""}`} onClick={() => s.setAppearance({ theme: t.id })}>
                          <span className="pv" style={{ background: t.side }}>
                            <span className="s"><i style={{ background: t.ink }} /><i style={{ background: t.ink, width: "70%" }} /><i style={{ background: t.ink, width: "80%" }} /></span>
                            <span className="m" style={{ background: t.bg }}><i style={{ background: t.ink, width: "60%" }} /><i style={{ background: t.ink }} /><i style={{ background: "var(--ac)", opacity: 0.9, width: "40%" }} /></span>
                          </span>
                          <span className="tn-l">{s.appearance.theme === t.id && <Icon i={Tick02Icon} size={12} />}{t.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="set-card">
                    <Row n="Accent" d="Selection, focus and links. Agent activity always uses the spectrum.">
                      <div className="swatches">{ACCENTS.map((a) => <button key={a.id} className={`swatch ${s.appearance.accent === a.id ? "on" : ""}`} style={{ background: a.c }} onClick={() => s.setAppearance({ accent: a.id })} title={a.id} />)}</div>
                    </Row>
                    <Row n="Text size" d={`${Math.round(s.appearance.scale * 100)}%`}>
                      <Segmented id="scale" value={String(s.appearance.scale)} onChange={(v) => s.setAppearance({ scale: Number(v) })} options={[{ value: "0.93", label: "S" }, { value: "1", label: "M" }, { value: "1.07", label: "L" }, { value: "1.14", label: "XL" }]} />
                    </Row>
                    <Row n="Density"><Segmented id="dens" value={s.appearance.density} onChange={(v) => s.setAppearance({ density: v })} options={[{ value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfortable" }]} /></Row>
                    <Row n="Sidebar layout"><Segmented id="lay" value={s.side.layout} onChange={(v) => s.setSide({ layout: v })} options={[{ value: "classic", label: "Classic" }, { value: "projects", label: "Projects" }, { value: "rail", label: "Rail" }]} /></Row>
                    <Row n="Sound effects" d="Soft chimes for send, finish and questions."><div style={{ display: "flex", gap: 8, alignItems: "center" }}><button className="btn ghost" onClick={() => sound("done")}>Preview</button><Switch on={s.prefs.sounds} onChange={(v) => s.setPrefs({ sounds: v })} /></div></Row>
                    <Row n="Reduce motion" d="Turns off waves, glows and springs."><Switch on={s.appearance.reduceMotion} onChange={(v) => s.setAppearance({ reduceMotion: v })} /></Row>
                  </div>
                </>
              )}

              {sec === "models" && (
                <>
                  <div className="set-title"><h1>Models & generation</h1></div>
                  <div className="set-card">
                    <Row n="Code uses" d="What Code starts with. Picking another model in Code changes this too.">
                      <Select width={220} value={s.mode === "code" ? s.model : s.prefs.codeModel ?? "auto"} onChange={(v) => { s.setPrefs({ codeModel: v }); if (s.mode === "code") s.set({ model: v }); }} options={MODEL_OPTS} />
                    </Row>
                    <Row n="Chat uses" d="What Chat starts with. Picking another model in Chat changes this too.">
                      <Select width={220} value={s.mode === "chat" ? s.model : s.prefs.chat?.model ?? "auto"} onChange={(v) => { s.setPrefs({ chat: { ...(s.prefs.chat ?? {}), model: v } }); if (s.mode === "chat") s.set({ model: v }); }} options={MODEL_OPTS} />
                    </Row>
                    <Row n="Default effort"><Segmented id="eff" value={s.effort} onChange={(v) => s.set({ effort: v })} options={EFFORTS.map((e) => ({ value: e, label: e }))} /></Row>
                  </div>
                  <div className="set-sec">
                    <div className="h">Auto</div>
                    <div className="set-card"><SorterRow /></div>
                  </div>
                  <div className="set-sec">
                    <div className="h">Image and video generation</div>
                    <div className="set-card">
                      <Row n="Choosing a model" d="Ask shows a picker in the chat the first time. Auto picks the best model for the task and cost.">
                        <Segmented id="gen" value={s.prefs.genMode} onChange={(v) => s.setPrefs({ genMode: v })} options={[{ value: "ask", label: "Ask me" }, { value: "auto", label: "Let Zero choose" }]} />
                      </Row>
                      {GEN_MODELS.map((g) => <Row key={g.id} n={g.name} d={`${g.maker} · ${g.kind} · ${g.note}`}><span className="mono muted">{g.cost} · {g.speed}</span></Row>)}
                    </div>
                  </div>
                </>
              )}

              {sec === "prompting" && (
                <>
                  <div className="set-title"><h1>Prompting</h1></div>
                  <p className="lead">Added to every agent's system prompt so the code it writes is small, idiomatic and verified.</p>
                  <div className="set-card">
                    {s.rules.map((r) => (
                      <div key={r.id} className="rule-row">
                        <Switch on={r.on} onChange={(v) => s.set({ rules: s.rules.map((x) => (x.id === r.id ? { ...x, on: v } : x)) })} />
                        <span style={{ flex: 1, color: r.on ? "var(--ink)" : "var(--ink-3)" }}>{r.text}</span>
                        {r.id.startsWith("u_") && <button className="ib sm" onClick={() => s.set({ rules: s.rules.filter((x) => x.id !== r.id) })}><Icon i={Delete02Icon} size={13} /></button>}
                      </div>
                    ))}
                    <div className="rule-row">
                      <Icon i={Add01Icon} size={15} className="muted" />
                      <input className="bare" placeholder="Add a rule, e.g. Use Zod for all input validation" value={newRule} onChange={(e) => setNewRule(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter" && newRule.trim()) { s.set({ rules: [...s.rules, { id: "u_" + Date.now(), text: newRule.trim(), on: true }] }); setNewRule(""); } }} />
                    </div>
                  </div>
                </>
              )}

              {sec === "notifications" && (
                <>
                  <div className="set-title"><h1>Notifications</h1></div>
                  <div className="set-card">
                    <Row n="Desktop notifications" d="When an agent finishes, fails or asks a question while Zero is in the background."><Switch on={s.prefs.notifications} onChange={(v) => s.setPrefs({ notifications: v })} /></Row>
                    <Row n="Sounds" d="Soft chimes for send, finish and questions.">
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}><button className="btn ghost" onClick={() => sound("done")}>Preview</button><Switch on={s.prefs.sounds} onChange={(v) => s.setPrefs({ sounds: v })} /></div>
                    </Row>
                  </div>
                </>
              )}

              {sec === "git" && (
                <>
                  <div className="set-title"><h1>Git & workspace</h1></div>
                  <div className="set-card">
                    <Row n="Worktree per thread" d="Each thread works on its own branch in its own folder, so parallel agents never collide."><Switch on={s.prefs.worktrees} onChange={(v) => s.setPrefs({ worktrees: v })} /></Row>
                    <Row n="Open previews automatically" d="Slide the side panel open when a file changes or a dev server is ready."><Switch on={s.prefs.autoDock} onChange={(v) => s.setPrefs({ autoDock: v })} /></Row>
                  </div>
                </>
              )}

              {sec === "keys" && <Keybinds />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
