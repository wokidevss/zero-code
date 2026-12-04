import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RefreshIcon,
  Search01Icon, PencilEdit02Icon, File02Icon, Search02Icon, Task01Icon, Settings02Icon, Moon02Icon, FolderAddIcon,
  BrainIcon, Globe02Icon, GitBranchIcon, Rocket01Icon, Cancel01Icon, QuestionIcon, Tick02Icon, AlertCircleIcon, Table02Icon,
  ComputerTerminal01Icon, PaintBoardIcon, Plug01Icon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { Brand, type BrandId } from "../brand";
import { FileIcon } from "../fileicons";
import { useCoarse, useStore, modelOf, type Toast } from "../store";
import { fsApi, isDesktop, type FileHit } from "../bridge";
import { checkForUpdates } from "./Update";
import { searchFiles } from "../bridge2";
import { ProjectMark } from "./Sidebar";
import { spring } from "../ui";

type Kind = "all" | "threads" | "files" | "actions" | "projects";
type Item = { id: string; kind: Exclude<Kind, "all">; label: string; sub?: string; icon?: React.ReactNode; kbd?: string; run: () => void; preview?: () => React.ReactNode };

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
const I = (i: IconData) => <Icon i={i} size={15} />;

function FilePeek({ path }: { path: string }) {
  const [text, setText] = useState("");
  useEffect(() => { fsApi.read(path).then((r) => setText((r.text ?? "").split("\n").slice(0, 26).join("\n"))).catch(() => setText("")); }, [path]);
  return <pre className="peek-code">{text || " "}</pre>;
}

export function Palette() {
  const s = useCoarse();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [sel, setSel] = useState(0);
  const [hits, setHits] = useState<FileHit[]>([]);
  const inp = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const project = s.projects.find((p) => p.id === s.projectId);
  useEffect(() => { inp.current?.focus(); }, []);
  useEffect(() => { if (!project) return; let live = true; searchFiles(project.path, q, 12).then((h) => live && setHits(h)); return () => { live = false; }; }, [q, project]);
  const close = () => s.set({ palette: false });

  const items = useMemo<Item[]>(() => {
    const dark = !["light", "paper"].includes(s.appearance.theme);
    const actions: Item[] = [
      { id: "new", kind: "actions", label: "New thread", icon: I(PencilEdit02Icon), kbd: "Ctrl N", run: () => s.open({ kind: "home", ref: "" }) },
      { id: "sheet", kind: "actions", label: "New spreadsheet", icon: I(Table02Icon), run: () => s.newSheet() },
      { id: "doc", kind: "actions", label: "New document", icon: I(File02Icon), run: () => s.newDoc() },
      { id: "research", kind: "actions", label: "Research the web", icon: I(Search02Icon), run: () => s.open({ kind: "home", ref: "research" }) },
      { id: "folder", kind: "actions", label: "Open folder…", icon: I(FolderAddIcon), run: () => s.addProject() },
      { id: "tasks", kind: "actions", label: "Tasks board", icon: I(Task01Icon), run: () => s.open({ kind: "tasks", ref: "" }) },
      { id: "terminal", kind: "actions", label: "Terminal", icon: I(ComputerTerminal01Icon), kbd: "Ctrl `", run: () => s.openDock("terminal") },
      { id: "changes", kind: "actions", label: "Changes and branches", icon: I(GitBranchIcon), run: () => s.openDock("changes") },
      { id: "preview", kind: "actions", label: "Browser preview", icon: I(Globe02Icon), run: () => s.openDock("browser") },
      { id: "deploy", kind: "actions", label: "Deploy", icon: I(Rocket01Icon), run: () => s.openDock("deploy") },
      { id: "agents", kind: "actions", label: "Sign in to agents", icon: I(Plug01Icon), run: () => s.openSettings("account") },
      { id: "memory", kind: "actions", label: "Memory", icon: I(BrainIcon), run: () => s.openSettings("memory") },
      { id: "appearance", kind: "actions", label: "Appearance", icon: I(PaintBoardIcon), run: () => s.openSettings("appearance") },
      { id: "settings", kind: "actions", label: "Settings", icon: I(Settings02Icon), run: () => s.openSettings() },
      ...(isDesktop ? [{ id: "update", kind: "actions", label: "Check for updates", icon: I(RefreshIcon), run: () => checkForUpdates() } as Item] : []),
      { id: "theme", kind: "actions", label: dark ? "Switch to light" : "Switch to dark", icon: I(Moon02Icon), kbd: "Ctrl Shift L", run: () => s.setAppearance({ theme: dark ? "light" : "dark" }) },
    ];
    const threads: Item[] = Object.values(s.threads).sort((a, b) => b.updated - a.updated).map((t) => ({
      id: t.id, kind: "threads", label: t.title, sub: `${s.projects.find((p) => p.id === t.projectId)?.name ?? ""} · ${ago(t.updated)}`, icon: <Brand id={modelOf(t.model).brand} size={15} />,
      run: () => s.open({ kind: "thread", ref: t.id }),
      preview: () => {
        const last = [...t.turns].reverse().find((x) => x.role === "assistant");
        const text = last?.role === "assistant" ? last.blocks.filter((b) => b.k === "text").map((b) => (b as { text: string }).text).join("\n") : "";
        return (
          <div className="peek-thread">
            <div className="peek-h"><Brand id={modelOf(t.model).brand} size={16} /><b>{t.title}</b></div>
            <div className="peek-meta"><span className={`chip ${t.status === "needs" ? "warn" : ""}`}>{t.status === "needs" ? "Needs you" : t.status}</span><span>{modelOf(t.model).name}</span><span>{ago(t.updated)}</span></div>
            <div className="peek-user">{(t.turns.find((x) => x.role === "user") as { text?: string })?.text}</div>
            {text && <div className="peek-ai">{text.slice(0, 360)}</div>}
          </div>
        );
      },
    }));
    const files: Item[] = hits.map((h) => ({ id: h.path, kind: "files", label: h.name, sub: h.rel, icon: <FileIcon name={h.name} size={15} />, run: () => s.open({ kind: "file", ref: h.path }), preview: () => <FilePeek path={h.path} /> }));
    const projects: Item[] = s.projects.map((p) => ({ id: p.id, kind: "projects", label: p.name, sub: p.branch ?? p.path, icon: <ProjectMark p={p} size={16} />, run: () => s.set({ projectId: p.id }) }));
    const t = q.trim().toLowerCase();
    const f = (xs: Item[]) => (t ? xs.filter((x) => x.label.toLowerCase().includes(t) || x.sub?.toLowerCase().includes(t)) : xs);
    const by: Record<Exclude<Kind, "all">, Item[]> = { threads: f(threads), files, actions: f(actions), projects: f(projects) };
    if (kind !== "all") return by[kind];
    return t ? [...by.threads.slice(0, 5), ...by.files.slice(0, 6), ...by.actions.slice(0, 6), ...by.projects.slice(0, 3)] : [...by.threads.slice(0, 4), ...by.actions.slice(0, 7), ...by.files.slice(0, 4)];
  }, [q, s, hits, kind]);
  useEffect(() => { setSel(0); }, [q, kind]);
  useEffect(() => { listRef.current?.querySelector(".pop-i.sel")?.scrollIntoView({ block: "nearest" }); }, [sel]);

  const KINDS: [Kind, string][] = [["all", "All"], ["threads", "Threads"], ["files", "Files"], ["actions", "Actions"], ["projects", "Projects"]];
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((x) => Math.min(items.length - 1, x + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSel((x) => Math.max(0, x - 1)); }
    if (e.key === "Tab") { e.preventDefault(); const i = KINDS.findIndex(([k]) => k === kind); setKind(KINDS[(i + (e.shiftKey ? KINDS.length - 1 : 1)) % KINDS.length][0]); }
    if (e.key === "Enter" && items[sel]) { items[sel].run(); close(); }
    if (e.key === "Escape") close();
  };
  const cur = items[sel];
  let last = "";
  const HEAD: Record<string, string> = { threads: "Threads", files: "Files", actions: "Actions", projects: "Projects" };

  return (
    <motion.div className="scrim" onMouseDown={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
      <motion.div className="palette" onMouseDown={(e) => e.stopPropagation()} initial={{ opacity: 0, scale: 0.97, y: -10, filter: "blur(6px)" }} animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.98, filter: "blur(4px)" }} transition={spring}>
        <div className="palette-in"><Icon i={Search01Icon} size={18} /><input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key} placeholder="Search threads, files, actions…" />{q && <button className="ib sm" onClick={() => setQ("")}><Icon i={Cancel01Icon} size={13} /></button>}</div>
        <div className="pal-kinds">
          {KINDS.map(([k, l]) => (
            <button key={k} className={kind === k ? "on" : ""} onClick={() => { setKind(k); inp.current?.focus(); }}>
              {kind === k && <motion.span layoutId="pal-kind" className="thumb" transition={spring} />}<span>{l}</span>
            </button>
          ))}
          <span className="grow" /><span className="mi-hint">Tab to switch</span>
        </div>
        <div className="pal-body">
          <div className="palette-list" ref={listRef}>
            {!items.length && <div className="pal-empty"><Icon i={Search01Icon} size={22} />Nothing matches “{q}”</div>}
            {items.map((c, i) => {
              const head = c.kind !== last ? (last = c.kind) : null;
              return (
                <div key={c.kind + c.id}>
                  {head && kind === "all" && <div className="pop-h">{HEAD[c.kind]}</div>}
                  <button className={`pop-i ${i === sel ? "sel" : ""}`} onMouseMove={() => setSel(i)} onClick={() => { c.run(); close(); }}>
                    {i === sel && <motion.span layoutId="pal-hl" className="hl" transition={spring} />}
                    {c.icon}
                    <span className="pal-tx"><span className="trunc">{c.label}</span>{c.sub && <span className="pal-sub trunc">{c.sub}</span>}</span>
                    {c.kbd && <span className="r"><span className="kbd">{c.kbd}</span></span>}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="pal-peek">
            <AnimatePresence mode="wait">
              <motion.div key={cur ? cur.kind + cur.id : "none"} initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} style={{ height: "100%" }}>
                {cur?.preview ? cur.preview() : cur ? <div className="peek-action">{cur.icon}<b>{cur.label}</b>{cur.sub && <span className="muted">{cur.sub}</span>}<span className="mi-hint">Press Enter</span></div> : null}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        <div className="palette-foot"><span><span className="kbd">↑↓</span> move</span><span><span className="kbd">Enter</span> open</span><span><span className="kbd">Tab</span> filter</span><span><span className="kbd">Esc</span> close</span></div>
      </motion.div>
    </motion.div>
  );
}

/** woki toast: hairline card, bottom-right stack, a thin life bar that pauses while hovered. */
function ToastCard({ t }: { t: Toast }) {
  const { dismiss, open } = useCoarse();
  const life = t.tone === "error" ? 9000 : t.tone === "ask" ? 12000 : 5000;
  const [paused, setPaused] = useState(false);
  const left = useRef(life);
  useEffect(() => {
    if (paused) return;
    const start = Date.now();
    const h = setTimeout(() => dismiss(t.id), left.current);
    return () => { clearTimeout(h); left.current -= Date.now() - start; };
  }, [paused, t.id, dismiss]);
  return (
    <motion.div layout className={`ui-toast ${t.tone ?? ""} ${paused ? "hold" : ""}`} style={{ ["--life" as string]: life + "ms" }}
      initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 20, transition: { duration: 0.2, ease: "easeIn" } }}
      transition={{ type: "spring", stiffness: 520, damping: 34 }}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onClick={() => { if (t.tab) { open(t.tab); dismiss(t.id); } }} role="status">
      <span className={`ui-toast-ico ${t.tone ?? ""}`}>{t.brand ? <Brand id={t.brand as BrandId} size={15} /> : <Icon i={t.tone === "ask" ? QuestionIcon : t.tone === "error" ? AlertCircleIcon : Tick02Icon} size={14} stroke={2.2} />}</span>
      <div className="ui-toast-tx"><b>{t.title}</b>{t.body && <span>{t.body}</span>}</div>
      <button className="ui-toast-x" aria-label="Dismiss" onClick={(e) => { e.stopPropagation(); dismiss(t.id); }}><Icon i={Cancel01Icon} size={12} /></button>
    </motion.div>
  );
}

export function Toasts() {
  const { toasts } = useCoarse();
  return (
    <div className="ui-toasts">
      <AnimatePresence initial={false}>{toasts.map((t) => <ToastCard key={t.id} t={t} />)}</AnimatePresence>
    </div>
  );
}
