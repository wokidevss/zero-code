import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Add01Icon, ArrowUp02Icon, ArrowDown01Icon, Mic01Icon, Cancel01Icon, Attachment01Icon, Image01Icon, AtIcon,
  Globe02Icon, Cursor01Icon, Search01Icon, GitBranchIcon, WorkflowSquare10Icon, Task01Icon, Rocket01Icon, CodeIcon,
  CloudUploadIcon, PlayIcon, MusicNote01Icon, Table02Icon, File02Icon, BrainIcon, TestTube01Icon, TaskAdd01Icon, FlashIcon, FolderOpenIcon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { Brand } from "../brand";
import { FileIcon } from "../fileicons";
import { useCoarse, useStore, modelOf, type Attachment } from "../store";
import { openAttachment } from "./QuickLook";
import { pathForFile, allowFile, fileOps } from "../bridge";
import { sysApi, type FileHit } from "../bridge";
import { searchFiles } from "../bridge2";
import { ModelPicker } from "./ModelPicker";
import { UsageMeter } from "./Usage";
import { VoicePanel } from "./Voice";
import { EffortBars } from "../effects";
import { Popover, Switch, spring } from "../ui";
import { sound } from "../sound";
import { preclassify, warmSorter } from "../auto";

export type RunState = "idle" | "running" | "done";

type Cmd = { cmd: string; d: string; i: IconData; group: "Workflows" | "Create" | "Context" };
const SLASH: Cmd[] = [
  { cmd: "plan", d: "Plan first, wait for approval", i: Task01Icon, group: "Workflows" },
  { cmd: "orchestrate", d: "Split across subagents and models", i: WorkflowSquare10Icon, group: "Workflows" },
  { cmd: "review", d: "Find real bugs in the diff", i: CodeIcon, group: "Workflows" },
  { cmd: "test", d: "Write and run tests for a change", i: TestTube01Icon, group: "Workflows" },
  { cmd: "deploy", d: "Ship a preview and open it", i: Rocket01Icon, group: "Workflows" },
  { cmd: "research", d: "Search many sources, cite them", i: Search01Icon, group: "Create" },
  { cmd: "doc", d: "Draft a document", i: File02Icon, group: "Create" },
  { cmd: "sheet", d: "Create a spreadsheet", i: Table02Icon, group: "Create" },
  { cmd: "image", d: "Generate an image or video", i: Image01Icon, group: "Create" },
  { cmd: "remember", d: "Save a fact to memory", i: BrainIcon, group: "Context" },
];

const kindOf = (name: string): Attachment["kind"] => {
  const e = name.toLowerCase().split(".").pop() ?? "";
  if (/^(png|jpe?g|gif|webp|svg|avif|bmp)$/.test(e)) return "image";
  if (/^(mp4|mov|webm|mkv|avi)$/.test(e)) return "video";
  if (/^(mp3|wav|m4a|ogg|flac)$/.test(e)) return "audio";
  if (e === "pdf") return "pdf";
  if (/^(csv|xlsx|xls|tsv)$/.test(e)) return "sheet";
  if (/^(ts|tsx|js|jsx|py|rs|go|json|css|html|md|yaml|yml|cjs|mjs)$/.test(e)) return "code";
  return "file";
};
const fmtSize = (n?: number) => (!n ? "" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

function AttachChip({ a, onRemove }: { a: Attachment; onRemove: () => void }) {
  const [hover, setHover] = useState(false);
  return (
    <motion.span className={`att ${a.kind}`} role="button" tabIndex={0} title={`Preview ${a.name}`} onClick={() => void openAttachment(a)} onKeyDown={(e) => { if (e.key === "Enter") void openAttachment(a); }} layout initial={{ scale: 0.6, opacity: 0, y: 8 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.6, opacity: 0 }} transition={spring}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {a.kind === "image" && a.url ? <img src={a.url} alt="" className="att-thumb" /> : (
        <span className="att-ico">{a.kind === "video" ? <Icon i={PlayIcon} size={14} /> : a.kind === "audio" ? <Icon i={MusicNote01Icon} size={14} /> : <FileIcon name={a.name} size={18} />}</span>
      )}
      <span className="att-tx"><span className="trunc">{a.name}</span><span className="sz">{a.kind[0].toUpperCase() + a.kind.slice(1)}{a.size ? ` · ${fmtSize(a.size)}` : ""}</span></span>
      <button className="att-x" onClick={(e) => { e.stopPropagation(); onRemove(); }}><Icon i={Cancel01Icon} size={11} /></button>
      <AnimatePresence>
        {hover && (a.kind === "image" || a.kind === "video") && a.url && (
          <motion.span className="att-peek" initial={{ opacity: 0, y: 6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4 }} transition={spring}>
            {a.kind === "image" ? <img src={a.url} alt="" /> : <video src={a.url} muted autoPlay loop />}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  );
}

type Props = {
  run: RunState; onSend: (text: string, files: Attachment[]) => void; onStop?: () => void; onClear?: () => void;
  onQueue?: (text: string, files: Attachment[]) => void; onNow?: (text: string, files: Attachment[]) => void;
  placeholder?: string; initial?: string; compact?: boolean; autoFocus?: boolean; value?: string; onValue?: (v: string) => void; footer?: React.ReactNode;
};

export function Composer(p: Props) {
  const { model, effort, tools, set, prefs, projects, projectId, newSheet, newDoc, newResearch } = useCoarse();
  const m = modelOf(model);
  const project = projects.find((x) => x.id === projectId);
  const [inner, setInner] = useState(p.initial ?? "");
  const text = p.value ?? inner;
  const setText = (v: string) => (p.onValue ? p.onValue(v) : setInner(v));
  const [menu, setMenu] = useState<"" | "plus" | "model">("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [drag, setDrag] = useState(false);
  const [sel, setSel] = useState(0);
  const [hits, setHits] = useState<FileHit[]>([]);
  const [voice, setVoice] = useState(false);
  const inject = useStore((s) => s.composerInject);
  useEffect(() => {
    if (!inject || p.compact) return;
    setText((text ? text.trimEnd() + "\n\n" : "") + inject.text);
    if (inject.files?.length) setFiles((f) => [...f, ...inject.files!.filter((x) => !f.some((y) => y.path === x.path))]);
    setTimeout(() => { ta.current?.focus(); ta.current?.setSelectionRange(ta.current.value.length, ta.current.value.length); }, 30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inject?.n]);
  useEffect(() => {
    if (p.compact) return;
    const h = () => setVoice((v) => !v);
    window.addEventListener("zero:voice", h);
    return () => window.removeEventListener("zero:voice", h);
  }, [p.compact]);
  const ta = useRef<HTMLTextAreaElement>(null);
  // Auto: sort the message while it's being typed (after a short pause), so sending routes at once.
  useEffect(() => {
    if (model !== "auto" || !text.trim()) return;
    warmSorter();
    const id = window.setTimeout(() => preclassify(text, files.length, useStore.getState().mode, prefs.sorter), 600);
    return () => clearTimeout(id);
  }, [text, files.length, model, prefs.sorter]);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const plusBtn = useRef<HTMLButtonElement>(null);
  const modelBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => { const el = ta.current; if (!el) return; el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 260) + "px"; }, [text]);
  useEffect(() => { if (p.autoFocus) ta.current?.focus(); }, [p.autoFocus]);

  const slash = text.match(/^\/(\w*)$/)?.[1];
  const mention = text.match(/(?:^|\s)@([\w./-]*)$/)?.[1];
  const slashList = slash !== undefined ? SLASH.filter((s) => s.cmd.startsWith(slash.toLowerCase())) : [];
  useEffect(() => { setSel(0); }, [slash, mention]);
  useEffect(() => {
    if (mention === undefined || !project) return;
    let live = true;
    searchFiles(project.path, mention, 8).then((h) => live && setHits(h));
    return () => { live = false; };
  }, [mention, project]);

  const addFiles = (list: { name: string; path?: string; size?: number; file?: File }[]) => {
    if (!list.length) return;
    if (prefs.sounds) sound("pop");
    setFiles((f) => [...f, ...list.map((x) => ({ name: x.name, path: x.path ?? x.name, size: x.size, kind: kindOf(x.name), url: x.file ? URL.createObjectURL(x.file) : undefined }))].slice(0, 12));
    // Pasted images and other files with no path on disk: save them, so the agent can open them now and later.
    const save = (window.zero as unknown as { attachments?: { save: (n: string, b64: string) => Promise<string> } } | undefined)?.attachments?.save;
    for (const x of list) {
      if (x.path || !x.file || !save) continue;
      const r = new FileReader();
      r.onload = () => { const b64 = String(r.result).split(",")[1] ?? ""; void save(x.name, b64).then((p) => setFiles((fs2) => fs2.map((y) => (y.path === x.name && y.name === x.name ? { ...y, path: p } : y)))); };
      r.readAsDataURL(x.file);
    }
  };
  const fromFileList = (fl: FileList | null) => addFiles([...(fl ?? [])].map((f) => { const p = pathForFile(f); if (p) void allowFile(p); return { name: f.name || "pasted.png", size: f.size, file: f, path: p || undefined }; }));
  const pick = async () => { const picked = await sysApi.pickFiles(); if (picked.length) addFiles(picked); else input.current?.click(); };

  const runSlash = (c: Cmd) => {
    if (c.cmd === "sheet") { setText(""); return newSheet(); }
    if (c.cmd === "doc") { setText(""); return newDoc(); }
    setText(`/${c.cmd} `);
    ta.current?.focus();
  };
  const pickHit = (h: FileHit) => {
    setText(text.replace(/@([\w./-]*)$/, "").trimEnd() + (text.trim() ? " " : ""));
    setFiles((f) => (f.some((x) => x.path === h.path) ? f : [...f, { name: h.name, path: h.path, kind: kindOf(h.name) }]));
    ta.current?.focus();
  };
  const send = (now = false) => {
    if (!text.trim() && !files.length) return;
    const t = text.trim();
    if (p.run === "running") {
      if (now && p.onNow) p.onNow(t, files); else if (p.onQueue) p.onQueue(t, files); else return;
      setText(""); setFiles([]);
      return;
    }
    if (/^\/research\s+/.test(t)) { newResearch(t.replace(/^\/research\s+/, "")); setText(""); return; }
    if (/^\/doc\s+/.test(t)) { newDoc(t.replace(/^\/doc\s+/, "")); setText(""); return; }
    p.onSend(t || "Take a look at these files.", files);
    if (!p.compact) { setText(""); setFiles([]); }
  };
  const action = () => (p.run === "running" ? p.onStop?.() : p.run === "done" && p.onClear ? p.onClear() : send());
  const key = (e: React.KeyboardEvent) => {
    const n = slashList.length || (mention !== undefined ? hits.length : 0);
    if (n) {
      if (e.key === "ArrowDown") { e.preventDefault(); return setSel((i) => (i + 1) % n); }
      if (e.key === "ArrowUp") { e.preventDefault(); return setSel((i) => (i - 1 + n) % n); }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); return slashList.length ? runSlash(slashList[sel]) : pickHit(hits[sel]); }
      if (e.key === "Escape") { e.preventDefault(); return setText(text + " "); }
    }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(e.ctrlKey || e.metaKey); }
  };

  let gi = -1;
  return (
    <div style={{ position: "relative" }}
      onDragEnter={(e) => { if (e.dataTransfer.types.includes("Files") || e.dataTransfer.types.includes("zero/file")) { e.preventDefault(); setDrag(true); } }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files") || e.dataTransfer.types.includes("zero/file")) e.preventDefault(); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false); }}
      onDrop={(e) => {
        e.preventDefault(); setDrag(false);
        const z = e.dataTransfer.getData("zero/file");
        if (z) { const f = JSON.parse(z) as { path: string; name: string }; if (prefs.sounds) sound("pop"); setFiles((x) => (x.some((y) => y.path === f.path) ? x : [...x, { name: f.name, path: f.path, kind: kindOf(f.name) }])); return; }
        fromFileList(e.dataTransfer.files);
      }}>
      <input ref={input} type="file" multiple hidden onChange={(e) => { fromFileList(e.target.files); e.target.value = ""; }} />
      <div ref={box} className={`composer glow ${p.run === "running" || drag ? "on" : ""}`}>
        <AnimatePresence>
          {drag && (
            <motion.div className="drop-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.span initial={{ y: 6, scale: 0.9 }} animate={{ y: 0, scale: 1 }} transition={spring}><Icon i={CloudUploadIcon} size={20} /></motion.span>
              Drop to attach · images, video, PDFs, code
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence initial={false}>
          {files.length > 0 && (
            <motion.div className="att-row" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
              <AnimatePresence>{files.map((a, i) => <AttachChip key={a.path + i} a={a} onRemove={() => setFiles(files.filter((_, j) => j !== i))} />)}</AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>{voice && <VoicePanel onCancel={() => setVoice(false)} onDone={(t) => { setVoice(false); if (t) setText((text ? text + " " : "") + t); setTimeout(() => ta.current?.focus(), 30); }} />}</AnimatePresence>
        <textarea ref={ta} rows={1} value={text} placeholder={p.placeholder ?? "Ask Zero to build, fix, research or generate…"}
          onChange={(e) => setText(e.target.value)} onKeyDown={key}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); fromFileList(e.clipboardData.files); } }} />
        <div className="ctool">
          <button ref={plusBtn} className={`cbtn ${menu === "plus" ? "on" : ""}`} onClick={() => setMenu(menu === "plus" ? "" : "plus")} title="Add">
            <motion.span animate={{ rotate: menu === "plus" ? 45 : 0 }} transition={spring} style={{ display: "grid" }}><Icon i={Add01Icon} size={18} /></motion.span>
          </button>
          {!p.compact && (
            <AnimatePresence initial={false}>
              {(["browser", "computer", "research"] as const).filter((t) => tools[t]).map((t) => (
                <motion.button key={t} className="cbtn on tool-chip" title={`${t === "browser" ? "Browser" : t === "computer" ? "Computer use" : "Web search"} on · click to turn off`} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={spring} onClick={() => set({ tools: { ...tools, [t]: false } })}>
                  <Icon i={t === "browser" ? Globe02Icon : t === "computer" ? Cursor01Icon : Search01Icon} size={15} /><span className="tool-l">{t === "browser" ? "Browser" : t === "computer" ? "Computer" : "Web"}</span>
                </motion.button>
              ))}
            </AnimatePresence>
          )}
          <span className="grow" />
          <UsageMeter />
          <button ref={modelBtn} className={`cbtn ${menu === "model" ? "on" : ""} ${m.id === "auto" ? "is-auto" : ""}`} onClick={() => setMenu(menu === "model" ? "" : "model")}>
            <Brand id={m.brand} size={15} /><span className="m-name">{m.name}</span>
            {m.effort && <span style={{ color: "var(--ink-3)", display: "inline-flex" }}><EffortBars effort={effort} size={10} /></span>}
            <Icon i={ArrowDown01Icon} size={12} className="chev" />
          </button>
          <button className={`cbtn ${voice ? "on" : ""}`} title="Dictate" onClick={() => setVoice(!voice)}><Icon i={Mic01Icon} size={17} /></button>
          <AnimatePresence>
            {p.run === "running" && p.onQueue && (text.trim() || files.length > 0) && (
              <motion.span className="qbtns" initial={{ opacity: 0, scale: 0.85, x: 8 }} animate={{ opacity: 1, scale: 1, x: 0 }} exit={{ opacity: 0, scale: 0.85, x: 8 }} transition={spring}>
                <button className="cbtn outline qb" onClick={() => send(false)} title="Queue (Enter)"><Icon i={TaskAdd01Icon} size={15} /> Queue <span className="kbd">↵</span></button>
                <button className="cbtn qb now" onClick={() => send(true)} title="Send now, interrupting (Ctrl+Enter)"><Icon i={FlashIcon} size={14} /> Now <span className="kbd">Ctrl ↵</span></button>
              </motion.span>
            )}
          </AnimatePresence>
          <div className="send-wrap" style={p.run === "done" && p.onClear ? { width: "auto" } : undefined}>
            {p.run === "running" && <motion.span className="run-ring" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} />}
            {p.run === "done" && p.onClear ? <button className="cbtn outline swap-in" onClick={action}>Clear</button> : (
              <button className="send" onClick={() => action()} disabled={p.run === "idle" && !text.trim() && !files.length} title={p.run === "running" ? "Stop" : "Send"}>
                {p.run === "running" ? <span key="s" className="swap-in"><span className="sq" /></span> : <span key="a" className="swap-in"><Icon i={ArrowUp02Icon} size={16} stroke={2.2} /></span>}
              </button>
            )}
          </div>
        </div>
        {p.footer}
      </div>

      <Popover open={slashList.length > 0} onClose={() => setText(text + " ")} anchor={box} place="top-start" width={340} className="cmdpop">
        {(["Workflows", "Create", "Context"] as const).map((g) => {
          const items = slashList.filter((s) => s.group === g);
          if (!items.length) return null;
          return (
            <div key={g}>
              <div className="pop-h">{g}</div>
              {items.map((s) => {
                const i = ++gi;
                return (
                  <button key={s.cmd} className={`pop-i cmd-i ${i === sel ? "sel" : ""}`} onMouseMove={() => setSel(i)} onClick={() => runSlash(s)}>
                    <span className="cmd-ico"><Icon i={s.i} size={15} /></span>
                    <span className="cmd-n">/{s.cmd}</span>
                    <span className="cmd-d trunc">{s.d}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
        <div className="cmd-foot"><span><span className="kbd">↑↓</span> move</span><span><span className="kbd">Enter</span> pick</span><span><span className="kbd">Esc</span> close</span></div>
      </Popover>

      <Popover open={mention !== undefined && hits.length > 0} onClose={() => setText(text + " ")} anchor={box} place="top-start" width={360} className="cmdpop">
        <div className="pop-h"><Icon i={AtIcon} size={12} /> Files in {project?.name}</div>
        {hits.map((h, i) => (
          <button key={h.path} className={`pop-i ${i === sel ? "sel" : ""}`} onMouseMove={() => setSel(i)} onClick={() => pickHit(h)}>
            <FileIcon name={h.name} size={15} /><span className="trunc">{h.name}</span><span className="r mi-hint trunc" style={{ maxWidth: 170 }}>{h.rel.split(/[\\/]/).slice(0, -1).join("/")}</span>
          </button>
        ))}
      </Popover>

      <Popover open={menu === "plus"} onClose={() => setMenu("")} anchor={plusBtn} place="top-start" width={268}>
        <button className="pop-i" onClick={() => { setMenu(""); pick(); }}><Icon i={Attachment01Icon} size={15} /> Add files or photos</button>
        <button className="pop-i" onClick={() => { setMenu(""); input.current?.setAttribute("accept", "image/*,video/*"); input.current?.click(); input.current?.removeAttribute("accept"); }}><Icon i={Image01Icon} size={15} /> Images or video</button>
        <button className="pop-i" onClick={() => { setMenu(""); setText(text + (text && !text.endsWith(" ") ? " @" : "@")); ta.current?.focus(); }}><Icon i={AtIcon} size={15} /> Mention a file<span className="r"><span className="kbd">@</span></span></button>
        <button className="pop-i" onClick={() => { setMenu(""); newSheet(); }}><Icon i={Table02Icon} size={15} /> New spreadsheet</button>
        <div className="pop-sep" />
        <div className="pop-h">Tools</div>
        {([["browser", Globe02Icon, "Browser"], ["computer", Cursor01Icon, "Computer use"], ["research", Search01Icon, "Web search"]] as const).map(([k, ic, n]) => (
          <div key={k} className="pop-i" onClick={() => set({ tools: { ...tools, [k]: !tools[k] } })}>
            <Icon i={ic} size={15} />{n}<span className="r"><Switch on={tools[k]} onChange={(v) => set({ tools: { ...tools, [k]: v } })} /></span>
          </div>
        ))}
      </Popover>

      <Popover open={menu === "model"} onClose={() => setMenu("")} anchor={modelBtn} place="top-end" width={250} className="mp-pop">
        <ModelPicker onClose={() => setMenu("")} />
      </Popover>
    </div>
  );
}

export function ComposerMeta({ branch, workspace }: { branch?: string; workspace?: string }) {
  if (workspace) return (
    <div className="comp-meta">
      <button className="comp-ws" title={workspace} onClick={() => void fileOps.reveal(workspace)}><Icon i={FolderOpenIcon} size={13} /> <span className="trunc">{workspace.split(/[\\/]/).pop()}</span></button>
      <span className="grow" />
      <span><span className="kbd">@</span> files</span>
    </div>
  );
  return (
    <div className="comp-meta">
      <span><Icon i={GitBranchIcon} size={13} /> {branch ?? "main"}</span>
      <span className="grow" />
      <span><span className="kbd">/</span> commands</span>
      <span><span className="kbd">@</span> files</span>
    </div>
  );
}
