import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import { openContextMenu } from "../ui";
import { EditorView, basicSetup } from "codemirror";
import { keymap } from "@codemirror/view";
import { EditorState, Compartment } from "@codemirror/state";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { FolderOpenIcon, ArrowRight01Icon, ViewIcon, CodeIcon, ZoomInAreaIcon, ZoomOutAreaIcon, SparklesIcon, Copy01Icon, Attachment01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { FileIcon, langOf } from "../fileicons";
import { fsApi, sysApi, liveFile, fileOps, allowFile } from "../bridge";
import { VideoPlayer, PdfViewer, DocxViewer, ViewerEmpty } from "../components/Viewers";
import { useStore } from "../store";
import { Markdown, WaveOn, spring, Shimmer } from "../effects";
import { Sheet } from "./Sheet";

const hl = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword], color: "var(--code-kw)" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "var(--code-str)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "var(--code-fn)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--code-com)", fontStyle: "italic" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--code-num)" },
  { tag: [t.tagName, t.typeName, t.className], color: "var(--code-tag)" },
  { tag: [t.propertyName, t.attributeName], color: "var(--code-prop)" },
  { tag: t.heading, fontWeight: "600", color: "var(--ink)" },
]);
const langFor = (name: string) => {
  const e = name.toLowerCase().split(".").pop() ?? "";
  if (["ts", "tsx", "js", "jsx", "mjs", "cjs", "mts"].includes(e)) return javascript({ typescript: e.startsWith("t") || e === "mts", jsx: e.endsWith("x") });
  if (e === "json") return json();
  if (["css", "scss"].includes(e)) return css();
  if (["html", "htm", "svg", "xml"].includes(e)) return html();
  if (["md", "mdx"].includes(e)) return markdown();
  if (e === "py") return python();
  return [];
};
const isUrl = (p: string) => /^(blob:|data:|https?:)/.test(p);
/** Attachments without a file on disk are previewed by URL; their name rides in the hash. */
export const nameOf = (p: string) => (isUrl(p) ? decodeURIComponent(p.split("#")[1] ?? "file") : p.split(/[\\/]/).pop() ?? p);
const extOf = (p: string) => nameOf(p).toLowerCase().split(".").pop() ?? "";
const KIND = (p: string) => {
  const e = extOf(p);
  if (/^(png|jpe?g|gif|webp|avif|bmp|ico)$/.test(e)) return "image";
  if (/^(mp4|mov|webm|mkv)$/.test(e)) return "video";
  if (/^(mp3|wav|m4a|ogg|flac)$/.test(e)) return "audio";
  if (e === "pdf") return "pdf";
  if (e === "docx") return "docx";
  if (/^(xlsx|xls)$/.test(e)) return "sheet";
  if (/^(csv|tsv)$/.test(e)) return "csv";
  if (/^(md|mdx)$/.test(e)) return "md";
  if (e === "json") return "json";
  return "code";
};

function CodeEditor({ path, text, onDirty }: { path: string; text: string; onDirty: (d: boolean) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const saved = useRef(text);
  const lang = useRef(new Compartment());
  const [pos, setPos] = useState({ line: 1, col: 1 });
  const [sel, setSel] = useState<{ x: number; y: number; text: string; from: number; to: number } | null>(null);
  const askAgent = useStore((s) => s.askAgent);
  const name = path.split(/[\\/]/).pop() ?? path;

  const selection = () => {
    const v = view.current;
    if (!v) return null;
    const r = v.state.selection.main;
    if (r.empty) return null;
    return { text: v.state.sliceDoc(r.from, r.to), from: v.state.doc.lineAt(r.from).number, to: v.state.doc.lineAt(r.to).number };
  };
  const send = (kind: "ask" | "fix" | "explain" | "add") => {
    const s = selection();
    if (!s) return;
    const ext = name.split(".").pop();
    const snippet = `\`${name}\` lines ${s.from}–${s.to}:\n\`\`\`${ext}\n${s.text}\n\`\`\`\n`;
    const lead = kind === "fix" ? "Fix the problem in this code and explain the change briefly.\n\n" : kind === "explain" ? "Explain what this code does and anything risky about it.\n\n" : "";
    askAgent(lead + snippet + (kind === "ask" || kind === "add" ? "\n" : ""), [{ name, path, kind: "code" }], kind === "fix" || kind === "explain" ? false : false);
    setSel(null);
  };

  useEffect(() => {
    const save = () => { const v = view.current!.state.doc.toString(); fsApi.write(path, v).then(() => { saved.current = v; onDirty(false); }); return true; };
    view.current = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: text,
        extensions: [
          basicSetup, lang.current.of(langFor(path)), syntaxHighlighting(hl), EditorView.lineWrapping,
          keymap.of([{ key: "Mod-s", run: save }, { key: "Mod-l", run: () => { send("ask"); return true; } }]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onDirty(u.state.doc.toString() !== saved.current);
            if (u.selectionSet || u.docChanged) {
              const m = u.state.selection.main;
              const l = u.state.doc.lineAt(m.head);
              setPos({ line: l.number, col: m.head - l.from + 1 });
              if (m.empty) setSel(null);
              else {
                const c = u.view.coordsAtPos(m.from);
                if (c) setSel({ x: c.left, y: c.top, text: u.state.sliceDoc(m.from, m.to), from: m.from, to: m.to });
              }
            }
          }),
          EditorView.domEventHandlers({ scroll: () => setSel(null) }),
        ],
      }),
    });
    return () => view.current?.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    const v = view.current;
    if (!v || v.state.doc.toString() === text) return;
    saved.current = text;
    v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text } });
    onDirty(false);
  }, [text, onDirty]);

  const menu = (e: React.MouseEvent) => {
    const has = Boolean(selection());
    openContextMenu(e, [
      ...(has ? [
        { label: "Ask Zero about this", icon: SparklesIcon, kbd: "Ctrl L", onClick: () => send("ask") },
        { label: "Fix this", icon: SparklesIcon, onClick: () => send("fix") },
        { label: "Explain this", icon: SparklesIcon, onClick: () => send("explain") },
        { sep: true } as const,
        { label: "Copy", icon: Copy01Icon, onClick: () => navigator.clipboard?.writeText(selection()!.text) },
      ] : []),
      { label: "Add file to chat", icon: Attachment01Icon, onClick: () => askAgent("", [{ name, path, kind: "code" }]) },
      { label: "Select all", onClick: () => { const v = view.current!; v.dispatch({ selection: { anchor: 0, head: v.state.doc.length } }); v.focus(); } },
    ]);
  };

  return (
    <>
      <div className="ed-host" ref={host} onContextMenu={menu} />
      {createPortal(
        <AnimatePresence>
          {sel && (
            <motion.div className="sel-ask code" style={{ left: sel.x + 40, top: sel.y }} initial={{ opacity: 0, y: 6, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={spring}
              onMouseDown={(e) => e.preventDefault()}>
              <button onClick={() => send("ask")}><Icon i={SparklesIcon} size={13} /> Ask Zero <span className="kbd">Ctrl L</span></button>
              <button onClick={() => send("fix")}>Fix</button>
              <button onClick={() => send("explain")}>Explain</button>
              <button onClick={() => send("add")} title="Add to chat"><Icon i={Attachment01Icon} size={13} /></button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
      <div className="ed-status"><span>Ln {pos.line}, Col {pos.col}</span>{sel && <span>{sel.text.split("\n").length} lines selected</span>}<span>{langOf(path)}</span><span className="grow" /><span>Select code, then Ctrl L to ask</span></div>
    </>
  );
}

function JsonTree({ v, k, depth = 0 }: { v: unknown; k?: string; depth?: number }) {
  const [open, setOpen] = useState(depth < 2);
  const isObj = v && typeof v === "object";
  if (!isObj) return <div className="jt-row" style={{ paddingLeft: depth * 14 }}>{k && <span className="jk">{k}:</span>} <span className={`jv ${typeof v}`}>{JSON.stringify(v)}</span></div>;
  const entries = Object.entries(v as object);
  return (
    <div>
      <button className="jt-row" style={{ paddingLeft: depth * 14 }} onClick={() => setOpen(!open)}>
        <Icon i={ArrowRight01Icon} size={10} className={`gchev ${open ? "open" : ""}`} />
        {k && <span className="jk">{k}:</span>} <span className="muted">{Array.isArray(v) ? `[${entries.length}]` : `{${entries.length}}`}</span>
      </button>
      {open && entries.map(([kk, vv]) => <JsonTree key={kk} k={kk} v={vv} depth={depth + 1} />)}
    </div>
  );
}

function MediaFrame({ children }: { children: React.ReactNode }) {
  return <motion.div className="media-stage" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={spring}>{children}</motion.div>;
}

/** A folder opened in the panel (a link to the chat's folder, say): its files, ready to open. */
function FolderView({ path }: { path: string }) {
  const [at, setAt] = useState(path);
  const [items, setItems] = useState<{ name: string; path: string; dir: boolean }[] | null>(null);
  const [err, setErr] = useState("");
  const previewFile = useStore((s) => s.previewFile);
  useEffect(() => { setAt(path); }, [path]);
  useEffect(() => {
    let gone = false; setItems(null); setErr("");
    // Like files, a folder someone linked may sit outside the open project: allow just it, then list.
    fsApi.list(at).catch(async (e) => { if (!/outside the opened project/i.test(String(e))) throw e; await allowFile(at); return fsApi.list(at); }).then((r) => { if (!gone) setItems(r); }, (e) => { if (!gone) setErr(String(e).replace(/^.*?: (Error: )?/, "")); });
    // Zero writes into this folder while you look at it: re-list quietly, and only re-render when something changed.
    const key = (r: { path: string }[]) => r.map((x) => x.path).join("\n");
    const tick = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      fsApi.list(at).then((r) => { if (!gone) setItems((cur) => (cur && key(cur) === key(r) ? cur : r)); }, () => {});
    }, 2500);
    return () => { gone = true; clearInterval(tick); };
  }, [at]);
  const sep = path.includes("\\") ? "\\" : "/";
  const base = path.split(/[\\/]/).slice(0, -1).join(sep);
  const trail = at.slice(base.length + 1).split(/[\\/]/).filter(Boolean);
  const open = (it: { path: string; dir: boolean }) => (it.dir ? setAt(it.path) : previewFile(it.path, true));
  const files = items?.filter((x) => !x.dir).length ?? 0, dirs = items?.filter((x) => x.dir).length ?? 0;
  return (
    <div className="view">
      <div className="ed-bar">
        <div className="crumbs" title={at}>
          {trail.map((c, i) => (
            <span key={i} className={`crumb ${i === trail.length - 1 ? "last" : ""}`}>
              {i > 0 && <Icon i={ArrowRight01Icon} size={10} />}
              {i === trail.length - 1
                ? <><FileIcon name={c} dir open size={14} /><b className="trunc">{c}</b></>
                : <button className="trunc crumb-btn" onClick={() => setAt([base, ...trail.slice(0, i + 1)].join(sep))}>{c}</button>}
            </span>
          ))}
        </div>
        <button className="ib sm" title="Show in File Explorer" onClick={() => fileOps.reveal(at)}><Icon i={FolderOpenIcon} size={13} /></button>
      </div>
      <div className="fv-scroll">
        {err ? <ViewerEmpty name={trail[trail.length - 1] ?? ""} text={err} />
          : !items ? <div className="media-empty"><Shimmer>Opening folder…</Shimmer></div>
            : !items.length ? <div className="fv-empty"><FileIcon name="" dir size={34} /><b>This folder is empty</b><span>Files Zero makes here show up as they're written.</span></div>
              : <>
                <div className="fv-count">{[dirs && `${dirs} ${dirs === 1 ? "folder" : "folders"}`, files && `${files} ${files === 1 ? "file" : "files"}`].filter(Boolean).join(", ")}</div>
                <div className="fv-list">
                  {items.map((it, i) => (
                    <motion.button key={it.path} className="fv-row" onClick={() => open(it)} title={it.name}
                      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: Math.min(i, 12) * 0.018 }}>
                      <FileIcon name={it.name} dir={it.dir} size={18} />
                      <span className="trunc">{it.name}</span>
                      {it.dir && <Icon i={ArrowRight01Icon} size={12} />}
                    </motion.button>
                  ))}
                </div>
              </>}
      </div>
    </div>
  );
}

export function FileView({ path }: { path: string }) {
  const name = nameOf(path);
  const kind = KIND(path);
  const wave = useStore((s) => s.waves["file:" + path] ?? 0);
  const project = useStore((s) => s.projects.find((p) => p.id === s.projectId));
  const [text, setText] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const [dirty, setDirty] = useState(false);
  const [rev, setRev] = useState(0);
  const [mode, setMode] = useState<"preview" | "source">(kind === "md" || kind === "json" ? "preview" : "source");
  const [zoom, setZoom] = useState(1);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const binary = ["image", "video", "audio", "pdf", "docx"].includes(kind);
  const clean = (e: unknown) => String(e).replace(/^(Error: )?Error invoking remote method '[^']+': (Error: )?/, "").replace(/^Error: /, "").replace(/^(E[A-Z]+): .*$/, (_m, c) => (c === "ENOENT" ? "This file no longer exists." : c === "EACCES" || c === "EPERM" ? "Zero isn't allowed to open this file." : _m));
  const [isDir, setIsDir] = useState(false);

  // Load, and reload when an agent writes the file or it changes on disk. Never leave the pane stuck.
  useEffect(() => {
    let gone = false;
    setErr("");
    if (rev === 0) { setText(null); setUrl(""); }
    // After a restart the folder may not be registered yet; allow this file and try once more.
    const retry = <T,>(fn: () => Promise<T>) => fn().catch(async (e) => { if (!/outside the opened project/i.test(String(e))) throw e; await allowFile(path); return fn(); });
    if (binary) {
      retry(() => sysApi.fileUrl(path)).then(
        (u) => { if (gone) return; if (!u) { setErr(`${name} can be previewed in the desktop app.`); return; } setUrl(rev ? `${u}${u.includes("?") ? "&" : "?"}v=${rev}` : u); },
        (e) => { if (!gone) setErr(clean(e)); });
    } else {
      retry(() => fsApi.read(path)).then(
        (r) => { if (gone) return; if (r.dir) { setIsDir(true); return; } setIsDir(false); if (r.tooLarge) setErr(`This file is ${(r.size / 1e6).toFixed(1)} MB, too large to open here.`); else setText(r.text ?? ""); },
        (e) => { if (!gone) setErr(clean(e)); });
    }
    return () => { gone = true; };
  }, [path, kind, wave, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setRev(0); setIsDir(false); }, [path]);
  useEffect(() => {
    if (isUrl(path)) return;
    return liveFile(path, () => { if (!dirtyRef.current) setRev((r) => r + 1); });
  }, [path]);

  const rel = isUrl(path) ? name : project && path.startsWith(project.path) ? path.slice(project.path.length + 1) : path;
  const parts = rel.split(/[\\/]/).filter(Boolean);
  const crumbs = parts.length > 3 ? [parts[0], "…", ...parts.slice(-2)] : parts;
  const parsedJson = useMemo(() => { try { return kind === "json" && text ? JSON.parse(text) : null; } catch { return null; } }, [kind, text]);

  if (isDir) return <FolderView path={path} />;
  return (
    <div className="view">
      <div className="ed-bar">
        <div className="crumbs" title={rel}>
          {crumbs.map((c, i) => (
            <span key={i} className={`crumb ${i === crumbs.length - 1 ? "last" : ""}`}>
              {i > 0 && <Icon i={ArrowRight01Icon} size={10} />}
              {i === crumbs.length - 1 ? <><FileIcon name={c} size={14} /><b className="trunc">{c}</b></> : <span className="trunc">{c}</span>}
            </span>
          ))}
        </div>
        {dirty && <span className="chip">Unsaved</span>}
        {(kind === "md" || kind === "json") && (
          <div className="mini-seg">
            <button className={mode === "preview" ? "on" : ""} onClick={() => setMode("preview")} title="Preview"><Icon i={ViewIcon} size={13} /></button>
            <button className={mode === "source" ? "on" : ""} onClick={() => setMode("source")} title="Source"><Icon i={CodeIcon} size={13} /></button>
          </div>
        )}
        {kind === "image" && (
          <div className="mini-seg">
            <button onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))}><Icon i={ZoomOutAreaIcon} size={13} /></button>
            <button onClick={() => setZoom(1)} style={{ width: "auto", padding: "0 6px", fontSize: "0.74rem" }}>{Math.round(zoom * 100)}%</button>
            <button onClick={() => setZoom((z) => Math.min(4, z + 0.25))}><Icon i={ZoomInAreaIcon} size={13} /></button>
          </div>
        )}
        {!isUrl(path) && <button className="ib sm" title="Show in folder" onClick={() => fileOps.reveal(path)}><Icon i={FolderOpenIcon} size={13} /></button>}
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", position: "relative" }}>
        {err ? <ViewerEmpty name={name} text={err} /> : binary && !url ? <div className="media-empty"><FileIcon name={name} size={40} /><Shimmer>Opening {name}…</Shimmer></div> : <>
          {kind === "image" && <MediaFrame><img src={url} alt={name} style={{ transform: `scale(${zoom})` }} className="checker" onError={() => setErr("This image couldn't be displayed.")} /></MediaFrame>}
          {kind === "video" && <VideoPlayer key={url} url={url} name={name} />}
          {kind === "audio" && <MediaFrame><div className="audio-card"><FileIcon name={name} size={36} /><b>{name}</b><audio src={url} controls /></div></MediaFrame>}
          {kind === "pdf" && <PdfViewer key={url} url={url} name={name} />}
          {kind === "docx" && <DocxViewer key={url} url={url} name={name} />}
          {kind === "sheet" && <ViewerEmpty name={name} text="Excel workbooks can't be edited here yet. Ask Zero to convert it to CSV and it opens as a live sheet." />}
          {kind === "csv" && text !== null && <Sheet path={path} text={text} onSaved={setText} />}
          {kind === "md" && mode === "preview" && text !== null && <div className="doc-scroll"><div className="doc-page"><Markdown text={text} /></div></div>}
          {kind === "json" && mode === "preview" && parsedJson && <div className="doc-scroll jt"><JsonTree v={parsedJson} /></div>}
          {((kind === "code") || ((kind === "md" || kind === "json") && (mode === "source" || (kind === "json" && !parsedJson)))) && text !== null && <CodeEditor path={path} text={text} onDirty={setDirty} />}
          {!binary && text === null && <div className="media-empty"><Shimmer>Opening {name}…</Shimmer></div>}
        </>}
        {kind !== "csv" && <WaveOn k={"file:" + path} />}
      </div>
    </div>
  );
}
