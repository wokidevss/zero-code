/* When Zero closed (or crashed) mid-run, the chat shows a small card above the composer: what the agent
   was doing, and one click to pick up where it left off. The agent gets a summary of the finished steps
   and resumes its own session, so it continues instead of starting over. */
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PlayIcon, Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore, cleanCommand, type AiTurn, type Thread } from "../store";
import { spring } from "../ui";

const INTERRUPTED = /Interrupted when Zero closed/i;

/** A short, human list of what the interrupted turn had already done. */
function stepsOf(turn: AiTurn) {
  const out: string[] = [];
  for (const b of turn.blocks) {
    if (b.k !== "tool" || !b.done) continue;
    const n = b.name.replace(/^mcp__zero__/, ""), i = b.input;
    const file = String(i.file_path ?? i.path ?? "").split(/[\\/]/).pop();
    const line = /^(Edit|MultiEdit|Write)$/.test(n) ? `${n === "Write" ? "Created" : "Edited"} ${file}`
      : /^(Bash|PowerShell)$/.test(n) ? `Ran ${cleanCommand(String(i.command ?? "")).slice(0, 70)}`
      : n === "artifact_create" ? `Made the artifact "${String(i.title ?? "")}"`
      : n === "server_start" ? `Started ${String(i.command ?? "a server")}`
      : n === "browser" ? `Browser: ${String(i.action ?? "")} ${String(i.url ?? "").replace(/^https?:\/\//, "").slice(0, 40)}`
      : /web_search|WebSearch/.test(n) ? `Searched the web` : "";
    if (line && out[out.length - 1] !== line) out.push(line);
  }
  return out;
}

export function ResumeCard({ thread }: { thread: Thread }) {
  const [gone, setGone] = useState(false);
  const send = useStore((s) => s.send);
  const last = thread.turns[thread.turns.length - 1];
  const turn = last?.role === "assistant" ? (last as AiTurn) : undefined;
  const interrupted = Boolean(turn && thread.status !== "running" && turn.blocks.some((b) => b.k === "error" && INTERRUPTED.test(b.text)));
  const steps = useMemo(() => (turn ? stepsOf(turn) : []), [turn]);
  const ask = [...thread.turns].reverse().find((x) => x.role === "user");
  const resume = () => {
    setGone(true);
    const done = steps.length ? `\nAlready done before it stopped:\n${steps.slice(-12).map((s) => `- ${s}`).join("\n")}` : "";
    send(thread.id, `Zero closed while you were working on this, so your last run was cut off.${done}\n\nContinue from where you left off: check the current state of the files first, don't redo finished steps, and finish the original request${ask && ask.role === "user" ? `: "${ask.text.slice(0, 300)}"` : "."}`);
  };
  return (
    <AnimatePresence>
      {interrupted && !gone && (
        <motion.div className="resume" initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={spring}>
          <div className="resume-top">
            <span className="resume-dot" />
            <div className="resume-tx">
              <b>This run was cut off when Zero closed</b>
              <span>{steps.length ? `${steps.length} ${steps.length === 1 ? "step was" : "steps were"} done. Pick up from the next one.` : "Nothing was finished yet. Start it again from the top."}</span>
            </div>
            <button className="ib sm" title="Dismiss" onClick={() => setGone(true)}><Icon i={Cancel01Icon} size={12} /></button>
          </div>
          {steps.length > 0 && (
            <ul className="resume-steps">
              {steps.slice(-4).map((s, i) => <motion.li key={i} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.04 * i }}><Icon i={Tick02Icon} size={11} /><span className="trunc">{s}</span></motion.li>)}
              {steps.length > 4 && <li className="more">and {steps.length - 4} earlier</li>}
            </ul>
          )}
          <div className="resume-act">
            <button className="resume-go" onClick={resume}><Icon i={PlayIcon} size={12} /> Continue where it left off</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
