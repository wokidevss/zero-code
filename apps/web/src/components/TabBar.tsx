import { useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useTabStrip } from "./TabStrip";
import {
  Cancel01Icon, Add01Icon, Home01Icon, Task01Icon, Settings02Icon, File02Icon, Search02Icon, Table02Icon,
  PencilEdit02Icon, SidebarRightIcon, BubbleChatIcon, PinIcon, ArrowDown01Icon, Copy01Icon, LayoutLeftIcon, WorkflowSquare10Icon, FolderOpenIcon, CubeIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { ArtifactGlyph } from "./Artifacts";
import { Brand } from "../brand";
import { FileIcon } from "../fileicons";
import { useCoarse, useStore, modelOf, type Tab } from "../store";
import { fileOps } from "../bridge";
import { Menu, openContextMenu, spring, type MenuItem } from "../ui";
import { drag, moveItems } from "./Layout";
import { ContextMeter } from "./Compaction";
import { BotAvatar, useBots } from "./Bots";

export function useTabMeta(t: Tab) {
  const thread = useStore((s) => (t.kind === "thread" ? s.threads[t.ref] : t.kind === "agent" ? s.threads[t.ref.split("::")[0]] : undefined));
  const doc = useStore((s) => (t.kind === "doc" ? s.docs[t.ref] : undefined));
  const rs = useStore((s) => (t.kind === "research" ? s.research[t.ref] : undefined));
  const bot = useBots((s) => (thread?.projectId?.startsWith("__bot:") ? s.bots[thread.projectId.slice(6)] : undefined));
  const name = t.ref.split(/[\\/]/).pop() ?? t.ref;
  if (t.kind === "agent") {
    const tool = thread?.turns.flatMap((x) => (x.role === "assistant" ? x.blocks : [])).find((b) => b.k === "tool" && b.id === t.ref.split("::")[1]);
    const title = tool?.k === "tool" ? String(tool.input.description ?? tool.input.title ?? "Subagent") : "Subagent";
    return { title, icon: <Icon i={WorkflowSquare10Icon} size={14} />, running: tool?.k === "tool" && !tool.done };
  }
  const M: Record<Exclude<Tab["kind"], "agent">, () => { title: string; icon: React.ReactNode; running: boolean }> = {
    home: () => ({ title: useStore.getState().mode === "bots" ? "Bots" : useStore.getState().mode === "chat" ? "New chat" : "New thread", icon: <Icon i={Home01Icon} size={14} />, running: false }),
    artifacts: () => ({ title: "Artifacts", icon: <ArtifactGlyph size={14} />, running: false }),
    tasks: () => ({ title: "Tasks", icon: <Icon i={Task01Icon} size={14} />, running: false }),
    settings: () => ({ title: "Settings", icon: <Icon i={Settings02Icon} size={14} />, running: false }),
    file: () => ({ title: name, icon: <FileIcon name={name} size={15} />, running: false }),
    doc: () => ({ title: doc?.title || "Untitled", icon: <Icon i={File02Icon} size={14} />, running: doc?.status === "writing" }),
    research: () => ({ title: rs?.query ?? "Research", icon: <Icon i={Search02Icon} size={14} />, running: rs?.status === "running" }),
    thread: () => ({ title: thread?.title ?? "Thread", icon: bot ? <BotAvatar look={bot.look} size={16} hover={false} /> : thread ? <Brand id={modelOf(thread.model).brand} size={14} /> : <Icon i={BubbleChatIcon} size={14} />, running: thread?.status === "running" }),
  };
  return M[t.kind]();
}

function TabItem({ t }: { t: Tab }) {
  const s = useCoarse();
  const meta = useTabMeta(t);
  const on = s.active === t.id;
  const isSplit = s.split?.tabId === t.id;
  const menu = (e: React.MouseEvent) => openContextMenu(e, [
    ...(moveItems({ type: "tab", tabId: t.id }) as MenuItem[]),
    ...(isSplit ? [{ label: "Close split", onClick: () => s.set({ split: undefined }) }] : []),
    { sep: true },
    { label: t.pinned ? "Unpin tab" : "Pin tab", icon: PinIcon, onClick: () => s.togglePinTab(t.id) },
    { label: "Close", icon: Cancel01Icon, kbd: s.keybinds.closeTab?.replace(/\+/g, " "), onClick: () => s.close(t.id) },
    { label: "Close others", onClick: () => s.closeOthers(t.id) },
    { label: "Close to the right", onClick: () => s.closeRight(t.id) },
    { sep: true },
    ...(t.kind === "thread" ? [{ label: "Duplicate thread", icon: Copy01Icon, onClick: () => s.duplicateThread(t.ref) }] : []),
    ...(t.kind === "file" ? [
      { label: "Preview beside chat", icon: LayoutLeftIcon, onClick: () => s.previewFile(t.ref) },
      { label: "Reveal in folder", icon: FolderOpenIcon, onClick: () => fileOps.reveal(t.ref) },
      { label: "Copy path", icon: Copy01Icon, onClick: () => navigator.clipboard?.writeText(t.ref) },
    ] : []),
  ]);
  return (
    <motion.div data-strip-id={t.id} className={`tab ${on ? "on" : ""} ${t.pinned ? "pinned" : ""} ${isSplit ? "is-split" : ""}`}
      onPointerDown={() => s.set({ active: t.id })} onAuxClick={(e) => e.button === 1 && !t.pinned && s.close(t.id)} onContextMenu={menu}
      initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} exit={{ opacity: 0, width: 0, transition: { duration: 0.16 } }}
      transition={spring} title={meta.title}>
      <span className="tab-bg" />
      {on && <motion.span layoutId="tab-on" className="tab-on" transition={spring} />}
      {meta.icon}
      {!t.pinned && <span className={`trunc ${meta.running ? "chat-busy" : ""}`}>{meta.title}</span>}
      {isSplit && <span className="split-dot" title="Shown on the right" />}
      {!t.pinned && <button className="x" data-no-drag onPointerDown={(e) => e.stopPropagation()} onClick={() => s.close(t.id)}><Icon i={Cancel01Icon} size={12} /></button>}
    </motion.div>
  );
}

export function TabBar({ dockable }: { dockable: boolean }) {
  const { tabs, reorder, open, newDoc, newSheet, dock, set, mode } = useCoarse();
  const [menu, setMenu] = useState(false);
  const add = useRef<HTMLButtonElement>(null);
  const strip = useTabStrip<HTMLDivElement>({
    ids: tabs.map((t) => t.id),
    onReorder: (ids) => { const by = new Map(useStore.getState().tabs.map((t) => [t.id, t])); reorder(ids.map((id) => by.get(id)!).filter(Boolean)); },
    payload: (id) => ({ type: "tab", tabId: id }),
    label: (id) => { const t = useStore.getState().tabs.find((x) => x.id === id); return t ? (t.kind === "thread" ? useStore.getState().threads[t.ref]?.title ?? "Thread" : t.ref.split(/[\\/]/).pop() || t.kind) : "Tab"; },
  });
  return (
    <div className="tabbar">
      <div ref={strip} className="tabs">
        <AnimatePresence key={mode} initial={false}>{tabs.map((tb) => <TabItem key={tb.id} t={tb} />)}</AnimatePresence>
      </div>
      <button ref={add} className={`ib ${menu ? "on" : ""}`} onClick={() => setMenu(!menu)} title="New tab"><Icon i={Add01Icon} size={15} /></button>
      <Menu open={menu} onClose={() => setMenu(false)} anchor={add} width={220} items={[
        { label: "New thread", icon: PencilEdit02Icon, onClick: () => open({ kind: "home", ref: "" }) },
        { label: "New spreadsheet", icon: Table02Icon, onClick: () => newSheet() },
        { label: "New document", icon: File02Icon, onClick: () => newDoc() },
        { label: "Research", icon: Search02Icon, onClick: () => open({ kind: "home", ref: "research" }) },
        { sep: true },
        { label: "Tasks", icon: Task01Icon, onClick: () => open({ kind: "tasks", ref: "" }) },
      ]} />
      <span className="grow" />
      {useStore.getState().active.startsWith("thread:") && <ContextMeter threadId={useStore.getState().active.slice(7)} />}
      {dockable && <button className={`ib ${dock.open ? "on" : ""}`} onClick={() => set({ dock: { ...dock, open: !dock.open } })} title="Toggle side panel"><Icon i={SidebarRightIcon} size={16} /></button>}
    </div>
  );
}
