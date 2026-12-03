/* How bots reach you and know you: Telegram (message bots from your phone, get replies and routine results
   there), and About me (a profile each bot may read, plus what bots learned about you from chats). */
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Cancel01Icon, Delete02Icon, UserIcon, Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Brand } from "../brand";
import { ComputerCard } from "./ComputerSetup";
import { Icon } from "../icons";
import { useStore } from "../store";
import { memoryApi } from "../bridge";
import { spring } from "../ui";
import { useBots, useAboutMe, ask, type Bot } from "./Bots";

type TgStatus = { connected: boolean; paired: boolean; botName: string; code: string; polling: boolean; error?: string };
type TG = { status: () => Promise<TgStatus>; connect: (t: string) => Promise<TgStatus>; disconnect: () => Promise<TgStatus>; send: (text: string) => Promise<{ ok: boolean }>; onMessage: (cb: (m: { text: string; from: string }) => void) => () => void; onStatus: (cb: (s: TgStatus) => void) => () => void };
const tg = () => (window.zero as unknown as { telegram?: TG } | undefined)?.telegram;

/* ---------------- relay ---------------- */
// Threads whose next finished reply goes back to Telegram (messages from your phone, and routine runs).
const replyTo = new Set<string>();
let lastBot = "";
export function relayReply(threadId: string) { replyTo.add(threadId); }
const lastText = (threadId: string) => {
  const t = useStore.getState().threads[threadId];
  const a = [...(t?.turns ?? [])].reverse().find((x) => x.role === "assistant");
  return a && a.role === "assistant" ? a.blocks.filter((b) => b.k === "text").map((b) => (b as { text: string }).text).join("\n").trim() : "";
};

/** Routes Telegram messages to bots ("Scout: …", or the last bot you talked to) and sends their replies back. */
export function BotRelay() {
  useEffect(() => tg()?.onMessage(({ text }) => {
    const bots = Object.values(useBots.getState().bots);
    if (!bots.length) { void tg()?.send("You have no bots yet. Make one in Zero → Bots."); return; }
    if (/^\/(bots|start|help)\b/i.test(text)) { void tg()?.send(`Your bots:\n${bots.map((b) => `• ${b.name}${b.role ? ` (${b.role})` : ""}`).join("\n")}\n\nWrite "Name: message" to talk to one.`); return; }
    const m = /^@?([^:,\n]{1,32})[:,]\s*([\s\S]+)$/.exec(text);
    const named = m ? bots.find((b) => b.name.toLowerCase() === m[1].trim().toLowerCase()) : undefined;
    const bot: Bot | undefined = named ?? bots.find((b) => b.id === lastBot) ?? bots[0];
    const body = named ? m![2] : text;
    lastBot = bot.id;
    relayReply(bot.threadId);
    ask(bot, `(Sent from Telegram; your reply goes back there, so keep it short and plain text.) ${body}`);
  }), []);
  useEffect(() => {
    let prev: Record<string, string> = {};
    return useStore.subscribe((s) => {
      const now: Record<string, string> = {};
      for (const id of replyTo) {
        const t = s.threads[id]; if (!t) continue;
        now[id] = t.status;
        if (prev[id] === "running" && t.status !== "running") {
          replyTo.delete(id);
          const bot = Object.values(useBots.getState().bots).find((b) => b.threadId === id);
          const text = lastText(id);
          void tg()?.send(`${bot?.name ?? "Bot"}${t.status === "needs" ? " needs you" : ""}: ${text || (t.status === "needs" ? "Open Zero to continue." : "Done.")}`);
        }
      }
      prev = { ...prev, ...now };
    });
  }, []);
  return null;
}

/* ---------------- connections on the Bots home ---------------- */
export function BotConnections() {
  const [about, setAbout] = useState(false);
  const me = useAboutMe();
  const filled = [me.name, me.email, me.location, me.work].filter(Boolean).length;
  return (
    <section className="cx">
      <div className="cx-h">Connections</div>
      <div className="cx-g">
        <ComputerCard />
        <TelegramCard />
        <div className="cx-card">
          <span className="cx-ic"><Icon i={UserIcon} size={18} /></span>
          <span className="cx-tx"><b>About me</b><span>{filled ? `${me.name || "Your profile"} · ${filled} of 4 details` : "Name, contact and work, so bots don't have to ask"}</span></span>
          <button className="btn sm" onClick={() => setAbout(true)}>{filled ? "Edit" : "Add"}</button>
        </div>
      </div>
      <AnimatePresence>{about && <AboutMeEditor onClose={() => setAbout(false)} />}</AnimatePresence>
    </section>
  );
}

function TelegramCard() {
  const [st, setSt] = useState<TgStatus | null>(null);
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => { void tg()?.status().then(setSt); return tg()?.onStatus(setSt); }, []);
  if (!tg()) return null;
  const connect = async () => { setBusy(true); const r = await tg()!.connect(token); setBusy(false); setSt(r); if (!r.error) setToken(""); };
  const state = !st?.connected ? "off" : !st.paired ? "pair" : "on";
  return (
    <div className={`cx-card ${state}`}>
      <span className="cx-ic tg"><Brand id="telegram" size={22} /></span>
      <span className="cx-tx"><b>Telegram</b><span>{state === "on" ? `Connected as @${st!.botName}. Message your bots from your phone.` : state === "pair" ? "Waiting for you to send the code" : "Message your bots from your phone and get their replies"}</span></span>
      {state === "on" ? <button className="btn sm ghost" onClick={() => void tg()!.disconnect().then(setSt)}>Disconnect</button> : <button className="btn sm" onClick={() => setOpen(!open)}>{open ? "Close" : "Connect"}</button>}
      <AnimatePresence initial={false}>
        {open && state !== "on" && (
          <motion.div className="cx-flow" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
            {state === "off" ? (
              <>
                <ol>
                  <li>In Telegram, open <b>@BotFather</b> and send <code>/newbot</code>.</li>
                  <li>Pick a name; BotFather replies with a token.</li>
                  <li>Paste the token here.</li>
                </ol>
                <form onSubmit={(e) => { e.preventDefault(); void connect(); }}>
                  <input className="input" value={token} onChange={(e) => setToken(e.target.value)} placeholder="123456789:AA…" spellCheck={false} />
                  <button className="btn sm ink" disabled={busy || token.length < 20}>{busy ? "Checking" : "Connect"}</button>
                </form>
                {st?.error && <p className="cx-err">{st.error}</p>}
              </>
            ) : (
              <>
                <p>Open <b>@{st!.botName}</b> in Telegram and send:</p>
                <button className="cx-code" onClick={() => { void navigator.clipboard?.writeText(`/start ${st!.code}`); setCopied(true); setTimeout(() => setCopied(false), 1400); }}>/start {st!.code}<Icon i={copied ? Tick02Icon : Copy01Icon} size={13} /></button>
                <p className="cx-dim">Only the chat that sends this code can talk to your bots.</p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Your profile for bots, and what they learned about you (global memories), all editable. */
export function AboutMeEditor({ onClose }: { onClose: () => void }) {
  const me = useAboutMe();
  const memories = useStore((s) => s.memories);
  const learned = useMemo(() => memories.filter((m) => m.scope === "global"), [memories]);
  const set = (p: Partial<typeof me>) => useAboutMe.setState(p);
  const field = (k: "name" | "email" | "phone" | "location" | "work", label: string, ph: string) => (
    <label><span>{label}</span><input className="input" value={me[k] ?? ""} onChange={(e) => set({ [k]: e.target.value })} placeholder={ph} /></label>
  );
  return (
    <motion.div className="scrim am-scrim" onMouseDown={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="am" onMouseDown={(e) => e.stopPropagation()} initial={{ opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={spring}>
        <div className="am-h"><b>About me</b><button className="ib sm" onClick={onClose}><Icon i={Cancel01Icon} size={13} /></button></div>
        <div className="am-body">
          <p className="am-lead">Bots you allow can read this, so they don't have to ask. It stays on this computer.</p>
          <div className="am-grid">
            {field("name", "Name", "What bots should call you")}
            {field("email", "Email", "you@example.com")}
            {field("phone", "Phone", "Optional")}
            {field("location", "Based in", "City, country")}
            {field("work", "Work", "Role, company, what you work on")}
          </div>
          <label className="am-notes"><span>Anything else</span><textarea className="input" rows={3} value={me.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} placeholder="Preferences, tone, things to avoid…" /></label>
          <div className="am-learned">
            <div className="am-lh">Learned from your chats <span>{learned.length}</span></div>
            {!learned.length && <span className="am-empty">Nothing yet. When you mention something lasting, bots save it here.</span>}
            {learned.slice(0, 40).map((m) => (
              <div key={m.id} className="am-fact"><span>{m.text}</span><button className="ib sm" title="Forget" onClick={() => { void memoryApi.remove(m.id); useStore.setState((s) => ({ memories: s.memories.filter((x) => x.id !== m.id) })); }}><Icon i={Delete02Icon} size={12} /></button></div>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
