/* Chat mode: a general assistant that isn't tied to a project. Each chat gets its own workspace
   folder, so the agent can make files, zips, sites and analyses, and link them back in the chat. */
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  StarIcon, PinIcon, SourceCodeIcon, Message01Icon, GhostIcon, PencilEdit02Icon, Search01Icon, Settings02Icon, Delete02Icon, ChartLineData02Icon,
  Globe02Icon, ShoppingBag01Icon, FileZipIcon, Analytics01Icon, Mail01Icon, FolderOpenIcon, CubeIcon,
} from "@hugeicons/core-free-icons";
import { Icon, LogoHero, type IconData } from "../icons";
import { ArtifactGlyph, openArtifact } from "./Artifacts";
import { SwipeRow } from "./Woki";
import { ChatSearchRow } from "./ChatSearch";
import { Brand } from "../brand";
import { useCoarse, useStore, modelOf, type Thread } from "../store";
import { fileOps } from "../bridge";
import { MODELS, AUTO } from "../data";
import { Composer } from "./Composer";
import { Select, Switch, spring, openContextMenu } from "../ui";
import { Orb } from "../effects";
import { VoiceSetting } from "./Voice";

export const CHAT_PID = "__chat";
export const isChat = (t?: Thread) => t?.projectId === CHAT_PID;

/** Code | Chat | Bots: icon buttons beside the brand. Ctrl+1 / Ctrl+2 / Ctrl+3 switch. */
export function ModeSwitch() {
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  const opts: { id: "code" | "chat" | "bots"; label: string; i: IconData }[] = [{ id: "code", label: "Code", i: SourceCodeIcon }, { id: "chat", label: "Chat", i: Message01Icon }, { id: "bots", label: "Bots", i: GhostIcon }];
  return (
    <div className="mode-sw no-drag" role="tablist" aria-label="Mode">
      {opts.map((o, n) => (
        <button key={o.id} role="tab" aria-selected={mode === o.id} aria-label={o.label} title={`${o.label} (Ctrl ${n + 1})`} className={mode === o.id ? "on" : ""} onClick={() => setMode(o.id)}>
          {mode === o.id && <motion.span layoutId="mode-sw" className="bg" transition={spring} />}
          <Icon i={o.i} size={15} />
        </button>
      ))}
    </div>
  );
}

const bucket = (t: number) => {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const day = 864e5;
  if (t >= d.getTime()) return "Today";
  if (t >= d.getTime() - day) return "Yesterday";
  if (t >= d.getTime() - 7 * day) return "Previous 7 days";
  if (t >= d.getTime() - 30 * day) return "Previous 30 days";
  return new Date(t).toLocaleDateString(undefined, { month: "long", year: "numeric" });
};

export function ChatSidebar() {
  const s = useCoarse();
  const chats = useMemo(() => Object.values(s.threads).filter((t) => isChat(t) && !t.parentId).sort((a, b) => b.updated - a.updated), [s.threads]);
  const starred = useStore((st) => st.artifacts);
  const stars = useMemo(() => Object.values(starred).filter((a) => a.starred).sort((a, b) => (b.starredAt ?? b.at) - (a.starredAt ?? a.at)).slice(0, 6), [starred]);
  const groups = useMemo(() => { const g = new Map<string, Thread[]>(); chats.forEach((c) => { const k = c.pinned ? "Pinned" : bucket(c.updated); g.set(k, [...(g.get(k) ?? []), c]); }); return [...g.entries()].sort((a, b) => (b[0] === "Pinned" ? 1 : 0) - (a[0] === "Pinned" ? 1 : 0)); }, [chats]);
  const pin = (c: Thread) => { const st = useStore.getState(); st.set({ threads: { ...st.threads, [c.id]: { ...c, pinned: !c.pinned } } }); };
  const remove = (c: Thread) => { s.deleteThread(c.id); s.toast({ title: `Deleted “${c.title}”`, tone: "ok" }); };
  const activeRef = s.active.split(":").slice(1).join(":");
  return (
    <>
      <nav className="nav">
        <button className={`nav-row ${s.active === "home:" ? "active" : ""}`} onClick={() => s.open({ kind: "home", ref: "" })}><Icon i={PencilEdit02Icon} size={16} /> New chat <span className="r"><span className="kbd">Ctrl N</span></span></button>
        <button className={`nav-row ${s.active === "artifacts:" ? "active" : ""}`} onClick={() => s.open({ kind: "artifacts", ref: "" })}><span className="nav-glyph"><ArtifactGlyph size={16} /></span> Artifacts</button>
        <ChatSearchRow items={chats} onOpen={(id) => s.open({ kind: "thread", ref: id })} />
      </nav>
      <div className="side-scroll">
        {stars.length > 0 && (
          <div className="chat-group">
            <div className="chat-g">Starred</div>
            {stars.map((a) => (
              <button key={a.id} className="chat-row star-row" onClick={() => openArtifact(a.id)}><span className="star-ic"><Icon i={StarIcon} size={12} /></span><span className="trunc">{a.title}</span></button>
            ))}
          </div>
        )}
        {!chats.length && <div className="chat-empty">Your chats appear here.</div>}
        {groups.map(([label, list]) => (
          <div key={label} className="chat-group">
            <div className="chat-g">{label}</div>
            <ul className="ui-swl">
              {list.map((c) => (
                <SwipeRow key={c.id} pinned={c.pinned} onLeft={() => remove(c)} onRight={() => pin(c)}>
                  <button className={`chat-row ${c.id === activeRef ? "on" : ""}`} onClick={() => s.open({ kind: "thread", ref: c.id })}
                    onContextMenu={(e) => openContextMenu(e, [
                      { label: c.pinned ? "Unpin" : "Pin", icon: PinIcon, onClick: () => pin(c) },
                      ...(c.cwd ? [{ label: "Open workspace folder", icon: FolderOpenIcon, onClick: () => void fileOps.reveal(c.cwd!) }] : []),
                      { label: "Delete chat", icon: Delete02Icon, danger: true, onClick: () => remove(c) },
                    ])}>
                    {c.status === "running" ? <span className="trunc chat-busy">{c.title}</span> : <span className="trunc">{c.title}</span>}
                    {c.status === "needs" && <span className="chat-needs">Needs you</span>}
                  </button>
                </SwipeRow>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}

const IDEAS: { t: string; i: IconData; prompt: string }[] = [
  { t: "Analyze a spreadsheet", i: Analytics01Icon, prompt: "Analyze the attached data: clean it, find the key trends and outliers, chart them, and give me a short summary with the charts saved as images." },
  { t: "Make a website", i: Globe02Icon, prompt: "Make a polished one-page website for " },
  { t: "Extract a shopping list", i: ShoppingBag01Icon, prompt: "Open this page and extract every product with name, price, size and link into a sheet: " },
  { t: "Research and compare", i: ChartLineData02Icon, prompt: "Research and compare the best options for " },
  { t: "Bundle files into a zip", i: FileZipIcon, prompt: "Put these into a tidy folder structure and give me a zip I can share: " },
  { t: "Draft an email", i: Mail01Icon, prompt: "Draft a clear, friendly email to " },
];

export function ChatHome() {
  const s = useCoarse();
  const [text, setText] = useState("");
  const h = new Date().getHours();
  const greet = h < 5 ? "Up late?" : h < 12 ? "Good morning." : h < 18 ? "Good afternoon." : "Good evening.";
  return (
    <div className="chat-home">
      <motion.div className="chat-hero" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
        <LogoHero />
        <h1>How can I help?</h1>
      </motion.div>
      <div className="chat-compose">
        <Composer autoFocus run="idle" value={text} onValue={setText} onSend={(t, files) => { s.newChat(t, files); setText(""); }} placeholder="Ask anything, attach files, or have Zero do it for you…" />
      </div>
      <div className="chat-ideas">
        {IDEAS.map((x, i) => (
          <motion.button key={x.t} className="chat-idea" onClick={() => setText(x.prompt)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.04 * i }}>
            <Icon i={x.i} size={15} />{x.t}
          </motion.button>
        ))}
      </div>
      <p className="chat-foot">Zero can browse, run code, use your computer and make files. It asks before anything risky. <button className="lnk" onClick={() => s.openSettings("chat")}>Chat settings</button></p>
    </div>
  );
}

export function ChatSettings() {
  const s = useCoarse();
  const c = s.prefs.chat ?? {};
  const set = (x: Partial<NonNullable<typeof s.prefs.chat>>) => s.setPrefs({ chat: { ...c, ...x } });
  return (
    <>
      <div className="set-title"><h1>Chat</h1></div>
      <p className="lead">Chat mode is Zero as a general assistant. Each chat has its own folder where it can make files, sites, zips and analyses, and it links them back so you can open them.</p>
      <div className="set-card">
        <div className="set-row"><div className="l"><div className="n">Model for new chats</div><div className="d">Auto picks the model and plan for each message.</div></div>
          <Select width={210} value={c.model ?? "auto"} onChange={(v) => set({ model: v })} options={[AUTO, ...MODELS].map((m) => ({ value: m.id, label: m.name, icon: <Brand id={m.brand} size={14} /> }))} /></div>
        <div className="set-row"><div className="l"><div className="n">Workspace folder</div><div className="d mono">{c.root || "Documents\\Zero"}</div></div>
          <button className="btn sm" onClick={async () => { const r = await (window.zero as unknown as { fs: { pick: () => Promise<{ path: string } | null> } } | undefined)?.fs.pick(); if (r) set({ root: r.path }); }}>Change…</button></div>
        <div className="set-row"><div className="l"><div className="n">Ask before making files</div><div className="d">The assistant checks with you before creating folders or files in the workspace.</div></div><Switch on={Boolean(c.askFiles)} onChange={(v) => set({ askFiles: v })} /></div>
        <div className="set-row"><div className="l"><div className="n">Entity pages</div><div className="d">Important names in replies become links that open a short generated page with images and key facts.</div></div><Switch on={s.prefs.entities !== false} onChange={(v) => s.setPrefs({ entities: v })} /></div>
        <VoiceSetting />
        <div className="set-row"><div className="l"><div className="n">Search the web by default</div><div className="d">Look things up and cite sources without being asked.</div></div><Switch on={c.web !== false} onChange={(v) => set({ web: v })} /></div>
      </div>
      <div className="set-sec">
        <div className="h">How should Zero respond?</div>
        <textarea className="input" rows={4} value={c.instructions ?? ""} onChange={(e) => set({ instructions: e.target.value })} placeholder="e.g. Be concise. Use metric units. I'm a designer, so skip the jargon." />
      </div>
    </>
  );
}

/** Extra instructions for chat-mode runs. */
export function chatRules(c: { askFiles?: boolean; web?: boolean; instructions?: string } = {}, entities = true) {
  return [
    "Cite facts from the web inline as [1](url) right after the sentence they support, numbering sources in the order you first use them. The citation shows as a chip with the site's icon and name, so never also write the site's name or page title next to it, and don't add a separate Sources list.",
    "For shopping and product questions, show the products in a ```products block: a JSON array of {\"name\", \"price\", \"was\"?, \"image\", \"url\", \"store\", \"rating\"?, \"reviews\"?, \"note\"?, \"badge\"?} with real product image URLs and links from your research. Get each image from the product's own page: open it with the browser tool and use extract (JSON-LD image, og:image) or the main product image. Never guess or construct image URLs; if you cannot confirm one, leave the image out. Follow the cards with a short comparison.",
    "When pictures help (places, people, designs, products), add an ```images block: a JSON array of {\"url\", \"caption\", \"source\", \"link\"} with real image URLs you found.",
    ...(entities ? ["Entity links: link at most four genuinely notable proper names a reader might want to look up (a company like Stripe, a person like Ada Lovelace, a place, a historical event, a specific named product, book or film) as [Name](entity:Name), first mention only. Never link generic words or features (document, spreadsheet, browser, website, startup, data), the user's own project names, or anything you made in this chat. If nothing qualifies, link nothing."] : []),
    "You are Zero in chat mode: a general assistant, not tied to a code project. The working directory is this chat's own workspace folder; create sub-folders and files there as needed.",
    "When you make something the user can open (a document, sheet, chart image, website folder, zip, script output), save it in the workspace and link it inline as a Markdown link to its absolute path, e.g. [report.pdf](C:/path/report.pdf). Zip folders with the platform's tool (Compress-Archive on Windows, zip elsewhere).",
    "For data analysis, write and run a short script (Python if available, otherwise Node), save charts as PNG and show the key numbers in a Markdown table.",
    "For shopping or product extraction, read the page with the browser tool and return a table (item, price, size/variant, link), plus a sheet via sheet_create when there are many items.",
    "For websites, build a static site (index.html, styles, assets) in a folder, then open it in the browser tool so the user sees it.",
    "Format answers with rich Markdown where it helps: headings, lists, tables, task lists, ==highlights==, > callouts, code blocks. Keep chit-chat short.",
    ...(c.askFiles ? ["Before creating any folder or file, ask the user with ask_user and wait for a yes."] : []),
    ...(c.web !== false ? ["Search the web whenever the answer depends on current facts, and cite sources."] : []),
    ...(c.instructions?.trim() ? [`The user's preferences: ${c.instructions.trim()}`] : []),
  ];
}
