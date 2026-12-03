/* Restore past sessions: rebuild threads from Claude Code's transcripts on this computer. */
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Cancel01Icon, Loading03Icon, Tick02Icon, Message01Icon, Folder01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore, type Thread } from "../store";
import { native } from "../bridge";
import { CHAT_PID } from "./ChatMode";
import { spring } from "../ui";

type Session = { sessionId: string; title: string; created: number; updated: number; cwd: string; turns: Thread["turns"] };
type Api = { sessions: { list: (o: { folder?: string; chatRoot?: string }) => Promise<Session[]> }; chat: { root: () => Promise<string> } };
const api = native as unknown as Api | undefined;

export type Restorable = { key: string; kind: "project" | "chat"; title: string; updated: number; turns: number; sessions: Session[] };

/** Project sessions one by one; chat sessions grouped by their workspace folder. */
export async function findRestorable(projectPath: string | undefined, chatRoot?: string): Promise<Restorable[]> {
  if (!api?.sessions) return [];
  const root = chatRoot || (await api.chat.root());
  const [proj, chats] = await Promise.all([projectPath ? api.sessions.list({ folder: projectPath }) : Promise.resolve([]), api.sessions.list({ chatRoot: root })]);
  const out: Restorable[] = proj.map((s) => ({ key: "p:" + s.sessionId, kind: "project", title: s.title, updated: s.updated, turns: s.turns.length, sessions: [s] }));
  const byCwd = new Map<string, Session[]>();
  for (const s of chats) byCwd.set(s.cwd, [...(byCwd.get(s.cwd) ?? []), s]);
  for (const [cwd, list] of byCwd) {
    const ordered = [...list].sort((a, b) => a.created - b.created);
    out.push({ key: "c:" + cwd, kind: "chat", title: ordered[0].title, updated: Math.max(...ordered.map((x) => x.updated)), turns: ordered.reduce((n, x) => n + x.turns.length, 0), sessions: ordered });
  }
  return out.sort((a, b) => b.updated - a.updated);
}

export function restore(items: Restorable[]) {
  const s = useStore.getState();
  const have = new Set(Object.values(s.threads).map((t) => t.sessionId).filter(Boolean));
  const threads: Record<string, Thread> = {};
  for (const r of items) {
    const last = r.sessions[r.sessions.length - 1];
    if (have.has(last.sessionId)) continue;
    const id = "t_r" + last.sessionId.slice(0, 10);
    const turns = r.sessions.flatMap((x) => x.turns);
    const lastAi = [...turns].reverse().find((t) => t.role === "assistant") as { model?: string } | undefined;
    threads[id] = { id, projectId: r.kind === "chat" ? CHAT_PID : s.projectId, title: r.title.replace(/^<pasted_content[^>]*>\s*/, "").slice(0, 80) || "Restored conversation", created: r.sessions[0].created, updated: r.updated, status: "done", model: lastAi?.model ?? "sonnet", effort: "Medium", tags: [], turns, sessionId: last.sessionId, ...(r.kind === "chat" ? { cwd: last.cwd } : {}) } as Thread;
  }
  useStore.setState((st) => ({ threads: { ...st.threads, ...threads } }));
  return Object.keys(threads).length;
}

export function RestoreSessions({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const project = s.projects.find((p) => p.id === s.projectId);
  const [items, setItems] = useState<Restorable[] | null>(null);
  const [pick, setPick] = useState<Set<string>>(new Set());
  const have = useMemo(() => new Set(Object.values(s.threads).map((t) => t.sessionId).filter(Boolean)), [s.threads]);
  useEffect(() => { findRestorable(project?.path).then((r) => { setItems(r); setPick(new Set(r.filter((x) => !have.has(x.sessions[x.sessions.length - 1].sessionId)).map((x) => x.key))); }); }, [project?.path]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = () => { const n = restore((items ?? []).filter((x) => pick.has(x.key))); s.toast({ title: n ? `Restored ${n} conversation${n === 1 ? "" : "s"}` : "Nothing new to restore", tone: "ok" }); onClose(); };
  return (
    <motion.div className="scrim" onMouseDown={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="rs" onMouseDown={(e) => e.stopPropagation()} initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={spring}>
        <div className="rs-h"><b>Restore past sessions</b><span className="grow" /><button className="ib sm" onClick={onClose}><Icon i={Cancel01Icon} size={14} /></button></div>
        <p className="fld-help">Rebuilt from Claude Code's transcripts on this computer{project ? `, for ${project.name} and your chats` : ""}. You can continue any of them.</p>
        <div className="rs-list">
          {!items && <div className="rs-empty"><Icon i={Loading03Icon} size={14} className="spin" /> Reading transcripts…</div>}
          {items?.length === 0 && <div className="rs-empty">No past sessions found.</div>}
          <AnimatePresence initial={false}>
            {items?.map((x) => {
              const restored = have.has(x.sessions[x.sessions.length - 1].sessionId);
              const on = pick.has(x.key) && !restored;
              return (
                <motion.button key={x.key} layout className={`rs-row ${on ? "on" : ""}`} disabled={restored} onClick={() => setPick((p) => { const n = new Set(p); if (n.has(x.key)) n.delete(x.key); else n.add(x.key); return n; })}>
                  <span className="rs-check">{(on || restored) && <Icon i={Tick02Icon} size={11} stroke={2.6} />}</span>
                  <Icon i={x.kind === "chat" ? Message01Icon : Folder01Icon} size={14} />
                  <span className="rs-t trunc">{x.title.replace(/^<pasted_content[^>]*>\s*/, "") || "Untitled"}</span>
                  <span className="rs-m">{restored ? "In Zero" : `${x.turns} messages · ${new Date(x.updated).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`}</span>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
        <div className="rs-f"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn ink" disabled={!pick.size} onClick={go}>Restore {pick.size || ""}</button></div>
      </motion.div>
    </motion.div>
  );
}
