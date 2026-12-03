/* App artifacts: real projects an agent builds (frontend, API, SQLite). The panel shows the running
   app, its files, live logs and its version history, with run and stop. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PlayIcon, StopIcon, FolderOpenIcon, ArrowUpRight01Icon, Cancel01Icon, RefreshIcon, Loading03Icon, AppWindowIcon, GitCommitIcon, FileAddIcon, FolderAddIcon, MoreHorizontalIcon, Download04Icon, Database01Icon, Folder01Icon, File02Icon, ArrowRight01Icon, PencilEdit02Icon, Copy01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore } from "../store";
import { fileOps, sysApi, fsApi } from "../bridge";
import { FileView } from "../lazy";
import { FileIcon } from "../fileicons";
import { Shimmer } from "../effects";
import { spring, openContextMenu, type MenuItem } from "../ui";

type AppInfo = { id: string; name: string; kind?: string; path: string; url?: string; status?: string };
type Api = { data: (id: string, table?: string) => Promise<{ tables: { name: string; count: number }[]; table?: string; rows?: Record<string, unknown>[]; note?: string; error?: string }>; export: (id: string) => Promise<{ file?: string; error?: string }>; remove: (id: string) => Promise<unknown>; window: (id: string) => Promise<{ ok?: boolean; error?: string }>; run: (id: string) => Promise<{ status: string; url?: string; log?: string; step?: string }>; stop: (id: string) => Promise<unknown>; logs: (id: string) => Promise<{ status: string; web?: string; api?: string }>; tree: (id: string) => Promise<{ path: string; files: string[] }>; history: (id: string) => Promise<{ hash: string; subject: string; when: string }[]> };
const api = () => (window.zero as unknown as { apps?: Api } | undefined)?.apps;

/** Keep the library entry for an app in step with what the desktop side reports. */
export function upsertApp(app: AppInfo & { threadId?: string }) {
  useStore.setState((st) => {
    const cur = st.artifacts[app.id];
    const a = { id: app.id, title: app.name, kind: "app" as const, versions: cur?.versions ?? [{ code: app.path, at: Date.now() }], cur: 0, threadId: cur?.threadId ?? app.threadId, at: Date.now(), starred: cur?.starred, app: { ...(cur?.app ?? {}), path: app.path, url: app.url ?? cur?.app?.url, status: app.status ?? cur?.app?.status, appKind: app.kind ?? cur?.app?.appKind } };
    return { artifacts: { ...st.artifacts, [app.id]: a } };
  });
}

type Tab = "preview" | "code" | "data" | "logs" | "history";

export function AppPanel({ id, onClose }: { id: string; onClose?: () => void }) {
  const a = useStore((s) => s.artifacts[id]);
  const [tab, setTab] = useState<Tab>("preview");
  const [busy, setBusy] = useState<"" | "run" | "stop">("");
  const [err, setErr] = useState("");
  const app = a?.app;
  const status = busy === "run" ? "starting" : app?.status ?? "stopped";
  if (!a || !app) return <div className="media-empty">This app isn't available.</div>;

  const run = async () => {
    setBusy("run"); setErr("");
    const r: { status: string; url?: string; log?: string; step?: string } | undefined = await api()?.run(id).catch((e: Error) => ({ status: "failed", log: e.message }));
    if (r) { upsertApp({ id, name: a.title, path: app.path, url: r.url, status: r.status }); if (!r.url) setErr(`${r.step ?? "Start"} failed: ${(r.log ?? "").split("\n").slice(-3).join(" ")}`); }
    setBusy("");
  };
  const stop = async () => { setBusy("stop"); await api()?.stop(id).catch(() => {}); upsertApp({ id, name: a.title, path: app.path, url: undefined, status: "stopped" }); setBusy(""); };

  return (
    <div className="art-view appx">
      <div className="art-bar">
        <span className="art-mark"><Icon i={AppWindowIcon} size={15} /></span>
        <div className="art-title">
          <b className="trunc">{a.title}</b>
          <span className="appx-st">{status === "running" ? app.url?.replace(/^https?:\/\//, "") : status === "starting" ? <Shimmer>Installing and starting</Shimmer> : status === "failed" ? "Couldn't start" : "Stopped"}</span>
        </div>
        <div className="art-seg">
          {(["preview", "code", "data", "logs", "history"] as const).map((t) => (
            <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
              {tab === t && <motion.span layoutId={`appx-tab-${id}`} className="bg" transition={spring} />}
              <span>{t[0].toUpperCase() + t.slice(1)}</span>
            </button>
          ))}
        </div>
        <span className="art-sep" />
        {status === "running" ? <button className="ib sm" title="Stop" onClick={() => void stop()} disabled={busy !== ""}><Icon i={StopIcon} size={13} /></button>
          : <button className="ib sm" title="Run" onClick={() => void run()} disabled={busy !== ""}><Icon i={busy === "run" ? Loading03Icon : PlayIcon} size={13} className={busy === "run" ? "spin" : ""} /></button>}
        {app.url && <button className="ib sm" title="Open in your browser" onClick={() => sysApi.open(app.url!)}><Icon i={ArrowUpRight01Icon} size={13} /></button>}
        <button className="ib sm" title="More" onClick={(e) => openContextMenu(e, [
          { label: "Open in its own window", icon: AppWindowIcon, onClick: () => void api()?.window(id).then((r) => { if (r?.error) useStore.getState().toast({ title: "Couldn't open it", body: r.error, tone: "error" }); }) },
          { label: "Open folder", icon: FolderOpenIcon, onClick: () => void fileOps.reveal(app.path) },
          { label: "Export as zip", icon: Download04Icon, onClick: () => void api()?.export(id).then((r) => useStore.getState().toast(r?.file ? { title: "Exported", body: r.file, tone: "ok" } : { title: "Export failed", body: r?.error, tone: "error" })) },
          { sep: true },
          { label: "Delete app", icon: Delete02Icon, danger: true, onClick: () => { void api()?.remove(id).then(() => { useStore.setState((st) => { const n = { ...st.artifacts }; delete n[id]; return { artifacts: n }; }); onClose?.(); useStore.getState().toast({ title: `Deleted ${a.title}`, body: "Its folder is in the bin.", tone: "ok" }); }); } },
        ])}><Icon i={MoreHorizontalIcon} size={14} /></button>
        {onClose && <button className="ib sm" title="Close" onClick={onClose}><Icon i={Cancel01Icon} size={13} /></button>}
      </div>
      {busy === "run" && <div className="art-progress"><i /></div>}
      <AnimatePresence>{err && <motion.div className="art-err" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}><span className="trunc">{err}</span></motion.div>}</AnimatePresence>
      <div className="appx-body">
        {tab === "preview" && <Preview url={status === "running" ? app.url : undefined} onRun={() => void run()} busy={busy === "run"} />}
        {tab === "code" && <Code id={id} root={app.path} />}
        {tab === "data" && <Data id={id} />}
        {tab === "logs" && <Logs id={id} running={status === "running"} />}
        {tab === "history" && <History id={id} />}
      </div>
    </div>
  );
}

function Preview({ url, onRun, busy }: { url?: string; onRun: () => void; busy: boolean }) {
  const [n, setN] = useState(0);
  if (!url) return (
    <div className="appx-empty">
      <span className="appx-empty-ic"><Icon i={AppWindowIcon} size={22} /></span>
      <b>{busy ? "Starting the app" : "The app isn't running"}</b>
      <span>{busy ? "Installing packages the first time takes about a minute." : "Run it to use it here. Its API and database start with it."}</span>
      {!busy && <button className="appx-go" onClick={onRun}><Icon i={PlayIcon} size={12} /> Run app</button>}
    </div>
  );
  return (
    <div className="appx-frame">
      <button className="appx-reload" title="Reload" onClick={() => setN((x) => x + 1)}><Icon i={RefreshIcon} size={12} /></button>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <webview key={n} src={url} className="appx-wv" {...({ partition: "persist:zero-apps" } as any)} />
    </div>
  );
}

type Node = { name: string; path: string; dir: boolean; kids: Node[] };
function treeOf(entries: string[]) {
  const root: Node = { name: "", path: "", dir: true, kids: [] };
  for (const e of entries) {
    const dir = e.endsWith("/");
    const parts = e.replace(/\/$/, "").split("/");
    let cur = root;
    parts.forEach((p, i) => {
      const path = parts.slice(0, i + 1).join("/");
      let n = cur.kids.find((k) => k.name === p);
      if (!n) { n = { name: p, path, dir: dir || i < parts.length - 1, kids: [] }; cur.kids.push(n); }
      cur = n;
    });
  }
  const sort = (n: Node) => { n.kids.sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name)); n.kids.forEach(sort); };
  sort(root);
  return root;
}

function Code({ id, root }: { id: string; root: string }) {
  const [entries, setEntries] = useState<string[]>([]);
  const [cur, setCur] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set(["src", "server"]));
  const [edit, setEdit] = useState<null | { mode: "file" | "folder" | "rename"; at: string; value: string }>(null);
  const [ready, setReady] = useState(false);
  const sep = root.includes("\\") ? "\\" : "/";
  const abs = (rel: string) => root + sep + rel.split("/").join(sep);
  const load = async () => { const t = await api()?.tree(id); if (t) { setEntries(t.files); setCur((c) => c || t.files.find((f) => /src\/App\.tsx$/.test(f)) || t.files.find((f) => !f.endsWith("/")) || ""); } };
  useEffect(() => { void fsApi.allow(root).then(() => setReady(true)); void load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const tree = useMemo(() => treeOf(entries), [entries]);

  const commit = async () => {
    if (!edit || !edit.value.trim()) { setEdit(null); return; }
    const name = edit.value.trim().replace(/[\\/]+/g, "/");
    try {
      if (edit.mode === "rename") {
        const parent = edit.at.split("/").slice(0, -1).join("/");
        const to = parent ? `${parent}/${name}` : name;
        await fileOps.rename(abs(edit.at), abs(to));
        if (cur === edit.at) setCur(to);
      } else {
        const rel = edit.at ? `${edit.at}/${name}` : name;
        if (edit.mode === "folder") await fileOps.mkdir(abs(rel));
        else { await fileOps.mkdir(abs(rel.split("/").slice(0, -1).join("/") || ".")); await fsApi.write(abs(rel), ""); setCur(rel); }
        if (edit.at) setOpen((o) => new Set(o).add(edit.at));
      }
    } catch (e) { useStore.getState().toast({ title: "Couldn't do that", body: String((e as Error).message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""), tone: "error" }); }
    setEdit(null); void load();
  };
  const remove = async (n: Node) => {
    await fileOps.remove(abs(n.path)).catch(() => {});
    if (cur === n.path || cur.startsWith(n.path + "/")) setCur("");
    useStore.getState().toast({ title: `Moved ${n.name} to the bin`, tone: "ok" });
    void load();
  };
  const menu = (e: React.MouseEvent, n: Node) => openContextMenu(e, [
    ...(n.dir ? [{ label: "New file", icon: FileAddIcon, onClick: () => setEdit({ mode: "file", at: n.path, value: "" }) }, { label: "New folder", icon: FolderAddIcon, onClick: () => setEdit({ mode: "folder", at: n.path, value: "" }) }, { sep: true } as MenuItem] : []),
    { label: "Rename", icon: PencilEdit02Icon, onClick: () => setEdit({ mode: "rename", at: n.path, value: n.name }) },
    { label: "Copy path", icon: Copy01Icon, onClick: () => void navigator.clipboard?.writeText(abs(n.path)) },
    { sep: true },
    { label: "Delete", icon: Delete02Icon, danger: true, onClick: () => void remove(n) },
  ]);

  const input = (depth: number) => (
    <div className="appx-row editing" style={{ paddingLeft: 8 + depth * 12 }}>
      <Icon i={edit?.mode === "folder" ? Folder01Icon : File02Icon} size={13} />
      <input autoFocus value={edit!.value} placeholder={edit!.mode === "folder" ? "folder-name" : "file.tsx"} onChange={(e) => setEdit({ ...edit!, value: e.target.value })} onBlur={() => void commit()} onKeyDown={(e) => { if (e.key === "Enter") void commit(); if (e.key === "Escape") setEdit(null); }} />
    </div>
  );
  const row = (n: Node, depth: number): React.ReactNode => {
    const isOpen = open.has(n.path);
    return (
      <div key={n.path}>
        {edit?.mode === "rename" && edit.at === n.path ? input(depth) : (
          <button className={`appx-row ${!n.dir && n.path === cur ? "on" : ""}`} style={{ paddingLeft: 8 + depth * 12 }} onContextMenu={(e) => menu(e, n)}
            onClick={() => (n.dir ? setOpen((o) => { const x = new Set(o); if (x.has(n.path)) x.delete(n.path); else x.add(n.path); return x; }) : setCur(n.path))}>
            {n.dir ? <Icon i={ArrowRight01Icon} size={10} className={`appx-chev ${isOpen ? "open" : ""}`} /> : <span className="appx-chev-sp" />}
            {n.dir ? <Icon i={isOpen ? FolderOpenIcon : Folder01Icon} size={14} className="appx-fold" /> : <FileIcon name={n.name} size={13} />}
            <span className="trunc">{n.name}</span>
          </button>
        )}
        {n.dir && isOpen && (
          <div>
            {edit && edit.mode !== "rename" && edit.at === n.path && input(depth + 1)}
            {n.kids.map((k) => row(k, depth + 1))}
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="appx-code">
      <div className="appx-tree">
        <div className="appx-tree-h">
          <span>Files</span>
          <button className="ib sm" title="New file" onClick={() => setEdit({ mode: "file", at: "", value: "" })}><Icon i={FileAddIcon} size={13} /></button>
          <button className="ib sm" title="New folder" onClick={() => setEdit({ mode: "folder", at: "", value: "" })}><Icon i={FolderAddIcon} size={13} /></button>
          <button className="ib sm" title="Refresh" onClick={() => void load()}><Icon i={RefreshIcon} size={12} /></button>
        </div>
        <div className="appx-tree-b">
          {edit && edit.mode !== "rename" && edit.at === "" && input(0)}
          {tree.kids.map((n) => row(n, 0))}
        </div>
      </div>
      <div className="appx-file">{cur && ready ? <FileView key={cur} path={abs(cur)} /> : <div className="appx-empty"><span>Pick a file to edit it.</span></div>}</div>
    </div>
  );
}

function Data({ id }: { id: string }) {
  const [d, setD] = useState<Awaited<ReturnType<Api["data"]>> | null>(null);
  const load = (t?: string) => void api()?.data(id, t).then(setD);
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <div className="appx-empty"><Shimmer>Reading the database</Shimmer></div>;
  if (!d.tables.length) return (
    <div className="appx-empty"><span className="appx-empty-ic"><Icon i={Database01Icon} size={22} /></span><b>No database</b><span>{d.error ?? d.note ?? "This app doesn't keep a database."}</span></div>
  );
  const rows = d.rows ?? [];
  const cols = rows.length ? Object.keys(rows[0]) : [];
  return (
    <div className="appx-data">
      <div className="appx-tables">
        {d.tables.map((t) => <button key={t.name} className={t.name === d.table ? "on" : ""} onClick={() => load(t.name)}><span className="trunc">{t.name}</span><span className="n">{t.count}</span></button>)}
        <span className="grow" />
        <button className="ib sm" title="Refresh" onClick={() => load(d.table)}><Icon i={RefreshIcon} size={12} /></button>
      </div>
      <div className="appx-grid">
        {rows.length ? (
          <table>
            <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c} title={String(r[c] ?? "")}>{r[c] === null ? <span className="nil">null</span> : String(r[c])}</td>)}</tr>)}</tbody>
          </table>
        ) : <div className="appx-empty"><span>This table is empty.</span></div>}
      </div>
    </div>
  );
}

function Logs({ id, running }: { id: string; running: boolean }) {
  const [l, setL] = useState<{ web?: string; api?: string }>({});
  const box = useRef<HTMLPreElement>(null);
  useEffect(() => {
    let on = true;
    const tick = () => void api()?.logs(id).then((r) => { if (on) setL(r); });
    tick(); const t = setInterval(tick, 2000);
    return () => { on = false; clearInterval(t); };
  }, [id]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [l]);
  const text = [l.api && `── API ──\n${l.api}`, l.web && `── Frontend ──\n${l.web}`].filter(Boolean).join("\n\n");
  return <pre className="appx-logs" ref={box}>{text || (running ? "No output yet." : "Run the app to see its output.")}</pre>;
}

function History({ id }: { id: string }) {
  const [h, setH] = useState<{ hash: string; subject: string; when: string }[] | null>(null);
  useEffect(() => { void api()?.history(id).then(setH); }, [id]);
  if (!h) return <div className="appx-empty"><Shimmer>Loading history</Shimmer></div>;
  return (
    <div className="appx-hist">
      {h.map((c, i) => (
        <motion.div key={c.hash} className="appx-commit" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.02 }}>
          <span className="appx-dot"><Icon i={GitCommitIcon} size={12} /></span>
          <span className="appx-msg"><b>{c.subject}</b><span>{c.when} · <code>{c.hash}</code></span></span>
        </motion.div>
      ))}
    </div>
  );
}

/** The card in the conversation for an app the agent made or ran. */
export function AppCard({ id, name, running }: { id?: string; name: string; running?: boolean }) {
  const a = useStore((s) => (id ? s.artifacts[id] : undefined));
  const status = running ? "working" : a?.app?.status ?? "stopped";
  const open = () => { if (!id) return; const s = useStore.getState(); s.set({ dock: { ...s.dock, open: true, artifact: id, width: Math.min(980, Math.max(s.dock.width, Math.round(window.innerWidth * 0.5))) } }); };
  return (
    <motion.button className="appcard" onClick={open} disabled={!id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <span className="appcard-ic"><Icon i={AppWindowIcon} size={18} /></span>
      <span className="appcard-tx">
        <b className={running ? "chat-busy" : ""}>{a?.title ?? name}</b>
        <span className="appx-st">{status === "working" ? "Working on it" : status === "running" ? `Running · ${a?.app?.url?.replace(/^https?:\/\//, "") ?? ""}` : status === "failed" ? "Couldn't start" : "App · stopped"}</span>
      </span>
      <span className="art-card-go"><span>Open</span></span>
    </motion.button>
  );
}
