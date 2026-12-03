import { useEffect, useRef, useState } from "react";
import { gitRemote } from "../bridge2";
import { motion } from "motion/react";
import * as HI from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import type { Project } from "../store";
import { GenIcon, GEN_STYLES, type GenStyle } from "../genicon";
import { RefreshIcon, ImageUpload01Icon, GithubIcon } from "@hugeicons/core-free-icons";
import { Segmented, spring } from "../ui";

export const SYMBOLS: Record<string, IconData> = {
  code: HI.CodeIcon, terminal: HI.ComputerTerminal01Icon, globe: HI.Globe02Icon, rocket: HI.Rocket01Icon, database: HI.Database01Icon,
  cloud: HI.CloudIcon, phone: HI.SmartPhone01Icon, cart: HI.ShoppingCart01Icon, chart: HI.ChartLineData02Icon, brain: HI.BrainIcon,
  book: HI.Book02Icon, music: HI.MusicNote01Icon, camera: HI.Camera01Icon, game: HI.GameController03Icon, lock: HI.SquareLock02Icon,
  layers: HI.Layers01Icon, puzzle: HI.PuzzleIcon, leaf: HI.Leaf01Icon, flash: HI.FlashIcon, star: HI.StarIcon, pen: HI.PenTool03Icon,
  mail: HI.Mail01Icon, chat: HI.BubbleChatIcon, folder: HI.Folder01Icon,
};
/* Fluent Color icons (Microsoft, MIT): crafted full-colour app icons, bundled so they work offline. */
const FLUENT = import.meta.glob("../assets/project-icons/*.svg", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
export const FLUENT_ICONS: Record<string, string> = Object.fromEntries(Object.entries(FLUENT).map(([p, url]) => [p.split("/").pop()!.replace(/\.svg$/, ""), url]));
const PICK: [RegExp, string][] = [
  [/game|play|arcade|chess/i, "trophy"], [/shop|store|cart|commerce|market/i, "building-store"], [/bot|agent|ai|gpt|llm/i, "bot-sparkle"], [/chat|message|social|community/i, "chat"],
  [/blog|news|post|write|writing/i, "news"], [/doc|book|wiki|learn|study|school|english|essay/i, "book-open"], [/design|ui|brand|art|portfolio/i, "design-ideas"], [/data|analytic|dashboard|chart|metric/i, "data-trending"],
  [/finance|money|bank|budget|invoice|pay/i, "savings"], [/api|server|backend|db|database/i, "database"], [/cloud|deploy|infra/i, "cloud"], [/mobile|ios|android|app/i, "phone-laptop"],
  [/web|site|landing|page/i, "globe"], [/photo|image|camera/i, "camera"], [/video|film|stream/i, "video"], [/music|audio|podcast|sound/i, "headphones"], [/food|recipe|restaurant|cafe|coffee/i, "food"],
  [/travel|trip|beach/i, "beach"], [/home|house/i, "home"], [/mail|email|newsletter/i, "mail"], [/calendar|schedule|plan/i, "calendar"], [/space|planet|star/i, "planet"], [/health|fit|sport|gym/i, "sport"],
  [/security|auth|lock/i, "shield-checkmark"], [/tool|util|cli/i, "toolbox"], [/pet|dog|cat/i, "paw"], [/science|chem|bio/i, "molecule"],
];
/** A fitting icon for a project from its name, else a stable pick. */
export function defaultIcon(name: string) {
  const hit = PICK.find(([re]) => re.test(name))?.[1];
  if (hit && FLUENT_ICONS[hit]) return hit;
  const keys = ["code", "globe", "laptop", "lightbulb", "puzzle-piece", "board", "apps", "notebook", "briefcase", "star", "gauge", "code-block"].filter((k) => FLUENT_ICONS[k]);
  const h = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return keys[h % keys.length] ?? "code";
}

export const PROJECT_COLORS = ["#1f6bff", "#5b5bf0", "#8b5cf6", "#e5488f", "#ef4444", "#f2711c", "#eab308", "#138a4a", "#0b6e99", "#6b6f76", "#0d0d0f"];

export function ProjectGlyph({ icon, name, color, size }: { icon?: string; name: string; color?: string; size: number }) {
  if (icon?.startsWith("img:")) return <img className="pimg" src={icon.slice(4)} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: size * 0.28 }} draggable={false} />;
  if (!icon || icon.startsWith("gen:") || icon.startsWith("fc:") || !/^(hi:|[A-Za-zØ]$)/.test(icon)) {
    const key = icon?.startsWith("fc:") && FLUENT_ICONS[icon.slice(3)] ? icon.slice(3) : defaultIcon(name);
    return <span className="pfluent" style={{ width: size, height: size, borderRadius: size * 0.28 }}><img src={FLUENT_ICONS[key]} alt="" width={size * 0.72} height={size * 0.72} draggable={false} /></span>;
  }
  if (icon?.startsWith("hi:") && SYMBOLS[icon.slice(3)]) return <span className="pmark" style={{ width: size, height: size, borderRadius: size * 0.3, background: color }}><Icon i={SYMBOLS[icon.slice(3)]} size={size * 0.58} stroke={1.8} /></span>;
  const letter = !icon || /^[A-Za-zØ]$/.test(icon);
  return <span className="pmark" style={{ width: size, height: size, borderRadius: size * 0.3, background: letter ? color : "var(--sunk)", fontSize: size * (letter ? 0.5 : 0.6) }}>{icon ?? name[0].toUpperCase()}</span>;
}

export function IconPicker({ p, onChange }: { p: Project; onChange: (x: Partial<Project>) => void }) {
  const [tab, setTab] = useState<"gen" | "image" | "symbol" | "letter">(p.icon?.startsWith("img:") ? "image" : p.icon?.startsWith("hi:") ? "symbol" : p.icon && /^[A-Za-zØ]$/.test(p.icon) ? "letter" : "gen");
  const [gh, setGh] = useState<{ owner: string; repo: string } | null>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const parse = (u?: string | null) => { const m = u?.match(/github\.com[/:]([^/]+)\/([^/.]+)/); return m ? { owner: m[1], repo: m[2] } : null; };
    const direct = parse(p.remote);
    if (direct) { setGh(direct); return; }
    gitRemote(p.path).then((r) => setGh(parse(r.web ?? r.url))).catch(() => setGh(null));
  }, [p.path, p.remote]);
  const upload = (f?: File) => {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = 160;
      const ctx = c.getContext("2d")!; const s0 = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s0) / 2, (img.height - s0) / 2, s0, s0, 0, 0, 160, 160);
      onChange({ icon: "img:" + c.toDataURL("image/png") });
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  };
  const [batch, setBatch] = useState(0);
  const gens = GEN_STYLES.flatMap((st) => [0, 1].map((k) => `gen:${p.name}-${batch}-${k}:${st}`));
  return (
    <div className="ipick">
      <div className="ipick-top">
        <motion.span key={(p.icon ?? "") + p.color} initial={{ scale: 0.8, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={spring}><ProjectGlyph icon={p.icon} name={p.name} color={p.color} size={40} /></motion.span>
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600 }} className="trunc">{p.name}</div><div className="mi-hint">Icon and colour</div></div>
      </div>
      <Segmented id="ipick-tab" value={tab} onChange={setTab} options={[{ value: "gen", label: "Icons" }, { value: "image", label: "Image" }, { value: "symbol", label: "Symbol" }, { value: "letter", label: "Letter" }]} />
      {tab === "image" && (
        <div className="ipick-img">
          <input ref={fileIn} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
          <button className="ipick-drop" onClick={() => fileIn.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files[0]); }}>
            <Icon i={ImageUpload01Icon} size={20} /><span><b>Upload an image</b><span className="mi-hint">PNG, JPG or SVG · drop it here</span></span>
          </button>
          {gh ? (
            <div className="ipick-gh">
              <div className="mi-hint"><Icon i={GithubIcon} size={12} /> From {gh.owner}/{gh.repo}</div>
              <div className="ipick-gh-row">
                {[`https://github.com/${gh.owner}.png?size=160`, `https://opengraph.githubassets.com/1/${gh.owner}/${gh.repo}`].map((u, i) => (
                  <button key={u} className={`gh-opt ${p.icon === "img:" + u ? "on" : ""}`} onClick={() => onChange({ icon: "img:" + u })}>
                    <img src={u} alt="" className={i ? "wide" : ""} /><span>{i ? "Repo card" : "Owner avatar"}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : <div className="mi-hint">Connect this folder to a GitHub remote to use its image.</div>}
        </div>
      )}
      <div className="ipick-grid" style={{ display: tab === "image" ? "none" : undefined }}>
        {tab === "symbol" && Object.entries(SYMBOLS).map(([k, ic]) => <button key={k} className={p.icon === "hi:" + k ? "on" : ""} onClick={() => onChange({ icon: "hi:" + k })} title={k}><Icon i={ic} size={17} /></button>)}
        {tab === "gen" && Object.keys(FLUENT_ICONS).map((k) => <button key={k} className={`gen fc ${(p.icon ?? "fc:" + defaultIcon(p.name)) === "fc:" + k ? "on" : ""}`} title={k.replace(/-/g, " ")} onClick={() => onChange({ icon: "fc:" + k })}><img src={FLUENT_ICONS[k]} alt="" width={26} height={26} /></button>)}
        {false && gens.map((g) => <button key={g} className={`gen ${p.icon === g ? "on" : ""}`} onClick={() => onChange({ icon: g })}><ProjectGlyph icon={g} name={p.name} color={p.color} size={26} /></button>)}
        {false && <button className="gen-shuffle" onClick={() => setBatch((b) => b + 1)} title="Shuffle"><Icon i={RefreshIcon} size={15} /></button>}
        {tab === "letter" && [p.name[0].toUpperCase(), ..."ABCDEFGHIJKLMNOPQRSTUVW".split("").filter((l) => l !== p.name[0].toUpperCase()).slice(0, 23)].map((l) => <button key={l} className={p.icon === l ? "on" : ""} onClick={() => onChange({ icon: l })}>{l}</button>)}
      </div>
      <div className="ipick-colors">{PROJECT_COLORS.map((c) => <button key={c} className={`swatch ${p.color === c ? "on" : ""}`} style={{ background: c }} onClick={() => onChange({ color: c })} />)}</div>
    </div>
  );
}
