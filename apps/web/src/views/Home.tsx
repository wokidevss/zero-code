import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CodeIcon, Search02Icon, File02Icon, Image01Icon, Table02Icon, FolderAddIcon, ArrowRight01Icon,
} from "@hugeicons/core-free-icons";
import { Icon, Logo, LogoHero } from "../icons";
import { Brand } from "../brand";
import { useCoarse, useStore, modelOf } from "../store";
import { Composer } from "../components/Composer";
import { ProjectBar } from "../components/ProjectBar";
import { Orb, spring } from "../effects";

type Mode = "code" | "research" | "doc" | "sheet" | "image";
type Card = { t: string; d: string; prompt: string; shape: "folder" | "paper" | "sticky" | "term" | "grid" | "ticket"; w: number; h: number; x: number; r: number; tint: string };

const SETS: Record<Mode, Card[]> = {
  code: [
    { t: "Orchestrate a feature", d: "Plan, then 3 agents", prompt: "/orchestrate Add a command palette with fuzzy search across threads and files", shape: "folder", w: 150, h: 112, x: -250, r: -7, tint: "#dbe7ff" },
    { t: "Fix the failing test", d: "Reproduce → patch → rerun", prompt: "Find the failing test in CI, reproduce it locally, fix the root cause and re-run the suite", shape: "term", w: 140, h: 128, x: -105, r: -2, tint: "#1d1d21" },
    { t: "Review my diff", d: "Bugs only, ranked", prompt: "/review Review the uncommitted changes for real bugs, most severe first", shape: "paper", w: 126, h: 142, x: 28, r: 3, tint: "#ffffff" },
    { t: "Ship a preview", d: "Build, deploy, link", prompt: "/deploy Build the app and deploy a preview, then open it", shape: "ticket", w: 150, h: 96, x: 160, r: 6, tint: "#ffe9d6" },
  ],
  research: [
    { t: "Compare agent IDEs", d: "T3 Code, Zed, Cursor", prompt: "Compare T3 Code, Zed and Cursor for multi-agent workflows in 2026", shape: "paper", w: 136, h: 140, x: -220, r: -6, tint: "#ffffff" },
    { t: "Pricing & limits", d: "Claude, Codex, Gemini", prompt: "Current plan limits for Claude Code, Codex and Gemini CLI subscriptions", shape: "grid", w: 150, h: 118, x: -70, r: 2, tint: "#eef7ee" },
    { t: "Best practice", d: "Electron security", prompt: "Electron security best practices for apps that run local CLIs", shape: "sticky", w: 118, h: 118, x: 80, r: -3, tint: "#fff3b0" },
    { t: "Library pick", d: "Editor components", prompt: "CodeMirror 6 vs Monaco for an Electron IDE in 2026", shape: "folder", w: 140, h: 104, x: 205, r: 7, tint: "#f1e6ff" },
  ],
  doc: [
    { t: "Product spec", d: "Goals, scope, risks", prompt: "A one-page product spec for multi-tab agent threads", shape: "paper", w: 132, h: 146, x: -200, r: -5, tint: "#ffffff" },
    { t: "Release notes", d: "From recent commits", prompt: "Release notes for the latest Zero Code build", shape: "ticket", w: 150, h: 96, x: -50, r: 3, tint: "#dbe7ff" },
    { t: "README", d: "Install, run, contribute", prompt: "A clear README for this repository", shape: "folder", w: 144, h: 110, x: 100, r: -2, tint: "#ffe9d6" },
  ],
  sheet: [
    { t: "Pipeline tracker", d: "Deals, owners, stages", prompt: "Our top 12 open Q4 deals: account, region, owner, deal size, stage and expected close date", shape: "grid", w: 156, h: 116, x: -210, r: -6, tint: "#e8f5ea" },
    { t: "Budget", d: "Monthly, by category", prompt: "A monthly budget for a 4-person startup by category with totals", shape: "ticket", w: 148, h: 96, x: -60, r: 3, tint: "#fff1d6" },
    { t: "Launch checklist", d: "Owner, due, status", prompt: "A product launch checklist with owner, due date and status", shape: "paper", w: 130, h: 140, x: 90, r: -2, tint: "#ffffff" },
  ],
  image: [
    { t: "App icon", d: "Slashed zero, flat", prompt: "Generate an app icon: a slashed zero, flat, ink on white with one blue stroke", shape: "sticky", w: 120, h: 120, x: -180, r: -6, tint: "#e6f0ff" },
    { t: "Hero image", d: "Calm, abstract", prompt: "Generate a calm abstract hero image in soft blue and grey", shape: "grid", w: 152, h: 112, x: -30, r: 2, tint: "#f4f4f6" },
    { t: "Launch video", d: "10s product teaser", prompt: "Generate a 10 second launch video teaser for Zero Code", shape: "term", w: 140, h: 120, x: 120, r: 6, tint: "#1d1d21" },
  ],
};

function HangingCard({ c, i, onPick }: { c: Card; i: number; onPick: (c: Card) => void }) {
  const dark = c.shape === "term";
  return (
    <motion.button
      className={`hang ${c.shape}`}
      style={{ width: c.w, height: c.h, ["--tint" as string]: c.tint, left: `calc(50% + ${c.x}px)`, color: dark ? "#ededef" : "#17171a" }}
      initial={{ y: 80, rotate: c.r * 2, opacity: 0 }}
      animate={{ y: 0, rotate: c.r, opacity: 1 }}
      exit={{ y: 90, opacity: 0, transition: { duration: 0.18 } }}
      whileHover={{ y: -22, rotate: 0, scale: 1.04, zIndex: 3, transition: spring }}
      whileTap={{ scale: 0.97 }}
      transition={{ ...spring, delay: 0.04 * i }}
      onClick={() => onPick(c)}
    >
      {c.shape === "folder" && <span className="tabby" />}
      <span className="hc-in">
        <span className="hc-t">{c.t}</span>
        <span className="hc-d">{c.d}</span>
        {c.shape === "term" && <span className="hc-term">$ pnpm test<br /><span style={{ color: "#46c787" }}>✓</span> 41 passed</span>}
        {c.shape === "paper" && <span className="hc-lines"><i /><i /><i /><i style={{ width: "60%" }} /></span>}
      </span>
    </motion.button>
  );
}

export function Home({ start }: { start?: string }) {
  const { projects, projectId, model, newThread, newDoc, newResearch, addProject, threads, open, set } = useCoarse();
  const [mode, setMode] = useState<Mode>(start === "research" ? "research" : "code");
  const [text, setText] = useState("");
  const [flying, setFlying] = useState<string | null>(null);
  const p = projects.find((x) => x.id === projectId) ?? projects[0];
  const m = modelOf(model);
  useEffect(() => { if (start === "research") setMode("research"); }, [start]);

  const submit = (t: string, files: Parameters<typeof newThread>[1]) => {
    if (mode === "research") newResearch(t);
    else if (mode === "doc") newDoc(t);
    else if (mode === "sheet") useStore.getState().newSheet().then((path) => useStore.getState().fillSheet(path, t));
    else newThread(mode === "image" && !/generate/i.test(t) ? `Generate ${t}` : t, files);
  };
  const pick = (c: Card) => { setFlying(c.t); setTimeout(() => { setText(c.prompt); setFlying(null); }, 260); };
  const recent = Object.values(threads).sort((a, b) => b.updated - a.updated).slice(0, 5);
  const hour = new Date().getHours();
  const MODES: [Mode, string, Parameters<typeof Icon>[0]["i"]][] = [["code", "Code", CodeIcon], ["research", "Research", Search02Icon], ["doc", "Write", File02Icon], ["sheet", "Sheet", Table02Icon], ["image", "Create", Image01Icon]];

  return (
    <div className="home">
      <div className="home-in">
        <div className="home-top">
          <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}><LogoHero /></motion.div>
          <motion.h1 initial={{ opacity: 0, y: 8, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ ...spring, delay: 0.05 }}>
            What are we building?
          </motion.h1>

        </div>

        <div className="hang-stage">
          <div className="hang-rail">
            <AnimatePresence mode="popLayout">
              {SETS[mode].filter((c) => c.t !== flying).map((c, i) => <HangingCard key={mode + c.t} c={c} i={i} onPick={pick} />)}
            </AnimatePresence>
          </div>
          <div className="hang-composer">
            <Composer autoFocus run="idle" value={text} onValue={setText} onSend={submit}
              footer={<ProjectBar />} placeholder={mode === "research" ? "What should Zero research? It searches many sources at once…" : mode === "doc" ? "Describe the document to write…" : mode === "sheet" ? "Describe the spreadsheet; Zero creates and fills it…" : mode === "image" ? "Describe an image or video to generate…" : "Ask Zero to build, fix, review or deploy…"} />
          </div>
        </div>

        <div className="modes">
          {MODES.map(([k, l, ic]) => (
            <button key={k} className={`mode-pill ${mode === k ? "on" : ""}`} onClick={() => setMode(k)}>
              {mode === k && <motion.span layoutId="mode-on" className="mode-on" transition={spring} />}
              <Icon i={ic} size={14} /><span>{l}</span>
            </button>
          ))}
        </div>

        <div className="home-sec">
          <div className="h">Projects<button onClick={addProject}>Open folder</button></div>
          <div className="pgrid">
            {projects.slice(0, 5).map((x, i) => (
              <motion.button key={x.id} className={`pcard ${x.id === projectId ? "on" : ""}`} onClick={() => set({ projectId: x.id })}
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.1 + i * 0.04 }}>
                <span className="pt"><span className="pmark sm" style={{ background: x.color }}>{x.name[0].toUpperCase()}</span>{x.name}</span>
                <span className="pd trunc">{x.path}</span>
              </motion.button>
            ))}
            <button className="pcard add" onClick={addProject}><Icon i={FolderAddIcon} size={18} /><span style={{ fontSize: "0.86rem" }}>Open folder</span></button>
          </div>
        </div>

        <div className="home-sec">
          <div className="h">Recent</div>
          <div className="rlist">
            {recent.map((t) => (
              <button key={t.id} className="rrow" onClick={() => open({ kind: "thread", ref: t.id })}>
                <Brand id={modelOf(t.model).brand} size={14} /><span className="trunc">{t.title}</span>
                <span className="tm">{projects.find((x) => x.id === t.projectId)?.name}</span>
                <Icon i={ArrowRight01Icon} size={12} className="muted" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
