/* The agent on the user's computer, live: its view of the screen with its own cursor, what it is doing right
   now, and every step so far. Frames come from the desktop app while an agent uses the computer tool. */
import { AnimatePresence, motion } from "motion/react";
import { create } from "zustand";
import { StopIcon, ComputerIcon, Cursor01Icon, KeyboardIcon, ViewIcon, AppWindowIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { useStore } from "../store";
import { Shimmer } from "../effects";
import { spring } from "../ui";
import { LiveScreen, type Cursor } from "./ComputerView";
import { ZeroComputerPanel } from "./Bots";

type Step = { intent: string; action?: string; at: number };
type Live = { own?: boolean; runId: string; threadId?: string; image?: string; cursor?: Cursor; intent?: string; steps: Step[]; active: boolean; at: number };
export const useAgentComputer = create<{ live: Live | null }>(() => ({ live: null }));

/** Called for every frame the desktop app sends. */
export function onComputerFrame(p: { own?: boolean; runId: string; image?: string; cursor?: Cursor; intent?: string; action?: string; done?: boolean; at?: number }, threadId?: string) {
  const cur = useAgentComputer.getState().live;
  const same = cur && cur.runId === p.runId;
  const steps = same ? cur.steps : [];
  const next: Live = {
    own: p.own ?? (same ? cur.own : undefined), runId: p.runId, threadId: threadId ?? cur?.threadId, image: p.image ?? (same ? cur.image : undefined), cursor: p.cursor ?? (same ? cur.cursor : undefined),
    intent: p.intent ?? (same ? cur.intent : undefined), active: !p.done, at: p.at ?? Date.now(),
    steps: p.intent && p.action && steps[steps.length - 1]?.intent !== p.intent ? [...steps, { intent: p.intent, action: p.action, at: p.at ?? Date.now() }].slice(-40) : steps,
  };
  useAgentComputer.setState({ live: next });
}

const ICON: Record<string, IconData> = { press: Cursor01Icon, click: Cursor01Icon, double_click: Cursor01Icon, right_click: Cursor01Icon, fill: KeyboardIcon, type: KeyboardIcon, key: KeyboardIcon, screenshot: ViewIcon, window_screenshot: ViewIcon, ui: ViewIcon, launch: AppWindowIcon, focus: AppWindowIcon, apps: Search01Icon, windows: Search01Icon };
const ago = (t: number) => { const s = Math.round((Date.now() - t) / 1000); return s < 5 ? "now" : s < 60 ? `${s}s` : `${Math.round(s / 60)}m`; };

export function AgentComputer() {
  const live = useAgentComputer((s) => s.live);
  const thread = useStore((s) => (live?.threadId ? s.threads[live.threadId] : undefined));
  if (!live) return (
    <div className="acv-empty">
      <LiveScreen className="acv-empty-screen" />
      <b>Your computer, when an agent uses it</b>
      <span>Ask for something on your desktop (“open my Work Chrome and check Outlook”). You'll watch here: its view of your screen, its cursor, and each step. It uses apps' own controls where it can, so your mouse stays yours.</span>
    </div>
  );
  const running = live.active && thread?.status === "running";
  if (live.own && thread) return <ZeroComputerPanel thread={thread} />;
  const src = live.image ? `data:image/jpeg;base64,${live.image}` : undefined;
  return (
    <div className="acv">
      <div className="acv-head">
        <span className={`acv-state ${running ? "on" : ""}`}><Icon i={ComputerIcon} size={14} /></span>
        <div className="acv-now">
          <span className="acv-label">{running ? (live.own ? "Zero's computer" : "Using your apps") : "Last session"}</span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.b key={live.intent} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
              {running ? <Shimmer>{live.intent ?? "Working"}</Shimmer> : live.intent ?? "Done"}
            </motion.b>
          </AnimatePresence>
        </div>
        {running && live.threadId && <button className="acv-stop" onClick={() => useStore.getState().stop(live.threadId!)}><Icon i={StopIcon} size={11} /> Stop</button>}
      </div>
      <LiveScreen src={src} cursor={running ? live.cursor : undefined} working={running} className="acv-screen" />
      <ol className="acv-steps">
        {[...live.steps].reverse().map((s, i) => (
          <motion.li key={s.at + s.intent} className={i === 0 && running ? "cur" : ""} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={spring}>
            <span className="acv-step-ic"><Icon i={ICON[s.action ?? ""] ?? Cursor01Icon} size={12} /></span>
            <span className="trunc">{i === 0 && running ? <Shimmer>{s.intent}</Shimmer> : s.intent}</span>
            <span className="acv-t">{ago(s.at)}</span>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
