import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTabStrip } from "./TabStrip";
import {
  Globe02Icon, ComputerTerminal01Icon, GitBranchIcon, Rocket01Icon, ArrowLeft01Icon, ArrowRight01Icon, RefreshIcon,
  Cancel01Icon, Tick02Icon, Loading03Icon, Add01Icon, Cursor01Icon, PencilEdit02Icon, ComputerIcon, Tablet01Icon,
  SmartPhone01Icon, ArrowDown01Icon, CloudUploadIcon, ArrowUpRight01Icon, File02Icon, StopIcon, Maximize01Icon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { Brand } from "../brand";
import { FileIcon } from "../fileicons";
import { useCoarse, useStore } from "../store";
import { gitApi, isDesktop, type GitStatus, type Branch, type Commit } from "../bridge";
import { termApi } from "../bridge2";
import { Shimmer, Wave, Favicon } from "../effects";
import { Popover, spring, openContextMenu, type MenuItem } from "../ui";
import { drag, moveItems } from "./Layout";
import { FileView, DocView, TerminalPanel, nameOf } from "../lazy";
import { EntityView } from "./Entity";
import { ArtifactView } from "./Artifacts";
import { GitPanel } from "./GitPanel";
import { Preview } from "./Preview";
import { Deploy as DeployPanel } from "./Deploy";
import { AgentComputer } from "./AgentComputer";

type DockTab = "files" | "browser" | "terminal" | "changes" | "deploy" | "computer";
const TABS: { id: DockTab; label: string; icon: IconData }[] = [
  { id: "files", label: "Files", icon: File02Icon }, { id: "browser", label: "Preview", icon: Globe02Icon },
  { id: "changes", label: "Git", icon: GitBranchIcon }, { id: "terminal", label: "Terminal", icon: ComputerTerminal01Icon },
  { id: "deploy", label: "Deploy", icon: Rocket01Icon },
  { id: "computer", label: "Computer", icon: ComputerIcon },
];
const useProject = () => useStore((s) => s.projects.find((p) => p.id === s.projectId) ?? s.projects[0]);
const useThreadSend = () => {
  const active = useStore((s) => s.active);
  const send = useStore((s) => s.send);
  return (text: string) => { if (active.startsWith("thread:")) send(active.slice(7), text); };
};

type OpenFn = (t: { kind: "doc" | "file"; ref: string }) => void;
const asTab = (f: string) => (f.startsWith("doc:") ? { kind: "doc" as const, ref: f.slice(4) } : { kind: "file" as const, ref: f });
function fileMenu(f: string, files: string[], open: OpenFn, close: (p: string) => void): MenuItem[] {
  const st = () => useStore.getState();
  const plain = !/^(doc|entity|artifact):/.test(f);
  return [
    { label: "Open as tab", icon: Maximize01Icon, onClick: () => open(asTab(f)) },
    ...(plain ? [{ label: "Copy path", icon: File02Icon, onClick: () => { void navigator.clipboard?.writeText(f); st().toast({ title: "Path copied", tone: "ok" }); } }] : []),
    { sep: true },
    { label: "Close", icon: Cancel01Icon, onClick: () => close(f) },
    { label: "Close others", onClick: () => st().set({ dock: { ...st().dock, files: [f], file: f } }) },
    { label: "Close to the right", onClick: () => { const i = files.indexOf(f); st().set({ dock: { ...st().dock, files: files.slice(0, i + 1), file: f } }); } },
    { label: "Close all", danger: true, onClick: () => st().set({ dock: { ...st().dock, files: [], file: undefined } }) },
  ];
}

/* ---------------- Files: several live previews ---------------- */
function Files() {
  const { dock, set, closePreview, open } = useCoarse();
  const files = dock.files;
  const fstrip = useTabStrip<HTMLDivElement>({ ids: files, onReorder: (next) => set({ dock: { ...useStore.getState().dock, files: next } }), payload: (f) => ({ type: "preview", ref: f }), label: (f) => nameOf(f) });
  if (!files.length) return (
    <div className="dock-empty">
      <motion.div className="de-stack" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}><span /><span /><span /></motion.div>
      <b>Files open here as the agent works</b>
      <span>Edits, new files and anything you preview from the file tree.</span>
    </div>
  );
  const cur = dock.file && files.includes(dock.file) ? dock.file : files[files.length - 1];
  return (
    <>
      <div ref={fstrip} className="ftabs">
        {files.map((f) => {
          const name = f.startsWith("doc:") ? (useStore.getState().docs[f.slice(4)]?.title || "Document") + ".doc" : f.startsWith("entity:") ? (useStore.getState().entities[f.slice(7)]?.name || f.slice(7)) : f.startsWith("artifact:") ? (useStore.getState().artifacts[f.slice(9)]?.title || "Artifact") : nameOf(f);
          return (
            <motion.button key={f} data-strip-id={f} className={`ftab ${f === cur ? "on" : ""}`} onClick={() => set({ dock: { ...useStore.getState().dock, file: f } })} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={spring}
              onContextMenu={(e: React.MouseEvent) => openContextMenu(e, [...(moveItems({ type: "preview", ref: f }) as MenuItem[]), { sep: true }, ...fileMenu(f, files, open, closePreview)])}>
              {f === cur && <motion.span layoutId="ftab-on" className="ftab-bg" transition={spring} />}
              <FileIcon name={name} size={13} /><span className="trunc">{name}</span>
              <span className="x" onClick={(e) => { e.stopPropagation(); closePreview(f); }}><Icon i={Cancel01Icon} size={10} /></span>
            </motion.button>
          );
        })}
        <span className="grow" />
        <button className="ib sm" title="Open as tab" onClick={() => open(cur.startsWith("doc:") ? { kind: "doc", ref: cur.slice(4) } : { kind: "file", ref: cur })}><Icon i={Maximize01Icon} size={13} /></button>
      </div>
      <div className="fpane"><AnimatePresence mode="wait"><motion.div key={cur} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }} initial={{ opacity: 0, filter: "blur(3px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>{cur.startsWith("doc:") ? <DocView id={cur.slice(4)} /> : cur.startsWith("entity:") ? <EntityView k={cur.slice(7)} /> : cur.startsWith("artifact:") ? <ArtifactView id={cur.slice(9)} /> : <FileView path={cur} />}</motion.div></AnimatePresence></div>
    </>
  );
}

/* ---------------- Changes (git) ---------------- */
function Changes() {
  const project = useProject();
  const toast = useStore((s) => s.toast);
  const cwd = project?.path ?? "";
  const [st, setSt] = useState<GitStatus | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [log, setLog] = useState<Commit[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [diff, setDiff] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<"" | "commit" | "push">("");
  const [menu, setMenu] = useState(false);
  const [newB, setNewB] = useState("");
  const bBtn = useRef<HTMLButtonElement>(null);
  const load = useCallback(async () => {
    if (!cwd) return;
    const s = await gitApi.status(cwd).catch(() => ({ repo: false }) as GitStatus);
    setSt(s);
    if (s.repo) { setBranches(await gitApi.branches(cwd).catch(() => [])); setLog(await gitApi.log(cwd).catch(() => [])); }
  }, [cwd]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (open) gitApi.diff(cwd, open).then(setDiff).catch(() => setDiff("")); }, [open, cwd]);
  if (!st) return <div className="dp"><Shimmer>Reading repository</Shimmer></div>;
  if (!st.repo) return <div className="dp"><div className="dp-target"><Icon i={GitBranchIcon} size={18} /><div style={{ flex: 1 }}><div className="n">Not a git repository</div><div className="d">{cwd}</div></div><button className="btn ink" onClick={async () => setSt(await gitApi.init(cwd))}>Initialise git</button></div></div>;
  const files = st.files ?? [];
  const add = files.reduce((a, f) => a + f.add, 0), del = files.reduce((a, f) => a + f.del, 0);
  const checkout = async (b: string, create = false) => { setMenu(false); try { setSt(await gitApi.checkout(cwd, b, create)); load(); } catch (e) { toast({ title: "Couldn't switch branch", body: String(e), tone: "error" }); } };
  return (
    <>
      <div className="subbar">
        <button ref={bBtn} className="branch-btn" onClick={() => setMenu(!menu)}><Icon i={GitBranchIcon} size={13} /> <span className="trunc">{st.branch}</span><Icon i={ArrowDown01Icon} size={11} /></button>
        {(st.ahead ?? 0) > 0 && <span className="chip">↑{st.ahead}</span>}
        <span className="grow" />
        <span className="mono"><span className="add">+{add}</span> <span className="del">−{del}</span></span>
        <button className="ib sm" onClick={load}><Icon i={RefreshIcon} size={13} /></button>
      </div>
      <Popover open={menu} onClose={() => setMenu(false)} anchor={bBtn} width={270}>
        <div className="pop-h">Branches</div>
        {branches.map((b) => <button key={b.name} className="pop-i" onClick={() => checkout(b.name)}><Icon i={GitBranchIcon} size={13} /><span className="trunc">{b.name}</span><span className="r">{b.current ? <Icon i={Tick02Icon} size={13} /> : <span className="mi-hint">{b.when}</span>}</span></button>)}
        <div className="pop-sep" />
        <div className="pop-i"><Icon i={Add01Icon} size={13} /><input className="pop-input" placeholder="New branch name" value={newB} onChange={(e) => setNewB(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && newB.trim()) { checkout(newB.trim(), true); setNewB(""); } }} /></div>
      </Popover>
      <div className="changes">
        {files.length === 0 && <div className="clean-tree"><Icon i={Tick02Icon} size={16} /> Working tree clean</div>}
        {files.map((f, i) => (
          <div key={f.path}>
            <motion.button className={`change ${open === f.path ? "on" : ""}`} onClick={() => setOpen(open === f.path ? null : f.path)} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.03 }}>
              <span className={`m ${f.code}`}>{f.code}</span><FileIcon name={f.path} size={14} />
              <span className="p">{f.path.split("/").slice(0, -1).join("/")}{f.path.includes("/") ? "/" : ""}<b>{f.path.split("/").pop()}</b></span>
              <span className="mono"><span className="add">+{f.add}</span> <span className="del">−{f.del}</span></span>
            </motion.button>
            <AnimatePresence>
              {open === f.path && (
                <motion.div className="code" style={{ margin: "2px 10px 8px", borderRadius: 10 }} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                  <pre>{diff.split("\n").filter((l) => !/^(diff|index|---|\+\+\+)/.test(l)).slice(0, 120).map((l, j) => <div key={j} className={`dl ${l.startsWith("+") ? "a" : l.startsWith("-") ? "d" : ""}`}><span className="s">{l[0] === "+" || l[0] === "-" ? l[0] : ""}</span><span>{l.slice(1) || " "}</span></div>)}</pre>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
        {files.length > 0 && (
          <div className="pr-box">
            <textarea rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Commit message" />
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn" disabled={!msg.trim() || busy !== ""} onClick={async () => { setBusy("commit"); try { setSt(await gitApi.commit(cwd, msg.trim())); setMsg(""); load(); toast({ title: "Committed", body: msg.split("\n")[0], tone: "ok" }); } catch (e) { toast({ title: "Commit failed", body: String(e), tone: "error" }); } setBusy(""); }}>
                {busy === "commit" ? <Icon i={Loading03Icon} size={13} className="spin" /> : <Icon i={Tick02Icon} size={13} />} Commit all
              </button>
              <span className="grow" />
              <button className="btn ink" disabled={busy !== ""} onClick={async () => { setBusy("push"); try { await gitApi.push(cwd); toast({ title: "Pushed", body: st.branch, tone: "ok" }); load(); } catch (e) { toast({ title: "Push failed", body: String(e), tone: "error" }); } setBusy(""); }}>
                {busy === "push" ? <><Icon i={Loading03Icon} size={13} className="spin" /> <Shimmer>Pushing</Shimmer></> : <><Icon i={CloudUploadIcon} size={13} /> Push</>}
              </button>
            </div>
          </div>
        )}
        <div className="pop-h" style={{ padding: "12px 14px 4px" }}>History</div>
        {log.map((c) => <div key={c.hash} className="logrow"><span className="mono muted">{c.hash}</span><span className="trunc" style={{ flex: 1 }}>{c.subject}</span><span className="muted">{c.when}</span></div>)}
      </div>
    </>
  );
}

/* ---------------- Deploy (runs the real CLI) ---------------- */

export function Dock() {
  const { dock, set } = useCoarse();
  const [drag, setDrag] = useState(false);
  const startDrag = (e: React.MouseEvent) => {
    e.preventDefault(); setDrag(true);
    const x0 = e.clientX, w0 = dock.width;
    const move = (ev: MouseEvent) => set({ dock: { ...useStore.getState().dock, width: Math.max(360, Math.min(1100, w0 + (x0 - ev.clientX))) } });
    const up = () => { setDrag(false); window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
    window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
  };
  const hidden = (dock.hidden ?? []).filter((id) => TABS.some((t) => t.id === id));
  const order = [...(dock.order ?? []).filter((id) => TABS.some((t) => t.id === id)), ...TABS.map((t) => t.id).filter((id) => !(dock.order ?? []).includes(id))].filter((id) => !hidden.includes(id)) as DockTab[];
  const dstrip = useTabStrip<HTMLDivElement>({ ids: order, onReorder: (next) => set({ dock: { ...useStore.getState().dock, order: [...next, ...hidden] } }) });
  const setOrder = (o: string[], h = hidden) => set({ dock: { ...useStore.getState().dock, order: o, hidden: h } });
  const tabMenu = (id: DockTab): MenuItem[] => {
    const i = order.indexOf(id);
    const move = (to: number) => { const o = order.filter((x) => x !== id); o.splice(to, 0, id); setOrder(o); };
    return [
      { label: "Move left", disabled: i === 0, onClick: () => move(Math.max(0, i - 1)) } as MenuItem,
      { label: "Move right", onClick: () => move(Math.min(order.length - 1, i + 1)) },
      { label: "Move to start", onClick: () => move(0) },
      { sep: true },
      ...(order.length > 1 ? [{ label: `Hide ${TABS.find((t) => t.id === id)!.label}`, onClick: () => { setOrder(order.filter((x) => x !== id), [...hidden, id]); if (dock.tab === id) set({ dock: { ...useStore.getState().dock, tab: order.find((x) => x !== id)! } }); } }] : []),
      ...tabsMenu(),
    ];
  };
  const tabsMenu = (): MenuItem[] => [
    ...(hidden.length ? [{ label: "Show hidden tabs", items: hidden.map((h) => ({ label: TABS.find((t) => t.id === h)!.label, icon: TABS.find((t) => t.id === h)!.icon, onClick: () => setOrder([...order, h], hidden.filter((x) => x !== h)) })) } as MenuItem] : []),
    { label: "Reset tab order", onClick: () => setOrder([], []) },
  ];
  return (
    <motion.aside key={dock.flash} className={`dock ${dock.open ? "" : "closed"} ${drag ? "" : "anim"} ${dock.flash ? "glow on flash" : ""}`} style={{ ["--dw" as string]: dock.width + "px" }}
      initial={dock.flash ? { x: 40, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={spring}>
      <div className={`dock-resize ${drag ? "drag" : ""}`} onMouseDown={startDrag} />
      <AnimatePresence initial={false}>
        {dock.artifact && (
          <motion.div key={dock.artifact} className="dock-art" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} transition={spring}>
            <ArtifactView id={dock.artifact} onClose={() => set({ dock: { ...useStore.getState().dock, artifact: undefined } })} />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="dock-tabs" onContextMenu={(e) => { if (e.target === e.currentTarget) openContextMenu(e, tabsMenu()); }}>
        <div ref={dstrip} className="dtabs">
          {order.map((id) => { const t = TABS.find((x) => x.id === id)!; return (
            <button key={t.id} data-strip-id={t.id} title={t.label} className={`dtab ${dock.tab === t.id ? "on" : ""}`} onClick={() => set({ dock: { ...useStore.getState().dock, tab: t.id } })}
              onContextMenu={(e: React.MouseEvent) => openContextMenu(e, tabMenu(t.id))}>
              {dock.tab === t.id && <motion.span layoutId="dock-ind" className="ind" transition={spring} />}
              <Icon i={t.icon} size={14} /><span className="dl">{t.label}</span>
              {t.id === "files" && dock.files.length > 0 && <span className="count">{dock.files.length}</span>}
            </button>
          ); })}
        </div>
        <span className="grow" onContextMenu={(e) => openContextMenu(e, tabsMenu())} />
        <button className="ib sm" onClick={() => set({ dock: { ...dock, open: false } })}><Icon i={Cancel01Icon} size={14} /></button>
      </div>
      <div className="dock-body">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={dock.tab} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, position: "relative" }}
            initial={{ opacity: 0, x: 8, filter: "blur(3px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} exit={{ opacity: 0, x: -8, filter: "blur(3px)" }} transition={{ duration: 0.18 }}>
            {dock.tab === "files" && <Files />}
            {dock.tab === "browser" && <Preview />}
            {dock.tab === "terminal" && <TerminalPanel cwd={useStore.getState().threads[(useStore.getState().tabs.find((t) => t.id === useStore.getState().active)?.ref) ?? ""]?.cwd ?? useStore.getState().projects.find((p) => p.id === useStore.getState().projectId)?.path ?? ""} />}
            {dock.tab === "changes" && <GitPanel changes={<Changes />} />}
            {dock.tab === "deploy" && <DeployPanel />}
            {dock.tab === "computer" && <AgentComputer />}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}
