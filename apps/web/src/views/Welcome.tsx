import { motion } from "motion/react";
import { FolderAddIcon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Icon, Logo, LogoHero } from "../icons";
import { useStore } from "../store";
import { Orb } from "../effects";
import { AgentConnect } from "../components/AgentConnect";
import { spring } from "../ui";

/** First run in the desktop app: no demo data, just the two things Zero needs. */
export function Welcome() {
  const { addProject, agents } = useStore();
  const ready = agents.some((a) => a.installed);
  return (
    <div className="welcome">
      <div className="welcome-in">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 240, damping: 18 }}><LogoHero /></motion.div>
        <motion.h1 initial={{ opacity: 0, y: 8, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ ...spring, delay: 0.06 }}>Welcome to Zero Code</motion.h1>
        <motion.p className="welcome-sub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.14 }}>Every coding agent you already pay for, in one place. Two steps and you're in.</motion.p>

        <motion.div className="wstep" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.18 }}>
          <span className="wn">1</span>
          <div className="wbody">
            <div className="wt">Connect an agent</div>
            <div className="wd">Sign in with your Claude, ChatGPT or Google subscription, or paste an API key. You can add more later in Settings.</div>
            <AgentConnect compact only={["claude", "codex", "gemini", "opencode"]} />
          </div>
        </motion.div>

        <motion.div className="wstep" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.26 }}>
          <span className="wn">2</span>
          <div className="wbody">
            <div className="wt">Open a project folder</div>
            <div className="wd">Zero works inside a folder on your computer. Agents only read and write files there.</div>
            <button className="wfolder" onClick={addProject}>
              <span className="wf-ico"><Icon i={FolderAddIcon} size={22} /></span>
              <span><b>Choose a folder</b><span className="mi-hint">A git repository works best</span></span>
              <Icon i={ArrowRight01Icon} size={14} className="muted" />
            </button>
          </div>
        </motion.div>
        {!ready && <div className="mi-hint" style={{ textAlign: "center" }}>No agents found yet. Install one above, then sign in.</div>}
      </div>
    </div>
  );
}
