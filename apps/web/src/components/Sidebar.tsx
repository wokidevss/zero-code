import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, Reorder } from "motion/react";
import {
  PencilEdit02Icon, Search01Icon, Task01Icon, ArrowRight01Icon, ArrowDown01Icon, Add01Icon, Settings02Icon,
  FolderAddIcon, PinIcon, SlidersHorizontalIcon, Tick02Icon, DragDropVerticalIcon, File02Icon, Search02Icon,
  RefreshIcon, Copy01Icon, Delete02Icon, PaintBoardIcon, FolderOpenIcon, GitBranchIcon, Tag01Icon, LinkSquare02Icon,
  LayoutLeftIcon, Table02Icon, SparklesIcon, CubeIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { ArtifactGlyph } from "./Artifacts";
import { Brand } from "../brand";
import { FileIcon } from "../fileicons";
import { useCoarse, useStore, modelOf, type Thread, type Project } from "../store";
import { ChatSidebar, CHAT_PID } from "./ChatMode";
import { BotsSidebar } from "./Bots";
import { fsApi, sysApi, fileOps, type Entry } from "../bridge";
import { gitRemote } from "../bridge2";
import { gitX } from "../bridge3";
import { TAGS } from "../data";
import { Shimmer } from "../effects";
import { Popover, Switch, Segmented, openContextMenu, spring, type MenuItem } from "../ui";
import { ProjectGlyph, IconPicker } from "./IconPicker";
import { editProject } from "./ProjectEditor";

/** The name in the sidebar footer: the one set in Settings, else your git name, else "You". */
let gitName: Promise<string> | null = null;
function useMyName(): string {
  const set = useStore((s) => s.prefs.userName?.trim());
  const [git, setGit] = useState("");
  useEffect(() => { if (set) return; (gitName ??= gitX.identity().then((i) => i.name?.trim() ?? "", () => "")).then(setGit); }, [set]);
  return set || git || "You";
}

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); if (m < 1) return "now"; if (m < 60) return `${m}m`; const h = Math.round(m / 60); if (h < 24) return `${h}h`; return `${Math.round(h / 24)}d`; };
const COLORS = ["#1f6bff", "#5b5bf0", "#8b5cf6", "#e5488f", "#f2711c", "#138a4a", "#0b6e99", "#6b6f76"];

export function ProjectMark({ p, size = 22 }: { p: Project; size?: number }) {
  return <ProjectGlyph icon={p.icon} name={p.name} color={p.color} size={size} />;
}

function useProjectMenu() {
  const s = useCoarse();
  return (p: Project): MenuItem[] => [
    { label: "Open", icon: FolderOpenIcon, onClick: () => s.set({ projectId: p.id }) },
    { label: "New thread here", icon: PencilEdit02Icon, onClick: () => { s.set({ projectId: p.id }); s.open({ kind: "home", ref: "" }); } },
    { sep: true },
    { label: "Edit project…", icon: PencilEdit02Icon, onClick: () => editProject(p.id) },
    { label: "Change icon…", icon: PaintBoardIcon, onClick: () => window.dispatchEvent(new CustomEvent("zero:icon", { detail: p.id })) },
    { label: "Colour", icon: <span className="pdot lg" style={{ background: p.color }} />, items: COLORS.map((c) => ({ label: c, icon: <span className="pdot lg" style={{ background: c }} />, checked: p.color === c, onClick: () => s.patchProject(p.id, { color: c }) })) },
    { label: p.pinned ? "Unpin" : "Pin to top", icon: PinIcon, onClick: () => s.patchProject(p.id, { pinned: !p.pinned }) },
    ...(p.remote ? [{ label: "Open on GitHub", icon: LinkSquare02Icon, onClick: () => sysApi.open(p.remote!) } as MenuItem] : []),
    { label: "Copy path", icon: Copy01Icon, onClick: () => navigator.clipboard?.writeText(p.path) },
    { sep: true },
    { label: "Remove from Zero", icon: Delete02Icon, danger: true, onClick: () => s.removeProject(p.id) },
  ];
}

function ThreadRow({ t, active, indent = false }: { t: Thread; active: boolean; indent?: boolean }) {
  const s = useCoarse();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(t.title);
  const menu = (e: React.MouseEvent) => openContextMenu(e, [
    { label: "Open in new tab", icon: ArrowRight01Icon, onClick: () => s.open({ kind: "thread", ref: t.id }) },
    { label: "Rename", icon: PencilEdit02Icon, kbd: "F2", onClick: () => { setName(t.title); setRenaming(true); } },
    { label: t.pinned ? "Unpin" : "Pin", icon: PinIcon, onClick: () => s.patchThread(t.id, { pinned: !t.pinned }) },
    { label: "Duplicate", icon: Copy01Icon, onClick: () => s.duplicateThread(t.id) },
    { sep: true },
    { label: "Tag", icon: Tag01Icon, items: TAGS.map((g) => ({ label: g.label, icon: <span className="pdot lg" style={{ background: g.c }} />, checked: t.tags.includes(g.id), onClick: () => s.patchThread(t.id, { tags: t.tags.includes(g.id) ? t.tags.filter((x) => x !== g.id) : [...t.tags, g.id] }) })) },
    { label: "Move to project", icon: FolderOpenIcon, items: s.projects.map((p) => ({ label: p.name, icon: <ProjectMark p={p} size={15} />, checked: t.projectId === p.id, onClick: () => s.patchThread(t.id, { projectId: p.id }) })) },
    { label: "Mark as done", icon: Tick02Icon, onClick: () => s.patchThread(t.id, { status: "done", column: "done" }) },
    { sep: true },
    { label: "Delete", icon: Delete02Icon, danger: true, onClick: () => s.deleteThread(t.id) },
  ]);
  return (
    <motion.div layout="position" transition={spring} className="trow-wrap" onContextMenu={menu}>
      {renaming ? (
        <input className="trow-rename" autoFocus value={name} onChange={(e) => setName(e.target.value)}
          onBlur={() => { if (name.trim()) s.patchThread(t.id, { title: name.trim() }); setRenaming(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setRenaming(false); }} />
      ) : (
        <button className={`trow ${active ? "active" : ""} ${indent ? "indent" : ""}`} draggable onDragStart={(e) => { e.dataTransfer.setData("zero/thread", t.id); e.dataTransfer.effectAllowed = "move"; }} onClick={() => s.open({ kind: "thread", ref: t.id })} onDoubleClick={() => { setName(t.title); setRenaming(true); }}>
          {s.side.showAgent && <Brand id={modelOf(t.model).brand} size={14} />}
          <span className="t">{t.status === "running" ? <Shimmer>{t.title}</Shimmer> : t.title}</span>
          {t.status === "needs" ? <span className="needs">Needs you</span> : t.status === "error" ? <span className="fail">Failed</span> : s.side.showTime && <span className="tm">{ago(t.updated)}</span>}
        </button>
      )}
      {!renaming && <button className={`ib sm trow-pin ${t.pinned ? "on" : ""}`} onClick={() => s.patchThread(t.id, { pinned: !t.pinned })} title={t.pinned ? "Unpin" : "Pin"}><Icon i={PinIcon} size={13} /></button>}
    </motion.div>
  );
}

function Group({ label, lead, children, defaultOpen = true, count, onContext, action, onDropThread }: { label: string; lead?: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean; count?: number; onContext?: (e: React.MouseEvent) => void; action?: React.ReactNode; onDropThread?: (id: string) => void }) {
  const [open, setOpen] = useState(defaultOpen);
  const [over, setOver] = useState(false);
  return (
    <div className={`grp ${over ? "drop" : ""}`}
      onDragOver={(e) => { if (onDropThread && e.dataTransfer.types.includes("zero/thread")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { const id = e.dataTransfer.getData("zero/thread"); setOver(false); if (id && onDropThread) onDropThread(id); }}>
      <div className="sec gbtn" onClick={() => setOpen(!open)} onContextMenu={onContext}>
        {lead}<span className="trunc">{label}</span>{count !== undefined && <span className="gcount">{count}</span>}
        <span className="grp-act" onClick={(e) => e.stopPropagation()}>{action}</span>
        <Icon i={ArrowRight01Icon} size={11} className={`gchev ${open ? "open" : ""}`} />
      </div>
      <AnimatePresence initial={false}>
        {open && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }} style={{ overflow: "hidden" }}>{children}</motion.div>}
      </AnimatePresence>
    </div>
  );
}

function Threads() {
  const s = useCoarse();
  const { threads, projects, projectId, side, active, docs, research } = s;
  const projectMenu = useProjectMenu();
  const all = Object.values(threads).filter((t) => t.projectId !== CHAT_PID).sort((a, b) => b.updated - a.updated);
  const list = all.filter((t) => !t.parentId || !threads[t.parentId]);
  const activeRef = active.split(":").slice(1).join(":");
  const kids = (id: string) => all.filter((c) => c.parentId === id).sort((a, b) => a.created - b.created);
  const row = (t: Thread, indent?: boolean) => (
    <div key={t.id}>
      <ThreadRow t={t} active={t.id === activeRef} indent={indent} />
      {kids(t.id).length > 0 && <div className="kids">{kids(t.id).map((c) => <ThreadRow key={c.id} t={c} active={c.id === activeRef} indent />)}</div>}
    </div>
  );
  const isActive = (t: Thread) => t.status === "running" || t.status === "needs";

  const grouped = useMemo(() => {
    const activeShown = side.layout !== "projects" && side.group !== "status" && side.sections.some((x) => x.id === "running" && x.on);
    const rest = list.filter((t) => !t.pinned && !(activeShown && isActive(t)));
    if (side.group === "project" || side.layout === "projects") {
      const ordered = [...projects].sort((a, b) => Number(b.pinned ?? 0) - Number(a.pinned ?? 0) || (a.id === projectId ? -1 : b.id === projectId ? 1 : 0));
      return ordered.map((p) => ({ key: p.id, label: p.name, p, items: rest.filter((t) => t.projectId === p.id) })).filter((g) => g.items.length || side.layout === "projects");
    }
    if (side.group === "status") {
      const S: [string, (t: Thread) => boolean][] = [["Running", (t) => t.status === "running"], ["Needs you", (t) => t.status === "needs" || t.status === "error"], ["Done", (t) => t.status === "done"], ["Idle", (t) => t.status === "idle"]];
      return S.map(([label, f]) => ({ key: label, label, p: undefined, items: rest.filter(f) })).filter((g) => g.items.length);
    }
    const day = 864e5, now = Date.now();
    const D: [string, (t: Thread) => boolean][] = [["Today", (t) => now - t.updated < day], ["Yesterday", (t) => now - t.updated >= day && now - t.updated < 2 * day], ["Earlier", (t) => now - t.updated >= 2 * day]];
    return D.map(([label, f]) => ({ key: label, label, p: undefined, items: rest.filter(f) })).filter((g) => g.items.length);
  }, [list, side.group, side.layout, side.sections, projects, projectId]);

  const sections: Record<string, React.ReactNode> = {
    pinned: list.some((t) => t.pinned) && <Group key="pinned" label="Pinned">{list.filter((t) => t.pinned).map((t) => row(t))}</Group>,
    running: side.layout !== "projects" && side.group !== "status" && list.some((t) => isActive(t) && !t.pinned) && (
      <Group key="running" label="Active" count={list.filter((t) => isActive(t) && !t.pinned).length}>{list.filter((t) => isActive(t) && !t.pinned).map((t) => row(t))}</Group>
    ),
    threads: (
      <div key="threads">
        {grouped.map((g) => (
          <Group key={g.key} label={g.label} count={g.items.length}
            lead={g.p ? <ProjectMark p={g.p} size={side.layout === "projects" ? 18 : 14} /> : undefined}
            onContext={g.p ? (e) => openContextMenu(e, projectMenu(g.p!)) : undefined}
            onDropThread={g.p ? (id) => s.patchThread(id, { projectId: g.p!.id }) : undefined}
            action={g.p && side.layout === "projects" ? <button className="ib sm" title="New thread here" onClick={() => { s.set({ projectId: g.p!.id }); s.open({ kind: "home", ref: "" }); }}><Icon i={Add01Icon} size={13} /></button> : undefined}>
            {g.items.map((t) => row(t, side.layout === "projects"))}
            {g.p && side.layout === "projects" && !g.items.length && <div className="grp-empty">No threads yet</div>}
          </Group>
        ))}
      </div>
    ),
    docs: (Object.keys(docs).length > 0 || Object.keys(research).length > 0) && (
      <Group key="docs" label="Docs & research">
        {Object.values(docs).map((d) => <button key={d.id} className={`trow ${activeRef === d.id ? "active" : ""}`} onClick={() => s.open({ kind: "doc", ref: d.id })}><Icon i={File02Icon} size={14} /><span className="t">{d.status === "writing" ? <Shimmer>{d.title}</Shimmer> : d.title}</span></button>)}
        {Object.values(research).map((r) => <button key={r.id} className={`trow ${activeRef === r.id ? "active" : ""}`} onClick={() => s.open({ kind: "research", ref: r.id })}><Icon i={Search02Icon} size={14} /><span className="t">{r.status === "running" ? <Shimmer>{r.query}</Shimmer> : r.query}</span></button>)}
      </Group>
    ),
  };
  return <>{side.sections.filter((x) => x.on).map((x) => sections[x.id])}</>;
}

function TreeNode({ e, depth, reload }: { e: Entry; depth: number; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [kids, setKids] = useState<Entry[] | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [creating, setCreating] = useState<"" | "file" | "folder">("");
  const [name, setName] = useState(e.name);
  const s = useCoarse();
  const waved = useStore((st) => st.waves["file:" + e.path]);
  const sep = e.path.includes("\\") ? "\\" : "/";
  const parent = e.path.slice(0, e.path.lastIndexOf(sep));
  const loadKids = async () => setKids(await fsApi.list(e.path).catch(() => []));
  const toggle = async () => {
    if (!e.dir) return s.open({ kind: "file", ref: e.path });
    if (!kids) await loadKids();
    setOpen(!open);
  };
  const create = async (kind: "file" | "folder", n: string) => {
    const p = e.path + sep + n;
    if (kind === "file") { await fsApi.write(p, ""); s.open({ kind: "file", ref: p }); } else await fileOps.mkdir(p);
    setCreating(""); setOpen(true); loadKids();
  };
  const menu = (ev: React.MouseEvent) => openContextMenu(ev, [
    ...(e.dir ? [
      { label: "New file", icon: File02Icon, onClick: () => { setOpen(true); if (!kids) loadKids(); setCreating("file"); } },
      { label: "New folder", icon: FolderAddIcon, onClick: () => { setOpen(true); if (!kids) loadKids(); setCreating("folder"); } },
      { label: "New spreadsheet here", icon: Table02Icon, onClick: async () => { const p = e.path + sep + "sheet.csv"; await fsApi.write(p, ""); s.open({ kind: "file", ref: p }); loadKids(); } },
    ] as MenuItem[] : [
      { label: "Open", icon: ArrowRight01Icon, onClick: () => s.open({ kind: "file", ref: e.path }) },
      { label: "Preview beside chat", icon: LayoutLeftIcon, onClick: () => s.previewFile(e.path) },
      { label: "Add to chat", icon: PencilEdit02Icon, onClick: () => s.askAgent("", [{ name: e.name, path: e.path, kind: "code" }]) },
      { label: "Ask Zero to fix", icon: SparklesIcon, onClick: () => s.askAgent(`Review ${e.name} and fix any bugs you find.`, [{ name: e.name, path: e.path, kind: "code" }], true) },
    ] as MenuItem[]),
    { sep: true },
    { label: "Rename", icon: PencilEdit02Icon, kbd: "F2", onClick: () => { setName(e.name); setRenaming(true); } },
    { label: "Copy path", icon: Copy01Icon, onClick: () => navigator.clipboard?.writeText(e.path) },
    { label: "Reveal in folder", icon: FolderOpenIcon, onClick: () => fileOps.reveal(e.path) },
    { sep: true },
    { label: "Delete", icon: Delete02Icon, danger: true, hint: "to Recycle Bin", onClick: async () => { await fileOps.remove(e.path); s.close("file:" + e.path); reload(); } },
  ]);
  return (
    <>
      {renaming ? (
        <input className="tn-rename" style={{ marginLeft: 4 + depth * 12 + 18 }} autoFocus value={name} onChange={(x) => setName(x.target.value)}
          onBlur={async () => { setRenaming(false); if (name.trim() && name !== e.name) { await fileOps.rename(e.path, parent + sep + name.trim()); s.close("file:" + e.path); reload(); } }}
          onKeyDown={(x) => { if (x.key === "Enter") (x.target as HTMLInputElement).blur(); if (x.key === "Escape") { setName(e.name); setRenaming(false); } }} />
      ) : (
        <button className={`tn ${s.active === "file:" + e.path ? "sel" : ""}`} style={{ paddingLeft: 4 + depth * 12 }} onClick={toggle} onContextMenu={menu}
          draggable onDragStart={(ev) => { ev.dataTransfer.setData("zero/file", JSON.stringify({ path: e.path, name: e.name })); ev.dataTransfer.setData("text/plain", e.path); ev.dataTransfer.effectAllowed = "copy"; }}
          onKeyDown={(ev) => { if (ev.key === "F2") { setName(e.name); setRenaming(true); } }}>
          <span className={`chev ${open ? "open" : ""}`}>{e.dir && <Icon i={ArrowRight01Icon} size={11} />}</span>
          <FileIcon name={e.name} dir={e.dir} open={open} size={16} />
          <span className="trunc">{e.name}</span>
          {waved ? <span className="wave-dot" title="Edited by an agent" /> : null}
        </button>
      )}
      <AnimatePresence initial={false}>
        {open && kids && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: "hidden" }}>
            {creating && (
              <input className="tn-rename" style={{ marginLeft: 4 + (depth + 1) * 12 + 18 }} autoFocus placeholder={creating === "file" ? "File name" : "Folder name"}
                onBlur={(x) => { if (x.target.value.trim()) create(creating, x.target.value.trim()); else setCreating(""); }}
                onKeyDown={(x) => { if (x.key === "Enter") (x.target as HTMLInputElement).blur(); if (x.key === "Escape") setCreating(""); }} />
            )}
            {kids.map((k) => <TreeNode key={k.path} e={k} depth={depth + 1} reload={loadKids} />)}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Files() {
  const project = useStore((s) => s.projects.find((p) => p.id === s.projectId));
  const { addProject, newSheet } = useCoarse();
  const [items, setItems] = useState<Entry[] | null>(null);
  const load = useCallback(() => { if (project) fsApi.list(project.path).then(setItems, () => setItems([])); }, [project]);
  useEffect(load, [load]);
  if (!project) return null;
  return (
    <div className="tree">
      <div className="sec" style={{ marginTop: 2 }}>
        <span className="trunc">{project.name}</span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 2 }}>
          <button className="ib sm" onClick={() => newSheet().then(load)} title="New spreadsheet"><Icon i={Table02Icon} size={13} /></button>
          <button className="ib sm" onClick={load} title="Refresh"><Icon i={RefreshIcon} size={13} /></button>
        </span>
      </div>
      {items && !items.length && <div className="empty-files">This folder is empty.<button className="btn" onClick={addProject}><Icon i={FolderAddIcon} size={14} /> Open another folder</button></div>}
      {items?.map((e) => <TreeNode key={e.path} e={e} depth={0} reload={load} />)}
    </div>
  );
}

function Customize() {
  const side = useStore((s) => s.side);
  const setSide = useStore((s) => s.setSide);
  return (
    <div className="cust">
      <div className="pop-h">Layout</div>
      <div className="layout-pick">
        {([["classic", "Classic"], ["projects", "Projects"], ["rail", "Rail"]] as const).map(([id, label]) => (
          <button key={id} className={`lp ${side.layout === id ? "on" : ""}`} onClick={() => setSide({ layout: id, open: true })}>
            <span className={`lp-pv ${id}`}><i /><i /><i /><b /></span>{label}
          </button>
        ))}
      </div>
      {side.layout !== "projects" && (
        <>
          <div className="pop-h">Group by</div>
          <div style={{ padding: "0 6px 4px" }}><Segmented id="grp" value={side.group} onChange={(g) => setSide({ group: g })} options={[{ value: "project", label: "Project" }, { value: "date", label: "Date" }, { value: "status", label: "Status" }]} /></div>
        </>
      )}
      <div className="pop-sep" />
      <div className="pop-h">Sections · drag to reorder</div>
      <Reorder.Group axis="y" values={side.sections} onReorder={(sections) => setSide({ sections })} style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {side.sections.map((x) => (
          <Reorder.Item key={x.id} value={x} className="pop-i reorder-i" whileDrag={{ scale: 1.02, boxShadow: "var(--sh-pop)" }}>
            <Icon i={DragDropVerticalIcon} size={14} className="muted" />{x.label}
            <span className="r" onPointerDown={(e) => e.stopPropagation()}><Switch on={x.on} onChange={(v) => setSide({ sections: side.sections.map((y) => (y.id === x.id ? { ...y, on: v } : y)) })} /></span>
          </Reorder.Item>
        ))}
      </Reorder.Group>
      <div className="pop-sep" />
      <div className="pop-i">Show times<span className="r"><Switch on={side.showTime} onChange={(v) => setSide({ showTime: v })} /></span></div>
      <div className="pop-i">Show agent icons<span className="r"><Switch on={side.showAgent} onChange={(v) => setSide({ showAgent: v })} /></span></div>
    </div>
  );
}

function Rail() {
  const s = useCoarse();
  const me = useMyName();
  const projectMenu = useProjectMenu();
  const live = Object.values(s.threads).filter((t) => t.status === "running" || t.status === "needs");
  return (
    <aside className="rail">
      <button className="rail-b" onClick={() => s.open({ kind: "home", ref: "" })} title="New thread"><Icon i={PencilEdit02Icon} size={17} /></button>
      <button className="rail-b" onClick={() => s.set({ palette: true })} title="Search"><Icon i={Search01Icon} size={17} /></button>
      <button className="rail-b" onClick={() => s.open({ kind: "tasks", ref: "" })} title="Tasks"><Icon i={Task01Icon} size={17} /></button>
      <div className="rail-sep" />
      {s.projects.map((p) => (
        <button key={p.id} className={`rail-p ${p.id === s.projectId ? "on" : ""}`} title={p.name} onClick={() => s.set({ projectId: p.id })} onContextMenu={(e) => openContextMenu(e, projectMenu(p))}>
          <ProjectMark p={p} size={28} />
        </button>
      ))}
      <button className="rail-b" onClick={s.addProject} title="Open folder"><Icon i={FolderAddIcon} size={16} /></button>
      <div className="rail-sep" />
      {live.map((t) => (
        <button key={t.id} className="rail-t" title={t.title} onClick={() => s.open({ kind: "thread", ref: t.id })}>
          <Brand id={modelOf(t.model).brand} size={16} />{t.status === "running" ? <span className="rail-run" /> : <span className="rail-need" />}
        </button>
      ))}
      <span className="grow" />
      <button className="rail-b" onClick={() => s.setSide({ layout: "classic" })} title="Expand sidebar"><Icon i={LayoutLeftIcon} size={16} /></button>
      <button className="rail-b" onClick={() => s.openSettings()} title="Settings"><Icon i={Settings02Icon} size={16} /></button>
    </aside>
  );
}

export function Sidebar() {
  const s = useCoarse();
  const me = useMyName();
  const { projects, projectId, side, setSide, open, addProject, set, threads, active } = s;
  const [menu, setMenu] = useState<"" | "proj" | "cust" | "icon">("");
  const [iconFor, setIconFor] = useState<string | null>(null);
  const projBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { const h = (e: Event) => { setIconFor((e as CustomEvent).detail); setMenu("icon"); }; window.addEventListener("zero:icon", h); return () => window.removeEventListener("zero:icon", h); }, []);
  const custBtn = useRef<HTMLButtonElement>(null);
  const projectMenu = useProjectMenu();
  const p = projects.find((x) => x.id === projectId) ?? projects[0];
  const activeCount = Object.values(threads).filter((t) => t.status === "running" || t.status === "needs").length;

  useEffect(() => {
    if (!p) return;
    gitRemote(p.path).then((r) => { if (r.repo) s.patchProject(p.id, { branch: r.branch, remote: r.web ?? null }); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.id]);

  const foot = (
    <div className="side-foot">
      <button className="me" onClick={() => s.openSettings("account")}>
        <span className="avatar">{s.prefs.avatar ? <img src={s.prefs.avatar} alt="" /> : me[0].toUpperCase()}</span>
        <span className="trunc"><div className="n">{me}</div><div className="s">{s.agents.filter((a) => a.installed).length} agents · {projects.length} projects</div></span>
      </button>
      <button className="ib" onClick={() => s.openSettings(s.mode === "chat" ? "chat" : undefined)} title="Settings"><Icon i={Settings02Icon} size={16} /></button>
    </div>
  );
  // Chat mode (and Code mode before any folder is open) don't need a project.
  if (s.mode === "bots") return <aside className="side"><BotsSidebar />{foot}</aside>;
  if (s.mode === "chat" || !p) return (
    <aside className="side">
      {s.mode === "chat" ? <ChatSidebar /> : (
        <div className="side-empty">
          <b>Open a project to code</b>
          <span>Point Zero at a folder and agents work inside it, with git, previews and a terminal.</span>
          <button className="btn ink" onClick={() => addProject()}><Icon i={FolderAddIcon} size={13} /> Open folder…</button>
          <button className="lnk" onClick={() => s.setMode("chat")}>Or just chat</button>
        </div>
      )}
      {foot}
    </aside>
  );
  if (side.layout === "rail") return <Rail />;

  return (
    <aside className="side">
      <button ref={projBtn} className="proj-switch" onClick={() => setMenu(menu === "proj" ? "" : "proj")} onContextMenu={(e) => openContextMenu(e, projectMenu(p))}>
        <ProjectMark p={p} size={26} />
        <span className="trunc" style={{ flex: 1 }}>
          <div className="pn trunc">{p.name}</div>
          <div className="pp trunc">{p.branch ? <><Icon i={GitBranchIcon} size={10} /> {p.branch}</> : p.path}</div>
        </span>
        <Icon i={ArrowDown01Icon} size={13} className="muted" />
      </button>
      <Popover open={menu === "icon"} onClose={() => setMenu("")} anchor={projBtn} place="right-start" gap={10} width={300}>
        {iconFor && projects.find((x) => x.id === iconFor) && <IconPicker p={projects.find((x) => x.id === iconFor)!} onChange={(x) => s.patchProject(iconFor, x)} />}
      </Popover>
      <Popover open={menu === "proj"} onClose={() => setMenu("")} anchor={projBtn} place="bottom-start" width={264}>
        <div className="pop-h">Projects</div>
        {projects.map((x) => (
          <button key={x.id} className="pop-i" onClick={() => { set({ projectId: x.id }); setMenu(""); }} onContextMenu={(e) => openContextMenu(e, projectMenu(x))}>
            <ProjectMark p={x} size={18} /><span className="trunc">{x.name}</span>
            <span className="r">{x.id === projectId && <Icon i={Tick02Icon} size={14} />}<span className="ib sm pe-edit" title="Edit project" onClick={(e) => { e.stopPropagation(); setMenu(""); editProject(x.id); }}><Icon i={PencilEdit02Icon} size={12} /></span></span>
          </button>
        ))}
        <div className="pop-sep" />
        <button className="pop-i" onClick={() => { setMenu(""); addProject(); }}><Icon i={FolderAddIcon} size={15} /> Open folder…</button>
      </Popover>

      <nav className="nav">
        <button className={`nav-row ${active === "home:" ? "active" : ""}`} onClick={() => open({ kind: "home", ref: "" })}><Icon i={PencilEdit02Icon} size={16} /> New thread <span className="r"><span className="kbd">Ctrl N</span></span></button>
        <button className="nav-row" onClick={() => set({ palette: true })}><Icon i={Search01Icon} size={16} /> Search <span className="r"><span className="kbd">Ctrl K</span></span></button>
        <button className={`nav-row ${active === "tasks:" ? "active" : ""}`} onClick={() => open({ kind: "tasks", ref: "" })}><Icon i={Task01Icon} size={16} /> Tasks <span className="r">{activeCount > 0 && <span className="count">{activeCount}</span>}</span></button>
        <button className={`nav-row ${active === "artifacts:" ? "active" : ""}`} onClick={() => open({ kind: "artifacts", ref: "" })}><span className="nav-glyph"><ArtifactGlyph size={16} /></span> Artifacts <span className="r">{Object.keys(s.artifacts).length > 0 && <span className="count">{Object.keys(s.artifacts).length}</span>}</span></button>
      </nav>

      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <div style={{ flex: 1 }}><Segmented id="side-seg" value={side.view} onChange={(v) => setSide({ view: v })} options={[{ value: "threads", label: "Threads" }, { value: "files", label: "Files" }]} /></div>
        <button ref={custBtn} className={`ib ${menu === "cust" ? "on" : ""}`} onClick={() => setMenu(menu === "cust" ? "" : "cust")} title="Customise sidebar"><Icon i={SlidersHorizontalIcon} size={15} /></button>
        <Popover open={menu === "cust"} onClose={() => setMenu("")} anchor={custBtn} place="right-start" gap={10} width={268}><Customize /></Popover>
      </div>

      <div className="side-scroll">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={side.view + side.layout} initial={{ opacity: 0, x: side.view === "files" ? 8 : -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            {side.view === "threads" ? <Threads /> : <Files />}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="side-foot">
        <button className="me" onClick={() => s.openSettings("account")}>
          <span className="avatar">{s.prefs.avatar ? <img src={s.prefs.avatar} alt="" /> : me[0].toUpperCase()}</span>
          <span className="trunc"><div className="n">{me}</div><div className="s">{s.agents.filter((a) => a.installed).length} agents · {projects.length} projects</div></span>
        </button>
        <button className="ib" onClick={() => s.openSettings()} title="Settings"><Icon i={Settings02Icon} size={16} /></button>
      </div>
    </aside>
  );
}
