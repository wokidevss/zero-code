/* Thumbs up / down on a reply. Ratings stay on this computer (~/.zero/feedback.jsonl); when learning is on
   (the default), Zero reviews them in the background and turns them into guidance for future replies. */
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ThumbsUpIcon, ThumbsDownIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore, type AiTurn, type Thread } from "../store";
import { spring } from "../ui";

type FB = { add: (f: Record<string, unknown>) => Promise<{ ok: boolean; count: number }> };
const api = () => (window.zero as unknown as { feedback?: FB } | undefined)?.feedback;
const REASONS = ["Not accurate", "Didn't follow instructions", "Too long", "Too short", "Weak design or UI", "Used the wrong approach", "Too slow"];

export function Feedback({ turn, thread, plain }: { turn: AiTurn; thread: Thread; plain: string }) {
  const rating = turn.meta?.feedback;
  const [ask, setAsk] = useState(false);
  const [reasons, setReasons] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const learn = useStore((s) => s.prefs.learn !== false);

  const mark = (r?: "up" | "down") => {
    const st = useStore.getState(); const th = st.threads[thread.id]; if (!th) return;
    st.set({ threads: { ...st.threads, [th.id]: { ...th, turns: th.turns.map((x) => (x.id === turn.id && x.role === "assistant" ? { ...x, meta: { ...x.meta, feedback: r } } : x)) } } });
  };
  const save = (r: "up" | "down" | undefined, why: string[] = [], text = "") => {
    mark(r);
    const i = thread.turns.findIndex((x) => x.id === turn.id);
    const prompt = [...thread.turns.slice(0, i)].reverse().find((x) => x.role === "user");
    void api()?.add({
      turnId: turn.id, rating: r, reasons: why, note: text, model: turn.model,
      mode: thread.projectId === "__chat" ? "chat" : thread.projectId.startsWith("__bot:") ? "bot" : "code",
      prompt: prompt && prompt.role === "user" ? prompt.text : "", reply: plain,
      tools: turn.blocks.filter((b) => b.k === "tool").map((b) => (b as { name: string }).name.replace(/^mcp__\w+?__/, "")),
    });
  };
  const up = () => { if (rating === "up") { save(undefined); return; } setAsk(false); save("up"); };
  const down = () => { if (rating === "down" && !ask) { save(undefined); return; } mark("down"); setSent(false); setAsk(true); };
  const send = () => { save("down", reasons, note.trim()); setSent(true); setTimeout(() => { setAsk(false); setReasons([]); setNote(""); }, 1100); };

  return (
    <>
      <button className={`ib sm fb-btn ${rating === "up" ? "on" : ""}`} title="Good reply" aria-pressed={rating === "up"} onClick={up}>
        <motion.span key={"u" + String(rating === "up")} initial={rating === "up" ? { scale: 0.5, rotate: -18, y: 2 } : false} animate={{ scale: 1, rotate: 0, y: 0 }} transition={{ type: "spring", stiffness: 520, damping: 13 }} style={{ display: "grid" }}><Icon i={ThumbsUpIcon} size={14} /></motion.span>
      </button>
      <button className={`ib sm fb-btn ${rating === "down" ? "on down" : ""}`} title="Bad reply" aria-pressed={rating === "down"} onClick={down}>
        <motion.span key={"d" + String(rating === "down")} initial={rating === "down" ? { scale: 0.5, rotate: 18, y: -2 } : false} animate={{ scale: 1, rotate: 0, y: 0 }} transition={{ type: "spring", stiffness: 520, damping: 13 }} style={{ display: "grid" }}><Icon i={ThumbsDownIcon} size={14} /></motion.span>
      </button>
      <AnimatePresence>
        {ask && (
          <motion.div className="fb-card" initial={{ opacity: 0, y: -4, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring}>
            {sent ? (
              <div className="fb-done"><span className="fb-tick"><Icon i={Tick02Icon} size={13} /></span>Thanks. {learn ? "Zero will learn from this." : "Saved."}</div>
            ) : (
              <>
                <div className="fb-h">What went wrong?</div>
                <div className="fb-chips">
                  {REASONS.map((r) => <button key={r} className={reasons.includes(r) ? "on" : ""} onClick={() => setReasons((x) => (x.includes(r) ? x.filter((y) => y !== r) : [...x, r]))}>{r}</button>)}
                </div>
                <textarea className="fb-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What would have been better? (optional)" onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(); }} />
                <div className="fb-f">
                  <span>{learn ? "Stays on this computer. Zero learns from ratings in the background." : "Stays on this computer. Learning is off in Settings."}</span>
                  <button className="btn sm ghost" onClick={() => { save("down"); setAsk(false); }}>Skip</button>
                  <button className="btn sm ink" onClick={send}>Send</button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
