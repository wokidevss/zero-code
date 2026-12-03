import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, Reorder } from "motion/react";
import { FlashIcon, Delete02Icon, PencilEdit02Icon, DragDropVerticalIcon, PlayIcon, Attachment01Icon, ArrowDown02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore, type Queued } from "../store";
import { Shimmer } from "../effects";
import { spring } from "../ui";

function QueueItem({ q, i, threadId }: { q: Queued; i: number; threadId: string }) {
  const { updateQueued, removeQueued, sendNow, threads } = useStore();
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState(q.text);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (edit && ta.current) { ta.current.focus(); ta.current.style.height = ta.current.scrollHeight + "px"; } }, [edit]);
  const now = () => { removeQueued(threadId, q.id); sendNow(threadId, q.text, q.files); };
  const running = threads[threadId]?.status === "running";
  return (
    <Reorder.Item value={q} className="qitem" initial={{ opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 30, transition: { duration: 0.18 } }} transition={spring} whileDrag={{ scale: 1.02, boxShadow: "var(--sh-pop)" }}>
      <span className="qgrip"><Icon i={DragDropVerticalIcon} size={13} /></span>
      <span className="qnum">{i + 1}</span>
      {edit ? (
        <textarea ref={ta} className="qedit" value={val} rows={1} onChange={(e) => { setVal(e.target.value); e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; }}
          onBlur={() => { updateQueued(threadId, q.id, val.trim() || q.text); setEdit(false); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } if (e.key === "Escape") { setVal(q.text); setEdit(false); } }} />
      ) : (
        <span className="qtext" onDoubleClick={() => setEdit(true)}>{q.text}{q.files?.length ? <span className="qfiles"><Icon i={Attachment01Icon} size={11} />{q.files.length}</span> : null}</span>
      )}
      <span className="qact">
        <button className="ib sm" title="Edit" onClick={() => setEdit(true)}><Icon i={PencilEdit02Icon} size={13} /></button>
        <button className="ib sm qnow" title={running ? "Send now (interrupts)" : "Send now"} onClick={now}><Icon i={FlashIcon} size={13} /></button>
        <button className="ib sm" title="Remove" onClick={() => removeQueued(threadId, q.id)}><Icon i={Delete02Icon} size={13} /></button>
      </span>
    </Reorder.Item>
  );
}

export function QueuePanel({ threadId }: { threadId: string }) {
  const t = useStore((s) => s.threads[threadId]);
  const { reorderQueue, resumeQueue } = useStore();
  const q = t?.queue ?? [];
  return (
    <AnimatePresence>
      {q.length > 0 && (
        <motion.div className="queue" initial={{ opacity: 0, y: 12, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, y: 12, height: 0 }} transition={spring}>
          <div className="queue-h">
            {t.queuePaused ? <span className="qstate paused">Paused</span> : t.status === "running" ? <span className="qstate"><Shimmer>Up next</Shimmer></span> : <span className="qstate">Queued</span>}
            <span className="muted">{q.length} {q.length === 1 ? "message" : "messages"} · {t.queuePaused ? "won't send until you resume" : "sends when the agent finishes"}</span>
            <span className="grow" />
            {t.queuePaused && <button className="btn sm ink" onClick={() => resumeQueue(threadId)}><Icon i={PlayIcon} size={11} /> Resume</button>}
          </div>
          <Reorder.Group axis="y" values={q} onReorder={(x) => reorderQueue(threadId, x)} className="qlist" as="div">
            <AnimatePresence initial={false}>{q.map((item, i) => <QueueItem key={item.id} q={item} i={i} threadId={threadId} />)}</AnimatePresence>
          </Reorder.Group>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function RunTimer({ since }: { since?: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(i); }, []);
  const s = Math.max(0, Math.floor((now - (since ?? now)) / 1000));
  return (
    <span className="run-timer">
      <span className="rt-dot" />
      <span className="rt-t">{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</span>
    </span>
  );
}

export function JumpPill({ show, live, onJump }: { show: boolean; live: boolean; onJump: () => void }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.button className={`jump ${live ? "live" : ""}`} onClick={onJump} initial={{ opacity: 0, y: 16, scale: 0.9, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, y: 12, scale: 0.9, filter: "blur(4px)" }} transition={spring}>
          {live && <span className="jump-ring" />}
          <motion.span animate={{ y: [0, 2, 0] }} transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }} style={{ display: "grid" }}><Icon i={ArrowDown02Icon} size={14} stroke={2} /></motion.span>
          {live ? <Shimmer>Agent is writing</Shimmer> : "Jump to latest"}
        </motion.button>
      )}
    </AnimatePresence>
  );
}
