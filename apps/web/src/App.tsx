import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SidebarLeftIcon, Search01Icon, Moon02Icon, Sun03Icon, VolumeHighIcon, VolumeOffIcon } from "@hugeicons/core-free-icons";
import { Icon, Logo } from "./icons";
import { useCoarse, useStore } from "./store";
import { fsApi, native, sysApi, isDesktop } from "./bridge";
import { Sidebar } from "./components/Sidebar";
import { TabBar, useTabMeta } from "./components/TabBar";
import { DropOverlay, SplitDivider, SplitHeader } from "./components/Layout";
import type { Tab } from "./store";
import { Dock } from "./components/Dock";
import { Palette, Toasts } from "./components/Overlays";
import { Home } from "./views/Home";
import { ThreadView } from "./views/ThreadView";
import { FileView, DocView, SettingsView } from "./lazy";
import { ResearchView, TasksView } from "./views/Pages";
import { ContextMenuHost } from "./ui";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ProjectEditorHost } from "./components/ProjectEditor";
import { QuickLookHost } from "./components/QuickLook";
import { ApprovalHost } from "./components/Permissions";
import { ChatHome, ModeSwitch } from "./components/ChatMode";
import { BotsHome, BotScheduler, BotSide, useBotSide } from "./components/Bots";
import { BotRelay } from "./components/BotLinks";
import { Onboarding } from "./components/Onboarding";
import { useRipple } from "./components/Woki";
import { ArtifactsLibrary } from "./components/Artifacts";
import { UsageAlerts } from "./components/Usage";
import { ModHost } from "./components/Mods";
import { systemApi } from "./components/SystemSettings";
import { AgentView } from "./views/Agents";
import { SelectionAsk } from "./components/SelectionAsk";
import { SpeakingPill } from "./components/Voice";
import { UpdateCard, UpdatePill } from "./components/Update";
import { Welcome } from "./views/Welcome";
import { EdgeGlow, spring } from "./effects";
import { actionFor } from "./keys";

const DARK = new Set(["dark", "graphite", "midnight"]);

/** The right-hand side of a split: any tab, with its own small header. */
function SplitPane({ tab }: { tab: Tab }) {
  const meta = useTabMeta(tab);
  const mode = useStore((s) => s.mode);
  const projects = useStore((s) => s.projects.length);
  return (
    <>
      <SplitHeader tab={tab} title={meta.title} icon={meta.icon} />
      <div className="view">
        <ErrorBoundary label="this pane" resetKey={tab.id}>
          {tab.kind === "home" && (mode === "bots" ? <BotsHome /> : mode === "chat" ? <ChatHome /> : !projects ? <Welcome /> : <Home start={tab.ref} />)}
          {tab.kind === "thread" && <ThreadView id={tab.ref} />}
          {tab.kind === "file" && <FileView path={tab.ref} />}
          {tab.kind === "doc" && <DocView id={tab.ref} />}
          {tab.kind === "research" && <ResearchView id={tab.ref} />}
          {tab.kind === "tasks" && <TasksView />}
          {tab.kind === "artifacts" && <ArtifactsLibrary />}
          {tab.kind === "settings" && <SettingsView />}
          {tab.kind === "agent" && <AgentView id={tab.ref} />}
        </ErrorBoundary>
      </div>
    </>
  );
}

export default function App() {
  useRipple();
  const s = useCoarse();
  const { appearance, tabs, active, side, setSide, palette, dock, tools, set } = s;
  const tab = tabs.find((t) => t.id === active) ?? tabs[0];
  const inThread = tab?.kind === "thread" || tab?.kind === "agent";
  const splitTab = s.split && s.split.tabId !== tab?.id ? tabs.find((t) => t.id === s.split!.tabId) : undefined;
  // Clicking the tab shown on the right swaps the two sides instead of losing the split.
  const prevActive = useRef(active);
  useEffect(() => {
    const st = useStore.getState();
    const cur = st.active;
    if (st.split && st.split.tabId === cur && prevActive.current !== cur && st.tabs.some((t) => t.id === prevActive.current)) st.set({ split: { ...st.split, tabId: prevActive.current } });
    if (st.split && (!st.tabs.some((t) => t.id === st.split!.tabId) || (st.split.tabId === cur && !st.tabs.some((t) => t.id === prevActive.current && t.id !== cur)))) st.set({ split: undefined });
    prevActive.current = cur;
  }, [active, tabs]);

  useEffect(() => {
    const r = document.documentElement;
    r.dataset.theme = appearance.theme;
    r.dataset.accent = appearance.accent;
    r.dataset.density = appearance.density;
    r.dataset.motion = appearance.reduceMotion ? "reduce" : "full";
    r.style.setProperty("--scale", String(appearance.scale));
    native?.setTheme(appearance.theme);
  }, [appearance]);

  useEffect(() => {
    if (native) document.documentElement.classList.add("is-electron", native.platform === "darwin" ? "is-mac" : "is-win");
    s.projects.forEach((p) => { if (!p.path.startsWith("~")) fsApi.allow(p.path); });
    Object.values(s.threads).forEach((t) => { if (t.cwd && !t.cwd.startsWith("~")) fsApi.allow(t.cwd); });
    sysApi.setPrefs(s.prefs);
    s.detectAgents();
    s.loadMemory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const st = useStore.getState();
      if ((e.target as HTMLElement)?.closest?.(".kb-recorder")) return;
      const act = actionFor(e, st.keybinds);
      if (!act || act === "save" || act === "askSelection") return;
      e.preventDefault();
      const cycle = (d: number) => { const i = st.tabs.findIndex((t) => t.id === st.active); set({ active: st.tabs[(i + d + st.tabs.length) % st.tabs.length].id }); };
      const run: Record<string, () => void> = {
        palette: () => set({ palette: !st.palette }),
        newThread: () => st.open({ kind: "home", ref: "" }),
        closeTab: () => st.close(st.active),
        nextTab: () => cycle(1),
        prevTab: () => cycle(-1),
        toggleSidebar: () => st.setSide({ open: !st.side.open }),
        toggleDock: () => set({ dock: { ...st.dock, open: !st.dock.open } }),
        terminal: () => st.openDock("terminal"),
        theme: () => st.setAppearance({ theme: DARK.has(st.appearance.theme) ? "light" : "dark" }),
        voice: () => window.dispatchEvent(new CustomEvent("zero:voice")),
      };
      run[act]?.();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [set]);

  // "Open with Zero Code" on a folder in Explorer (or a folder on the command line) opens it as a project.
  useEffect(() => systemApi()?.onOpenFolder((p) => useStore.getState().openFolder(p)), []);

  // Ctrl+1 / Ctrl+2 switch between Code and Chat.
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "1" || e.key === "2" || e.key === "3")) { e.preventDefault(); useStore.getState().setMode(e.key === "1" ? "code" : e.key === "2" ? "chat" : "bots"); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);

  const dark = DARK.has(appearance.theme);
  const botThread = tab?.kind === "thread" && s.threads[tab.ref]?.projectId?.startsWith("__bot:") ? s.threads[tab.ref] : undefined;
  const botSideOpen = useBotSide((x) => x.open);
  const showDock = botThread ? botSideOpen : inThread && dock.open;

  return (
    <div className="window">
      <header className="titlebar">
        <div className="tb-brand"><Logo size={18} /> Zero Code</div>
        <ModeSwitch />
        <BotScheduler />
        <BotRelay />
        <button className={`ib sm ${side.open ? "" : "on"}`} onClick={() => setSide({ open: !side.open })} title="Toggle sidebar (Ctrl B)"><Icon i={SidebarLeftIcon} size={15} /></button>
        <button className="tb-search no-drag" onClick={() => set({ palette: true })}><Icon i={Search01Icon} size={13} /> Search or run a command <span className="kbd">Ctrl K</span></button>
        <span className="grow" />
        <UpdatePill />
        <button className={`ib sm ${s.prefs.sounds ? "" : "muted-on"}`} onClick={() => s.setPrefs({ sounds: !s.prefs.sounds })} title={s.prefs.sounds ? "Mute sound effects" : "Unmute sound effects"} aria-pressed={!s.prefs.sounds}>
          <Icon i={s.prefs.sounds ? VolumeHighIcon : VolumeOffIcon} size={15} />
        </button>
        <button className="ib sm" onClick={() => s.setAppearance({ theme: dark ? "light" : "dark" })} title="Light / dark">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={String(dark)} style={{ display: "grid" }} initial={{ rotate: -90, opacity: 0, scale: 0.6 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 90, opacity: 0, scale: 0.6 }} transition={spring}>
              <Icon i={dark ? Sun03Icon : Moon02Icon} size={15} />
            </motion.span>
          </AnimatePresence>
        </button>
      </header>

      {false ? null : <div className={`body ${side.open ? "" : "no-side"} ${side.layout === "rail" ? "rail-layout" : ""} ${showDock ? "has-dock" : ""}`}>
        <ErrorBoundary label="the sidebar"><Sidebar /></ErrorBoundary>
        <main className="main">
          <TabBar dockable={inThread && !botThread} />
          <div className={`panes ${splitTab ? "split" : ""}`} style={splitTab ? { ["--r" as string]: s.split!.ratio } : undefined}>
          <div className="pane">
          <>
            <motion.div key={tab.id} className="view" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }}>
              <ErrorBoundary label="this tab" resetKey={tab.id}>
              {tab.kind === "home" && (s.mode === "bots" ? <BotsHome /> : s.mode === "chat" ? <ChatHome /> : !s.projects.length ? <Welcome /> : <Home start={tab.ref} />)}
              {tab.kind === "thread" && <ThreadView id={tab.ref} />}
              {tab.kind === "file" && <FileView path={tab.ref} />}
              {tab.kind === "doc" && <DocView id={tab.ref} />}
              {tab.kind === "research" && <ResearchView id={tab.ref} />}
              {tab.kind === "tasks" && <TasksView />}
              {tab.kind === "artifacts" && <ArtifactsLibrary />}
              {tab.kind === "settings" && <SettingsView />}
              {tab.kind === "agent" && <AgentView id={tab.ref} />}
              </ErrorBoundary>
            </motion.div>
          </>
          </div>
          {/* No exit animation: an interrupted exit left an empty dark pane behind. */}
          {splitTab && (
            <motion.div key={"split:" + splitTab.id} className="pane pane-2" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={spring}>
              <SplitPane tab={splitTab} />
            </motion.div>
          )}
          {splitTab && <SplitDivider />}
          </div>
        </main>
        {botThread ? <ErrorBoundary label="the bot panel"><BotSide thread={botThread} /></ErrorBoundary> : inThread ? <ErrorBoundary label="the side panel" resetKey={dock.tab}><Dock /></ErrorBoundary> : <div />}
      </div>}

      <AnimatePresence>{palette && <Palette />}</AnimatePresence>
      {/* First run (desktop): a short guided setup, shown once. */}
      <AnimatePresence>{isDesktop && !s.prefs.onboarded && <Onboarding />}</AnimatePresence>
      <Toasts />
      <DropOverlay />
      <ContextMenuHost />
      <ProjectEditorHost />
      <QuickLookHost />
      <ApprovalHost />
      <UsageAlerts />
      <ModHost />
      <SelectionAsk />
      <SpeakingPill />
      <UpdateCard />
    </div>
  );
}
