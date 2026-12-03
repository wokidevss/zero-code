/* Docs: a calm page that fits any width (a full tab or the side panel). The toolbar folds what doesn't fit into
   "More"; "/" inserts blocks; selecting text shows a small format bar. Ask Zero edits the selection or the whole
   doc (or keeps writing), streams a preview you can Replace, Insert below, Retry or Discard. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useEditor, EditorContent, BubbleMenu, Mark, mergeAttributes, type Editor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Highlight from "@tiptap/extension-highlight";
import { Markdown as MdExt } from "tiptap-markdown";
import {
  SparklesIcon, TextBoldIcon, TextItalicIcon, TextStrikethroughIcon, CodeIcon, Heading01Icon, Heading02Icon, Heading03Icon,
  LeftToRightListBulletIcon, LeftToRightListNumberIcon, CheckListIcon, QuoteDownIcon, MinusSignIcon, MagicWand01Icon,
  ArrowDown01Icon, Download04Icon, Copy01Icon, HighlighterIcon, Link01Icon, UndoIcon, RedoIcon, MoreHorizontalIcon,
  TextIcon, SourceCodeIcon, LeftToRightListDashIcon, ArrowUp02Icon, StopIcon, Tick02Icon, Cancel01Icon, RepeatIcon,
  TextAlignLeftIcon, Delete02Icon, LinkSquare02Icon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { useStore } from "../store";
import { agentApi, sysApi } from "../bridge";
import { MODELS } from "../data";
import { Markdown, StreamGlow, WaveOn, Shimmer } from "../effects";
import { Menu, Popover, spring, type MenuItem } from "../ui";
import "./doc.css";

// Links, written back to Markdown as [text](url) by tiptap-markdown.
const Link = Mark.create({
  name: "link", inclusive: false,
  addAttributes: () => ({ href: { default: null }, title: { default: null } }),
  parseHTML: () => [{ tag: "a[href]" }],
  renderHTML: ({ HTMLAttributes }) => ["a", mergeAttributes(HTMLAttributes, { rel: "noopener noreferrer" }), 0],
});

const md = (ed: Editor) => (ed.storage as { markdown: { getMarkdown: () => string } }).markdown.getMarkdown();
const words = (s: string) => (s.match(/[\p{L}\p{N}'’-]+/gu) ?? []).length;

type Block = { id: string; label: string; hint?: string; icon: IconData; keys?: string; run: (ed: Editor) => void; on?: (ed: Editor) => boolean };
const BLOCKS: Block[] = [
  { id: "text", label: "Text", icon: TextIcon, run: (ed) => ed.chain().focus().setParagraph().run(), on: (ed) => ed.isActive("paragraph") },
  { id: "h1", label: "Title", hint: "#", icon: Heading01Icon, keys: "title h1", run: (ed) => ed.chain().focus().setHeading({ level: 1 }).run(), on: (ed) => ed.isActive("heading", { level: 1 }) },
  { id: "h2", label: "Heading", hint: "##", icon: Heading02Icon, keys: "heading h2", run: (ed) => ed.chain().focus().setHeading({ level: 2 }).run(), on: (ed) => ed.isActive("heading", { level: 2 }) },
  { id: "h3", label: "Subheading", hint: "###", icon: Heading03Icon, keys: "subheading h3", run: (ed) => ed.chain().focus().setHeading({ level: 3 }).run(), on: (ed) => ed.isActive("heading", { level: 3 }) },
  { id: "ul", label: "Bulleted list", hint: "-", icon: LeftToRightListBulletIcon, keys: "bullets unordered", run: (ed) => ed.chain().focus().toggleBulletList().run(), on: (ed) => ed.isActive("bulletList") },
  { id: "ol", label: "Numbered list", hint: "1.", icon: LeftToRightListNumberIcon, keys: "numbers ordered", run: (ed) => ed.chain().focus().toggleOrderedList().run(), on: (ed) => ed.isActive("orderedList") },
  { id: "todo", label: "Checklist", hint: "[]", icon: CheckListIcon, keys: "todo tasks checkbox", run: (ed) => ed.chain().focus().toggleTaskList().run(), on: (ed) => ed.isActive("taskList") },
  { id: "quote", label: "Quote", hint: ">", icon: QuoteDownIcon, keys: "blockquote", run: (ed) => ed.chain().focus().toggleBlockquote().run(), on: (ed) => ed.isActive("blockquote") },
  { id: "code", label: "Code block", hint: "```", icon: SourceCodeIcon, keys: "snippet pre", run: (ed) => ed.chain().focus().toggleCodeBlock().run(), on: (ed) => ed.isActive("codeBlock") },
  { id: "hr", label: "Divider", hint: "---", icon: MinusSignIcon, keys: "line separator rule", run: (ed) => ed.chain().focus().setHorizontalRule().run() },
];

type Ai = { id: string; label: string; icon: IconData; ask: string };
const QUICK: Ai[] = [
  { id: "continue", label: "Continue writing", icon: MagicWand01Icon, ask: "Continue the document naturally from where it ends." },
  { id: "improve", label: "Improve writing", icon: SparklesIcon, ask: "Rewrite it to be clearer and tighter. Keep the meaning and the formatting." },
  { id: "fix", label: "Fix spelling and grammar", icon: Tick02Icon, ask: "Fix spelling and grammar only." },
  { id: "shorten", label: "Make shorter", icon: LeftToRightListDashIcon, ask: "Shorten it by about half, keeping what matters." },
  { id: "expand", label: "Make longer", icon: TextAlignLeftIcon, ask: "Expand it with concrete, specific detail." },
  { id: "simplify", label: "Simplify language", icon: TextIcon, ask: "Rewrite it in plain, simple language." },
  { id: "summary", label: "Summarise", icon: LeftToRightListBulletIcon, ask: "Write a short summary of it as a few bullet points." },
];

/** A fast, capable model for edits: the picked one, or the best installed writer when Auto is on. */
function writer() {
  const s = useStore.getState();
  if (s.model !== "auto") return MODELS.find((m) => m.id === s.model) ?? MODELS[0];
  const has = (p: string) => !s.agents.length || s.agents.some((a) => a.id === p && a.installed);
  return ["sonnet", "gpt", "gem-flash", "kimi", "local"].map((id) => MODELS.find((m) => m.id === id)!).find((m) => m && has(m.provider)) ?? MODELS[0];
}

function Tb({ i, on, onClick, title, kbd, className = "" }: { i: IconData; on?: boolean; onClick: () => void; title: string; kbd?: string; className?: string }) {
  return (
    <button className={`dv-b ${on ? "on" : ""} ${className}`} onMouseDown={(e) => e.preventDefault()} onClick={onClick} aria-label={title} data-tip={kbd ? `${title}  ${kbd}` : title}>
      <Icon i={i} size={15} />
    </button>
  );
}

/* ---------- link editor ---------- */
function LinkPop({ ed, open, onClose, anchor }: { ed: Editor; open: boolean; onClose: () => void; anchor: React.RefObject<HTMLElement | null> }) {
  const [url, setUrl] = useState("");
  useEffect(() => { if (open) setUrl((ed.getAttributes("link").href as string) ?? ""); }, [open, ed]);
  const apply = () => {
    const v = url.trim();
    if (!v) ed.chain().focus().extendMarkRange("link").unsetMark("link").run();
    else {
      const href = /^[a-z][\w+.-]*:|^#|^\//i.test(v) ? v : `https://${v}`;
      if (ed.state.selection.empty && !ed.isActive("link")) ed.chain().focus().insertContent({ type: "text", text: v, marks: [{ type: "link", attrs: { href } }] }).run();
      else ed.chain().focus().extendMarkRange("link").setMark("link", { href }).run();
    }
    onClose();
  };
  return (
    <Popover open={open} onClose={onClose} anchor={anchor} width={320} className="dv-link">
      <Icon i={Link01Icon} size={14} />
      <input autoFocus value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste a link" spellCheck={false}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } if (e.key === "Escape") onClose(); }} />
      {ed.isActive("link") && <button className="dv-b" title="Open" onClick={() => sysApi.open(String(ed.getAttributes("link").href))}><Icon i={LinkSquare02Icon} size={14} /></button>}
      {ed.isActive("link") && <button className="dv-b" title="Remove link" onClick={() => { ed.chain().focus().extendMarkRange("link").unsetMark("link").run(); onClose(); }}><Icon i={Delete02Icon} size={14} /></button>}
      <button className="dv-primary" onClick={apply}>Apply</button>
    </Popover>
  );
}

/* ---------- toolbar ---------- */
function Toolbar({ ed, onAsk, busy, title, body }: { ed: Editor; onAsk: () => void; busy: boolean; title: string; body: string }) {
  const [menu, setMenu] = useState<"" | "block" | "more" | "doc" | "outline" | "link">("");
  const r = { block: useRef<HTMLButtonElement>(null), more: useRef<HTMLButtonElement>(null), doc: useRef<HTMLButtonElement>(null), outline: useRef<HTMLButtonElement>(null), link: useRef<HTMLButtonElement>(null) };
  const cur = BLOCKS.find((b) => b.id !== "hr" && b.on?.(ed) && b.id !== "text") ?? BLOCKS[0];
  const lists = BLOCKS.filter((b) => ["ul", "ol", "todo", "quote", "code", "hr"].includes(b.id));
  const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "text/markdown" })); a.download = (title || "document").replace(/[<>:"/\\|?*]+/g, " ").trim() + ".md"; a.click(); };
  const heads = useMemo(() => {
    const out: { level: number; text: string; pos: number }[] = [];
    ed.state.doc.descendants((n, pos) => { if (n.type.name === "heading") out.push({ level: n.attrs.level as number, text: n.textContent, pos }); return n.type.name !== "heading"; });
    return out;
  }, [ed.state.doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const jump = (pos: number) => {
    const el = ed.view.nodeDOM(pos) as HTMLElement | null;
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    ed.chain().setTextSelection(pos + 1).run();
    el?.classList.add("dv-flash"); setTimeout(() => el?.classList.remove("dv-flash"), 1200);
  };
  const more: MenuItem[] = [
    { label: "Strikethrough", icon: TextStrikethroughIcon, kbd: "Ctrl ⇧ S", checked: ed.isActive("strike"), onClick: () => ed.chain().focus().toggleStrike().run() },
    { label: "Inline code", icon: CodeIcon, kbd: "Ctrl E", checked: ed.isActive("code"), onClick: () => ed.chain().focus().toggleCode().run() },
    { sep: true },
    ...lists.map((b) => ({ label: b.label, icon: b.icon, checked: b.on?.(ed), onClick: () => b.run(ed) })),
    { sep: true },
    { label: "Undo", icon: UndoIcon, kbd: "Ctrl Z", onClick: () => ed.chain().focus().undo().run() },
    { label: "Redo", icon: RedoIcon, kbd: "Ctrl Y", onClick: () => ed.chain().focus().redo().run() },
  ];
  return (
    <div className="dv-tb" role="toolbar" aria-label="Formatting">
      <button ref={r.block} className="dv-sel" onMouseDown={(e) => e.preventDefault()} onClick={() => setMenu(menu === "block" ? "" : "block")}>
        <Icon i={cur.icon} size={14} /><span className="dv-sel-l">{cur.label}</span><Icon i={ArrowDown01Icon} size={11} />
      </button>
      <Menu open={menu === "block"} onClose={() => setMenu("")} anchor={r.block} width={210}
        items={BLOCKS.map((b) => ({ label: b.label, icon: b.icon, hint: b.hint, checked: b === cur, onClick: () => b.run(ed) }))} />
      <span className="dv-sep" />
      <Tb i={TextBoldIcon} title="Bold" kbd="Ctrl B" on={ed.isActive("bold")} onClick={() => ed.chain().focus().toggleBold().run()} />
      <Tb i={TextItalicIcon} title="Italic" kbd="Ctrl I" on={ed.isActive("italic")} onClick={() => ed.chain().focus().toggleItalic().run()} />
      <Tb i={TextStrikethroughIcon} className="w2" title="Strikethrough" on={ed.isActive("strike")} onClick={() => ed.chain().focus().toggleStrike().run()} />
      <Tb i={HighlighterIcon} title="Highlight" kbd="Ctrl ⇧ H" on={ed.isActive("highlight")} onClick={() => ed.chain().focus().toggleHighlight().run()} />
      <Tb i={CodeIcon} className="w2" title="Inline code" kbd="Ctrl E" on={ed.isActive("code")} onClick={() => ed.chain().focus().toggleCode().run()} />
      <span ref={r.link as React.RefObject<HTMLSpanElement>} className="dv-wrap"><Tb i={Link01Icon} title="Link" on={ed.isActive("link") || menu === "link"} onClick={() => setMenu(menu === "link" ? "" : "link")} /></span>
      <LinkPop ed={ed} open={menu === "link"} onClose={() => setMenu("")} anchor={r.link} />
      <span className="dv-sep w1" />
      {lists.map((b) => <Tb key={b.id} className="w1" i={b.icon} title={b.label} on={b.on?.(ed)} onClick={() => b.run(ed)} />)}
      <span className="dv-sep w3" />
      <Tb i={UndoIcon} className="w3" title="Undo" kbd="Ctrl Z" onClick={() => ed.chain().focus().undo().run()} />
      <Tb i={RedoIcon} className="w3" title="Redo" kbd="Ctrl Y" onClick={() => ed.chain().focus().redo().run()} />
      <span ref={r.more as React.RefObject<HTMLSpanElement>} className="dv-wrap dv-more"><Tb i={MoreHorizontalIcon} title="More formatting" on={menu === "more"} onClick={() => setMenu(menu === "more" ? "" : "more")} /></span>
      <Menu open={menu === "more"} onClose={() => setMenu("")} anchor={r.more} width={220} items={more} />
      <span className="grow" />
      <span ref={r.outline as React.RefObject<HTMLSpanElement>} className="dv-wrap w4"><Tb i={LeftToRightListDashIcon} title="Outline" on={menu === "outline"} onClick={() => setMenu(menu === "outline" ? "" : "outline")} /></span>
      <Popover open={menu === "outline"} onClose={() => setMenu("")} anchor={r.outline} place="bottom-end" width={280} className="dv-outline">
        <div className="dv-pop-h">Outline</div>
        {heads.length ? heads.map((h, i) => (
          <button key={i} className={`pop-i lv${h.level}`} onClick={() => { setMenu(""); jump(h.pos); }}><span className="trunc">{h.text || "Untitled heading"}</span></button>
        )) : <div className="dv-pop-empty">Headings you add show up here.</div>}
      </Popover>
      <span ref={r.doc as React.RefObject<HTMLSpanElement>} className="dv-wrap"><Tb i={Download04Icon} title="Export" on={menu === "doc"} onClick={() => setMenu(menu === "doc" ? "" : "doc")} /></span>
      <Menu open={menu === "doc"} onClose={() => setMenu("")} anchor={r.doc} place="bottom-end" width={220} items={[
        { label: "Copy as Markdown", icon: Copy01Icon, onClick: () => { void navigator.clipboard?.writeText(body); useStore.getState().toast({ title: "Copied", body: "The document is on your clipboard as Markdown.", tone: "ok" }); } },
        { label: "Download .md", icon: Download04Icon, onClick: download },
      ]} />
      <button className={`dv-ai ${busy ? "busy" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={onAsk} data-tip="Ask Zero  Ctrl J" aria-label="Ask Zero">
        {busy ? <span className="spinner" /> : <Icon i={SparklesIcon} size={14} />}<span className="dv-ai-l">{busy ? <Shimmer>Writing</Shimmer> : "Ask Zero"}</span>
      </button>
    </div>
  );
}

/* ---------- "/" menu ---------- */
type Slash = { from: number; q: string; x: number; y: number; sel: number };
const slashItems = (q: string, onAi: (a: Ai) => void) => {
  const s = q.toLowerCase();
  const blocks = BLOCKS.filter((b) => !s || `${b.label} ${b.keys ?? ""}`.toLowerCase().includes(s)).map((b) => ({ key: b.id, label: b.label, icon: b.icon, hint: b.hint, group: "Blocks", go: (ed: Editor) => b.run(ed) }));
  const ai = QUICK.filter((a) => a.id === "continue" || a.id === "summary").filter((a) => !s || `ask zero ai ${a.label}`.toLowerCase().includes(s)).map((a) => ({ key: a.id, label: a.label, icon: a.icon, hint: undefined as string | undefined, group: "Ask Zero", go: () => onAi(a) }));
  return [...ai, ...blocks];
};

/* ---------- Ask Zero ----------
   Zero writes straight into the doc as it streams: a spectrum band rides the write head down the page, and when
   it's done a wave sweeps down over what changed. Keep makes it one undo step; Discard puts the doc back. */
type Mode = "replace" | "insert" | "doc";
type Run = { mode: Mode; label: string; ask: string; from: number; to: number; snap: JSONContent; state: "running" | "done" | "error"; runId?: string; error?: string; where: string };
const REWRITES = new Set(["improve", "fix", "shorten", "expand", "simplify"]);
const cleanOut = (s: string) => s.replace(/^\s*```(?:markdown|md)?\n?/, "").replace(/\n?```\s*$/, "").replace(/^\s+/, "");

export function DocView({ id }: { id: string }) {
  const doc = useStore((s) => s.docs[id]);
  const set = useStore((s) => s.set);
  const draftDoc = useStore((s) => s.draftDoc);
  const [prompt, setPrompt] = useState("");
  const [askOpen, setAskOpen] = useState(false);
  const [ask, setAsk] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [slash, setSlash] = useState<Slash | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [head, setHead] = useState<number | null>(null); // y of the write head inside the page
  const [sweep, setSweep] = useState<{ k: number; top: number; h: number } | null>(null);
  const bubbleLink = useRef<HTMLSpanElement>(null);
  const slashRef = useRef<Slash | null>(null); slashRef.current = slash;
  const pickRef = useRef<(i: number) => void>(() => {});
  const runRef = useRef<Run | null>(null); runRef.current = run;
  const offRef = useRef<() => void>(() => {});
  const askIn = useRef<HTMLTextAreaElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const live = useRef({ out: "", from: 0, end: 0, timer: 0, follow: true });
  const writing = doc?.status === "writing";
  const patch = (p: Partial<NonNullable<typeof doc>>) => { const cur = useStore.getState().docs[id]; if (cur) set({ docs: { ...useStore.getState().docs, [id]: { ...cur, ...p } } }); };

  const ed = useEditor({
    extensions: [
      StarterKit, Highlight, Link, TaskList, TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: ({ node, editor }) => (node.type.name === "heading" ? ["Title", "Heading", "Subheading"][(node.attrs.level as number) - 1] ?? "Heading" : editor.isEmpty ? "Start writing, type / for blocks, or press Ctrl J to ask Zero…" : "Type / for blocks") }),
      MdExt.configure({ html: false, tightLists: true, linkify: true, transformPastedText: true }),
    ],
    content: doc?.body ?? "",
    editable: !writing,
    editorProps: {
      attributes: { spellcheck: "true" },
      handleKeyDown: (_v, e) => {
        const s = slashRef.current;
        if (s) {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setSlash({ ...s, sel: s.sel + (e.key === "ArrowDown" ? 1 : -1) }); return true; }
          if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pickRef.current(s.sel); return true; }
          if (e.key === "Escape") { setSlash(null); return true; }
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") { e.preventDefault(); openAsk(); return true; }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "h") { e.preventDefault(); edRef.current?.chain().focus().toggleHighlight().run(); return true; }
        return false;
      },
      handleClickOn: (_v, _p, _n, _np, e) => {
        const a = (e.target as HTMLElement).closest("a[href]");
        if (a && (e.ctrlKey || e.metaKey)) { sysApi.open(a.getAttribute("href")!); return true; }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      const body = md(editor);
      if (body !== useStore.getState().docs[id]?.body) patch({ body });
      checkSlash(editor);
    },
    onSelectionUpdate: ({ editor }) => checkSlash(editor),
  }, [id]);
  const edRef = useRef<Editor | null>(null); edRef.current = ed;

  // "/" at the start of a line or after a space opens the block menu at the caret.
  const checkSlash = (editor: Editor) => {
    const { $from, empty } = editor.state.selection;
    if (!empty || !editor.isEditable || editor.isActive("codeBlock")) { if (slashRef.current) setSlash(null); return; }
    const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "￼");
    const m = before.match(/(?:^|\s)\/([\w ]{0,20})$/);
    if (!m || /\s{2}|^\s/.test(m[1])) { if (slashRef.current) setSlash(null); return; }
    const from = $from.pos - m[1].length - 1;
    const c = editor.view.coordsAtPos(from);
    const box = host.current?.getBoundingClientRect();
    setSlash((s) => ({ from, q: m[1], x: c.left - (box?.left ?? 0), y: c.bottom - (box?.top ?? 0) + (host.current?.scrollTop ?? 0), sel: s && s.from === from ? s.sel : 0 }));
  };

  // Where a doc position sits inside the page, for the band and the sweep.
  const yOf = (pos: number, edge: "top" | "bottom") => {
    const e = edRef.current, c = card.current;
    if (!e || !c) return 0;
    try { return e.view.coordsAtPos(Math.max(0, Math.min(pos, e.state.doc.content.size)))[edge] - c.getBoundingClientRect().top; } catch { return 0; }
  };
  const sweepDown = (from: number, to: number) => {
    const top = Math.max(0, yOf(from, "top") - 12), bottom = yOf(to, "bottom") + 16;
    setSweep((s) => ({ k: (s?.k ?? 0) + 1, top, h: Math.max(60, bottom - top) }));
  };

  // When Zero finishes drafting, load the result into the editor and sweep down over it.
  const wasWriting = useRef(writing);
  useEffect(() => {
    if (!ed) return;
    if (ed.isEditable === writing) ed.setEditable(!writing, false);
    if (wasWriting.current && !writing) { ed.commands.setContent(useStore.getState().docs[id]?.body ?? "", false); requestAnimationFrame(() => sweepDown(0, ed.state.doc.content.size)); }
    wasWriting.current = writing;
  }, [writing, ed, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { offRef.current(); clearTimeout(live.current.timer); }, []);
  // The doc can change from outside the editor (Zero updating it from a chat, another tab): follow, with a sweep.
  const outside = doc?.body;
  useEffect(() => {
    if (!ed || writing || runRef.current || outside === undefined) return;
    if (outside !== md(ed)) {
      const { from } = ed.state.selection;
      ed.commands.setContent(outside, false);
      ed.commands.setTextSelection(Math.min(from, ed.state.doc.content.size));
      requestAnimationFrame(() => sweepDown(0, ed.state.doc.content.size));
    }
  }, [outside, ed, writing]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the selection visible while typing to Zero (focus leaves the editor).
  const markSel = (on: boolean, range?: { from: number; to: number }) => {
    const e = edRef.current;
    const H = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
    const HL = (window as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
    if (!H || !HL) return;
    H.delete("dv-sel");
    const r0 = range ?? (e && !e.state.selection.empty ? { from: e.state.selection.from, to: e.state.selection.to } : null);
    if (!on || !e || !r0) return;
    try {
      const a = e.view.domAtPos(r0.from), b = e.view.domAtPos(r0.to);
      const r = document.createRange(); r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset);
      H.set("dv-sel", new HL(r));
    } catch { /* positions moved */ }
  };
  const openAsk = () => { setAskOpen(true); setSlash(null); markSel(true); setTimeout(() => askIn.current?.focus({ preventScroll: true }), 30); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j" && host.current?.closest(".dv")?.contains(document.activeElement)) { e.preventDefault(); openAsk(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Paint what Zero has written so far into the doc (outside undo history until Keep).
  const paint = () => {
    const e = edRef.current, L = live.current, r = runRef.current;
    if (!e || !r) return;
    const text = cleanOut(L.out);
    if (r.mode === "doc") e.chain().setMeta("addToHistory", false).setContent(text || "", true).run();
    else {
      const before = e.state.doc.content.size;
      e.chain().setMeta("addToHistory", false).insertContentAt({ from: L.from, to: L.end }, text || "", { updateSelection: false }).run();
      L.end = Math.max(L.from, L.end + e.state.doc.content.size - before);
    }
    const end = r.mode === "doc" ? e.state.doc.content.size : L.end;
    const y = yOf(end, "bottom");
    setHead(y);
    const h = host.current;
    if (h && L.follow) {
      const vis = y + (card.current?.offsetTop ?? 0) - h.scrollTop;
      if (vis > h.clientHeight - 180) h.scrollTo({ top: h.scrollTop + (vis - (h.clientHeight - 180)), behavior: "smooth" });
    }
  };

  const start = (ai: { ask: string; label: string; id?: string }, refine?: Run) => {
    const e = edRef.current;
    if (!e || runRef.current?.state === "running") return;
    const title = useStore.getState().docs[id]?.title || "Untitled";
    const all = md(e);
    let mode: Mode, from: number, to: number, where: string;
    if (refine) { mode = refine.mode === "doc" ? "doc" : "replace"; from = refine.from; to = live.current.end; where = refine.where; }
    else {
      const { $from, $to, empty } = e.state.selection;
      if (ai.id === "continue") { mode = "insert"; from = to = e.state.doc.content.size; where = "at the end"; }
      else if (!empty) {
        mode = "replace"; where = "the selection";
        const multi = $from.parent !== $to.parent;
        from = multi ? $from.before(1) : e.state.selection.from; to = multi ? $to.after(1) : e.state.selection.to;
      } else if (ai.id && REWRITES.has(ai.id)) { mode = "doc"; from = 0; to = e.state.doc.content.size; where = "the whole doc"; }
      else {
        mode = "insert"; where = "at the cursor";
        const blank = $from.depth >= 1 && $from.parent.isTextblock && $from.parent.content.size === 0;
        from = $from.depth >= 1 ? (blank ? $from.before(1) : $from.after(1)) : $from.pos; to = blank ? $from.after(1) : from;
      }
    }
    const span = e.state.doc.textBetween(from, Math.min(to, e.state.doc.content.size), "\n\n");
    const before = e.state.doc.textBetween(0, from, "\n\n").slice(-6000), after = e.state.doc.textBetween(Math.min(to, e.state.doc.content.size), e.state.doc.content.size, "\n\n").slice(0, 3000);
    const p = mode === "doc"
      ? `You're editing a document titled "${title}". Instruction: ${ai.ask}\nReply with the whole revised document as Markdown, nothing else.\n\n<document>\n${all}\n</document>`
      : mode === "replace"
        ? `You're editing part of a document titled "${title}". Instruction: ${ai.ask}\nApply it to the PASSAGE only and reply with only its replacement as Markdown, no preamble, no quotes.\n\n<before>\n${before}\n</before>\n\n<passage>\n${span}\n</passage>\n\n<after>\n${after}\n</after>`
        : ai.id === "continue"
          ? `You're writing a document titled "${title}". Continue it from where it ends, matching its voice and formatting. Reply with only the new Markdown to append, no preamble.\n\n<document>\n${all}\n</document>`
          : `You're writing in a document titled "${title}". Instruction: ${ai.ask}\nWrite the new content that goes between <before> and <after>, matching the document's voice and formatting. Reply with only that Markdown, no preamble.\n\n<before>\n${before}\n</before>\n\n<after>\n${after}\n</after>`;
    const snap = refine?.snap ?? e.getJSON();
    markSel(false);
    live.current = { out: "", from, end: to, timer: 0, follow: true };
    const r: Run = { mode, label: ai.label, ask: ai.ask, from, to, snap, state: "running", where };
    setRun(r); runRef.current = r;
    setAsk(""); setAskOpen(true); setSweep(null);
    e.setEditable(false);
    setHead(yOf(to, "bottom"));
    const m = writer();
    const proj = useStore.getState().projects.find((x) => x.id === useStore.getState().projectId) ?? useStore.getState().projects[0];
    void agentApi.run({ agent: m.provider, model: m.cli || undefined, prompt: p, cwd: proj?.path ?? "~", title: "Doc edit", rules: ["You are editing a document inline for the user. Reply with only the requested Markdown. Never use tools, never create, read or edit files."] } as Parameters<typeof agentApi.run>[0], "write").then((runId) => {
      setRun((x) => (x ? { ...x, runId } : x));
      offRef.current();
      const off = agentApi.onEvent((rid, ev) => {
        if (rid !== runId) return;
        if (ev.type === "text") {
          live.current.out += ev.delta;
          if (!live.current.timer) live.current.timer = window.setTimeout(() => { live.current.timer = 0; paint(); }, 60);
        }
        if (ev.type === "done" || ev.type === "error") { off(); end(ev.type === "error" ? (ev as { message?: string }).message ?? "Something went wrong." : undefined); }
      });
      offRef.current = off;
    });
  };
  const end = (error?: string) => {
    clearTimeout(live.current.timer); live.current.timer = 0;
    const e = edRef.current, r = runRef.current;
    if (!e || !r) return;
    paint();
    setHead(null);
    const wrote = cleanOut(live.current.out).trim();
    if (!wrote) { e.chain().setMeta("addToHistory", false).setContent(r.snap, true).run(); setRun({ ...r, state: "error", error: error ?? "Zero didn't write anything." }); return; }
    setRun({ ...r, state: "done", error });
    requestAnimationFrame(() => (r.mode === "doc" ? sweepDown(0, e.state.doc.content.size) : sweepDown(r.from, live.current.end)));
  };
  const stop = () => { if (run?.runId) agentApi.stop(run.runId); offRef.current(); end(); };
  const close = () => { setRun(null); setHead(null); edRef.current?.setEditable(true); markSel(false); };
  const keep = () => {
    const e = edRef.current, r = runRef.current;
    if (!e || !r) return;
    const final = e.getJSON();
    e.chain().setMeta("addToHistory", false).setContent(r.snap, false).run();
    e.chain().setContent(final, true).run(); // one step to undo
    close(); setAskOpen(false); e.commands.focus();
  };
  const discard = () => {
    const e = edRef.current, r = runRef.current;
    if (e && r) e.chain().setMeta("addToHistory", false).setContent(r.snap, true).run();
    close();
  };
  const retry = () => {
    const e = edRef.current, r = runRef.current;
    if (!e || !r) return;
    e.chain().setMeta("addToHistory", false).setContent(r.snap, true).run();
    setRun(null); runRef.current = null;
    if (r.mode !== "doc") e.commands.setTextSelection(r.mode === "insert" ? r.from : { from: r.from, to: r.to });
    start({ ask: r.ask, label: r.label, id: r.where === "at the end" ? "continue" : r.mode === "doc" ? "improve" : r.mode === "insert" ? "write" : undefined });
  };
  const refine = (text: string) => { const r = runRef.current; if (!r) return; start({ ask: text, label: text }, r); };

  const items = useMemo(() => slashItems(slash?.q ?? "", (a) => start({ ask: a.ask, label: a.label, id: a.id })), [slash?.q]); // eslint-disable-line react-hooks/exhaustive-deps
  const selIdx = items.length ? ((slash?.sel ?? 0) % items.length + items.length) % items.length : 0;
  pickRef.current = (i: number) => {
    if (!ed || !slash) return;
    const it = items[((i % items.length) + items.length) % items.length];
    const pre = slash.from > 1 && ed.state.doc.textBetween(slash.from - 1, slash.from) === " " ? 1 : 0;
    ed.chain().focus().deleteRange({ from: slash.from - pre, to: ed.state.selection.from }).run();
    setSlash(null);
    if (it) it.go(ed);
  };
  useEffect(() => { if (slash && !items.length && slash.q.length > 3) setSlash(null); }, [items.length, slash]);

  // Below the caret, or above it when there isn't room.
  const slashPos = (sl: Slash): React.CSSProperties => {
    const h = host.current; const left = Math.max(8, Math.min(sl.x, (h?.clientWidth ?? 600) - 270));
    const below = (h?.clientHeight ?? 800) - (sl.y - (h?.scrollTop ?? 0));
    return below < 240 ? { left, top: sl.y - 30, translate: "0 -100%", transformOrigin: "bottom left" } : { left, top: sl.y + 6 };
  };
  if (!doc) return <div className="view" />;
  const body = doc.body;
  const wc = words(body);
  const selWords = ed && !ed.state.selection.empty ? words(ed.state.doc.textBetween(ed.state.selection.from, ed.state.selection.to, " ")) : 0;
  const hasSel = selWords > 0 && !run;
  const quick = QUICK.filter((q) => (hasSel ? q.id !== "continue" : true));
  const busy = run?.state === "running";

  return (
    <div className="view dv">
      {ed && !writing && <Toolbar ed={ed} onAsk={() => (askOpen && !run ? setAskOpen(false) : openAsk())} busy={busy} title={doc.title} body={body} />}
      <div className="dv-scroll" ref={host} onWheel={(e) => { if (e.deltaY < 0) live.current.follow = false; }}>
        <div className="dv-page">
          <textarea className="dv-title" rows={1} value={doc.title} placeholder="Untitled" spellCheck={false}
            onChange={(e) => patch({ title: e.target.value.replace(/\n/g, " ") })}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); ed?.commands.focus("start"); } }} />
          <div className="dv-meta">
            <span>{wc.toLocaleString()} {wc === 1 ? "word" : "words"}</span>
            <span>{Math.max(1, Math.round(wc / 230))} min read</span>
            {selWords > 0 && <span className="dv-meta-sel">{selWords} selected</span>}
          </div>
          {!body && !writing && (
            <motion.div className="dv-draft" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
              <Icon i={SparklesIcon} size={16} />
              <input className="bare" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ask Zero to draft this document…" onKeyDown={(e) => e.key === "Enter" && prompt.trim() && draftDoc(id, prompt.trim())} />
              <button className="dv-primary" disabled={!prompt.trim()} onClick={() => draftDoc(id, prompt.trim())}>Draft</button>
            </motion.div>
          )}
          <div className={`doc-card ${busy ? "dv-live" : ""}`} ref={card}>
            {writing && (
              <StreamGlow active>
                {body ? <div className="md dv-md"><Markdown text={body} streaming /></div> : <div className="doc-writing"><span className="shimmer-ai">Writing your document</span><div className="ai-line" /></div>}
              </StreamGlow>
            )}
            <div style={{ display: writing ? "none" : undefined }}>
              {ed && (
                <BubbleMenu editor={ed} shouldShow={({ editor, state }) => !state.selection.empty && editor.isEditable && !editor.isActive("codeBlock")} tippyOptions={{ duration: [140, 90], placement: "top", maxWidth: "none", appendTo: () => host.current ?? document.body, moveTransition: "transform 0.14s ease-out" }} className="dv-bubble">
                  <button className="dv-bubble-ai" onMouseDown={(e) => e.preventDefault()} onClick={openAsk}><Icon i={SparklesIcon} size={13} />Ask Zero</button>
                  <span className="dv-sep" />
                  <Tb i={TextBoldIcon} title="Bold" on={ed.isActive("bold")} onClick={() => ed.chain().focus().toggleBold().run()} />
                  <Tb i={TextItalicIcon} title="Italic" on={ed.isActive("italic")} onClick={() => ed.chain().focus().toggleItalic().run()} />
                  <Tb i={TextStrikethroughIcon} title="Strikethrough" on={ed.isActive("strike")} onClick={() => ed.chain().focus().toggleStrike().run()} />
                  <Tb i={HighlighterIcon} title="Highlight" on={ed.isActive("highlight")} onClick={() => ed.chain().focus().toggleHighlight().run()} />
                  <Tb i={CodeIcon} title="Inline code" on={ed.isActive("code")} onClick={() => ed.chain().focus().toggleCode().run()} />
                  <span ref={bubbleLink} className="dv-wrap"><Tb i={Link01Icon} title="Link" on={ed.isActive("link") || linkOpen} onClick={() => setLinkOpen(!linkOpen)} /></span>
                  <span className="dv-sep" />
                  <Tb i={Heading02Icon} title="Heading" on={ed.isActive("heading", { level: 2 })} onClick={() => ed.chain().focus().toggleHeading({ level: 2 }).run()} />
                  <Tb i={Heading03Icon} title="Subheading" on={ed.isActive("heading", { level: 3 })} onClick={() => ed.chain().focus().toggleHeading({ level: 3 }).run()} />
                </BubbleMenu>
              )}
              {ed && <LinkPop ed={ed} open={linkOpen} onClose={() => setLinkOpen(false)} anchor={bubbleLink} />}
              <EditorContent editor={ed} className="md dv-md tiptap-host" />
            </div>
            {/* The band rides the write head down while Zero writes. */}
            <div className={`dv-band ${head !== null ? "on" : ""}`} style={{ transform: `translateY(${Math.max(0, (head ?? 0) - 78)}px)` }} />
            {sweep && <div key={sweep.k} className="dv-sweep" style={{ top: sweep.top, height: sweep.h }} onAnimationEnd={() => setSweep(null)}><div className="dv-sweep-b" /></div>}
            <WaveOn k={"doc:" + id} />
          </div>
        </div>

        <AnimatePresence>
          {slash && items.length > 0 && (
            <motion.div className="dv-slash" style={slashPos(slash)}
              initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={spring}>
              {items.map((it, i) => (
                <div key={it.key}>
                  {(i === 0 || items[i - 1].group !== it.group) && <div className="dv-pop-h">{it.group}</div>}
                  <button className={`dv-slash-i ${i === selIdx ? "on" : ""}`} onMouseDown={(e) => e.preventDefault()} onMouseMove={() => i !== selIdx && setSlash((s) => (s ? { ...s, sel: i } : s))} onClick={() => pickRef.current(i)}>
                    <span className="dv-slash-ic"><Icon i={it.icon} size={15} /></span>
                    <span className="grow trunc">{it.label}</span>
                    {it.hint && <span className="dv-slash-k">{it.hint}</span>}
                  </button>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Ask Zero, docked at the bottom of the page. */}
      <AnimatePresence>
        {askOpen && ed && !writing && (
          <motion.div className="dv-ask" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10, transition: { duration: 0.14 } }} transition={spring}>
            <AnimatePresence mode="popLayout" initial={false}>
              {run ? (
                <motion.div key="state" className={`dv-state ${run.state}`} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={spring}>
                  <span className="dv-state-ic">{run.state === "running" ? <span className="spinner" /> : run.state === "done" ? <Icon i={Tick02Icon} size={14} /> : <Icon i={Cancel01Icon} size={13} />}</span>
                  <span className="dv-state-t trunc">
                    {run.state === "running" ? <><Shimmer>Writing</Shimmer> <em>{run.where}</em></> : run.state === "done" ? <><b>{run.label}</b> <em>{run.where}</em></> : <>{run.error}</>}
                  </span>
                  {run.state === "running"
                    ? <button className="dv-chip" onClick={stop}><Icon i={StopIcon} size={12} />Stop</button>
                    : run.state === "done" ? (
                      <>
                        <button className="dv-chip ghost" onClick={discard}>Discard</button>
                        <button className="dv-chip" onClick={retry} aria-label="Try again" data-tip="Try again"><Icon i={RepeatIcon} size={13} /></button>
                        <button className="dv-primary" onClick={keep}>Keep<span className="kbd">↵</span></button>
                      </>
                    ) : <button className="dv-chip" onClick={close}>OK</button>}
                </motion.div>
              ) : (
                <motion.div key="quick" className="dv-quick" layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }} transition={spring}>
                  {quick.map((q) => <button key={q.id} className="dv-chip" onMouseDown={(e) => e.preventDefault()} onClick={() => start(q)}><Icon i={q.icon} size={13} />{q.label}</button>)}
                </motion.div>
              )}
            </AnimatePresence>
            <div className={`dv-ask-in ${busy ? "off" : ""}`}>
              <span className="dv-ask-ic"><Icon i={SparklesIcon} size={15} /></span>
              <textarea ref={askIn} rows={1} value={ask} disabled={busy}
                placeholder={run?.state === "done" ? "Tell Zero what to change, or press Enter to keep…" : hasSel ? `Ask Zero to edit ${selWords} selected words…` : "Ask Zero to write or edit…"}
                onChange={(e) => { setAsk(e.target.value); e.target.style.height = "0px"; e.target.style.height = Math.min(120, e.target.scrollHeight) + "px"; }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") { e.preventDefault(); if (busy) return; if (run?.state === "done") discard(); else { close(); setAskOpen(false); ed.commands.focus(); } }
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (run?.state === "done") { if (ask.trim()) refine(ask.trim()); else keep(); }
                    else if (ask.trim() && !busy) start({ ask: ask.trim(), label: ask.trim() });
                  }
                }} />
              {!run && <span className="dv-ask-scope">{hasSel ? "Selection" : "At cursor"}</span>}
              <button className="send" disabled={!ask.trim() || busy} aria-label="Send" onClick={() => (run?.state === "done" ? refine(ask.trim()) : start({ ask: ask.trim(), label: ask.trim() }))}><Icon i={ArrowUp02Icon} size={16} stroke={2.2} /></button>
              <button className="dv-b" aria-label="Close" onClick={() => { if (busy) stop(); if (runRef.current?.state === "done") keep(); else { close(); } setAskOpen(false); ed.commands.focus(); }}><Icon i={Cancel01Icon} size={14} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
