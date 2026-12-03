/* The motion vocabulary. Every "an agent is doing something here" moment uses one of these. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import type { Effort } from "./data";
import { EFFORTS } from "./data";
import { useStore as useZ } from "./store";

export const spring = { type: "spring", stiffness: 520, damping: 38, mass: 0.8 } as const;
export const soft = { type: "spring", stiffness: 300, damping: 30 } as const;

/** Grey text with a light sweeping through it — for in-progress status lines. */
export function Shimmer({ children, on = true }: { children: ReactNode; on?: boolean }) {
  return <span className={on ? "shimmer" : ""}>{children}</span>;
}

/** Streams text word by word; each word resolves from a light blur. */
export function WordStream({ text, start = true, wpm = 900, onDone }: { text: string; start?: boolean; wpm?: number; onDone?: () => void }) {
  const words = text.split(/(\s+)/);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!start) return;
    if (n >= words.length) { onDone?.(); return; }
    const t = setTimeout(() => setN((x) => x + 2), 60000 / wpm);
    return () => clearTimeout(t);
  }, [n, start, words.length, wpm, onDone]);
  return (
    <>
      {words.slice(0, n).map((w, i) => (/\s/.test(w) ? w : <span key={i} className="w">{w}</span>))}
      {start && n < words.length && <span className="caret" />}
    </>
  );
}

/** The spectrum wave from the reference: rises bottom→top across its parent. Remount (key) to replay. */
export function Wave() {
  return <div className="wave"><div className="band" /></div>;
}

/** Full-window Apple-Intelligence edge glow, for computer use. */
export function EdgeGlow({ on, label, onStop }: { on: boolean; label: string; onStop: () => void }) {
  return (
    <>
      <div className={`edge-glow ${on ? "on" : ""}`} />
      {on && (
        <div className="edge-pill">
          <span className="shimmer" style={{ ["--ink" as string]: "var(--on-ink)", ["--ink-3" as string]: "color-mix(in srgb, var(--on-ink) 55%, transparent)" }}>{label}</span>
          <button onClick={onStop}>Stop</button>
        </div>
      )}
    </>
  );
}

export function Orb({ children }: { children?: ReactNode }) {
  return (
    <div className="orb">
      <span className="bloom" />
      <span className="core">{children}</span>
    </div>
  );
}

/** Cursor-tracked spotlight on hover. */
export function useSpot<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const m = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", e.clientX - r.left + "px");
      el.style.setProperty("--my", e.clientY - r.top + "px");
    };
    el.addEventListener("mousemove", m);
    return () => el.removeEventListener("mousemove", m);
  }, []);
  return ref;
}

/** Progress ring with tabular counter; morphs into a check at 100. */
export function Ring({ pct }: { pct: number }) {
  const r = 11, c = 2 * Math.PI * r;
  const done = pct >= 100;
  return (
    <span className={`ring ${done ? "done" : ""}`}>
      <svg viewBox="0 0 28 28" width="28" height="28">
        <circle className="tr" cx="14" cy="14" r={r} />
        <circle className="pg" cx="14" cy="14" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(pct, 100) / 100)} />
      </svg>
      {done ? (
        <span className="ck"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.2 5 8.5l4.5-5" /></svg></span>
      ) : (
        <span className="num">{Math.round(pct)}</span>
      )}
    </span>
  );
}

/** Reasoning effort as a small text tag. */
export function EffortBars({ effort }: { effort: Effort; size?: number }) {
  return <span className={`eff-tag e${EFFORTS.indexOf(effort)}`}>{effort === "Medium" ? "Med" : effort}</span>;
}

/** Segmented control with a spring-sliding thumb. */
export function Seg<T extends string>({ value, options, onChange, id, render }: { value: T; options: readonly T[]; onChange: (v: T) => void; id: string; render?: (v: T) => ReactNode }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o} className={o === value ? "on" : ""} onClick={() => onChange(o)}>
          {o === value && <motion.span layoutId={id} className="thumb" transition={spring} />}
          {render ? render(o) : o}
        </button>
      ))}
    </div>
  );
}

/** Height-animated disclosure. */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }} style={{ overflow: "hidden" }}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Popover that springs from its anchor side. */
export function Pop({ open, children, className = "", style, origin = "bottom right" }: { open: boolean; children: ReactNode; className?: string; style?: React.CSSProperties; origin?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`pop ${className}`}
          style={{ ...style, transformOrigin: origin }}
          initial={{ opacity: 0, scale: 0.95, y: 6, filter: "blur(4px)" }}
          animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, scale: 0.97, y: 4, filter: "blur(2px)", transition: { duration: 0.12 } }}
          transition={spring}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function useTicker(max: number, ms: number, run = true) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run || n >= max) return;
    const t = setTimeout(() => setN((x) => x + 1), ms);
    return () => clearTimeout(t);
  }, [n, max, ms, run]);
  return n;
}

export function useClickAway(cb: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) cb(); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [cb]);
  return ref;
}

/* ---------------- web references ---------------- */

const COLORS = ["#1f6bff", "#8b5cf6", "#e5488f", "#f2711c", "#138a4a", "#0b6e99", "#6b6f76"];
const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

/** Site icon from DuckDuckGo's icon service, with a lettered fallback. */
export function Favicon({ host, size = 16 }: { host: string; size?: number }) {
  const [bad, setBad] = useState(false);
  const c = COLORS[[...host].reduce((a, ch) => a + ch.charCodeAt(0), 0) % COLORS.length];
  if (bad || !host) return <span className="fav-l" style={{ width: size, height: size, background: c, fontSize: size * 0.55 }}>{(host[0] || "?").toUpperCase()}</span>;
  return <img className="fav-i" src={`https://icons.duckduckgo.com/ip3/${host}.ico`} width={size} height={size} alt="" onError={() => setBad(true)} />;
}

/** Inline citation: favicon chip; hover shows title, snippet and link. */
export function Cite({ n, url }: { n: string; url: string }) {
  const meta = useZ((s) => s.citations[url]);
  const [open, setOpen] = useState(false);
  const t = useRef<number>(0);
  const host = meta?.host ?? hostOf(url);
  const show = () => { clearTimeout(t.current); t.current = window.setTimeout(() => setOpen(true), 120); };
  const hide = () => { clearTimeout(t.current); t.current = window.setTimeout(() => setOpen(false), 160); };
  return (
    <span className="cite" onMouseEnter={show} onMouseLeave={hide}>
      <a href={url} target="_blank" rel="noreferrer" className="cite-chip"><Favicon host={host} size={13} /><span>{host.split(".").slice(-2, -1)[0] || n}</span></a>
      <AnimatePresence>
        {open && (
          <motion.span className="cite-pop" initial={{ opacity: 0, y: 4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 2 }} transition={spring}>
            <span className="h"><Favicon host={host} size={14} /> {host}</span>
            <span className="t">{meta?.title ?? url}</span>
            {meta?.snippet && <span className="s">{meta.snippet}</span>}
            <a href={url} target="_blank" rel="noreferrer" className="u">{url.replace(/^https?:\/\//, "").slice(0, 60)}</a>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/** Replays the spectrum wave over its parent every time `key` is bumped in the store. */
export function WaveOn({ k }: { k: string }) {
  const n = useZ((s) => s.waves[k] ?? 0);
  return n ? <Wave key={n} /> : null;
}

/* ---------------- markdown (GitHub-flavoured, streaming-safe, no dependencies) ---------------- */
const isFilePath = (u: string) => /^([a-zA-Z]:[\\/]|\/(Users|home|tmp|var|opt|mnt)\/|~\/|file:\/\/)/.test(u);
// Agents often URL-encode spaces in file links (%20); decode so the real path opens.
const plainPath = (u: string) => { const p = u.replace(/^file:\/\/\/?/, ""); try { return decodeURIComponent(p); } catch { return p; } };
const fileName = (u: string) => plainPath(u).split(/[\\/]/).pop() ?? u;
const openPath = (path: string) => window.dispatchEvent(new CustomEvent("zero:open-path", { detail: { path: plainPath(path), name: fileName(path) } }));

function FileLink({ path, label }: { path: string; label: string }) {
  const name = fileName(path);
  return (
    <button type="button" className="md-file" title={path} onClick={() => openPath(path)}>
      <span className="md-file-ico">{name.split(".").pop()?.slice(0, 4).toUpperCase()}</span>
      <span className="trunc">{label && label !== path ? label : name}</span>
    </button>
  );
}

export function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="md-code">
      <div className="md-code-h">
        <span>{lang || "text"}</span>
        <button type="button" onClick={() => { void navigator.clipboard?.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1400); }}>{copied ? "Copied" : "Copy"}</button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

const INLINE = new RegExp([
  /(!\[([^\]]*)\]\(([^)\s]+)\))/.source,                    // 1 image: 2 alt, 3 src
  /(\[([^\]]+)\]\(<?((?:[^()>]|\([^()]*\))+?)>?\))/.source,  // 4 link: 5 text, 6 href (one level of balanced parens)
  /(`[^`]+`)/.source,                                       // 7 code
  /(\*\*\*[^*]+\*\*\*)/.source,                             // 8 bold italic
  /(\*\*[^*]+\*\*|__[^_]+__)/.source,                       // 9 bold
  /(\*[^*\s][^*]*\*|(?<![\w])_[^_\s][^_]*_(?![\w]))/.source, // 10 italic
  /(~~[^~]+~~)/.source,                                     // 11 strike
  /(==[^=]+==)/.source,                                     // 12 highlight
  /(<(kbd|mark|u|sub|sup)>([^<]+)<\/(?:kbd|mark|u|sub|sup)>)/.source, // 13 tag, 14 name, 15 text
  /((?<!\()https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/.source, // 16 bare url
].join("|"), "g");

function inline(text: string, key: number | string = 0): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0, m: RegExpExecArray | null, i = 0;
  const k = () => `${key}-${i++}`;
  // A fresh regex per call: nested formatting recurses, and a shared /g regex would lose its place.
  const re = new RegExp(INLINE.source, "g");
  while ((m = re.exec(text))) {
    if (m[0] === "") { re.lastIndex++; continue; }
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<img key={k()} className="md-img" src={m[3]} alt={m[2]} loading="lazy" />);
    else if (m[4]) {
      const href = m[6].trim();
      const site = /^https?:/.test(href) ? hostOf(href).replace(/^www\./, "").split(".")[0].toLowerCase() : "";
      if (/^https?:/.test(href) && (/^\[?\d+\]?$/.test(m[5]) || /^(source|link|ref)$/i.test(m[5].trim()) || (site.length > 2 && m[5].toLowerCase().replace(/[^a-z0-9]/g, "").includes(site) && m[5].length <= 40))) out.push(<Cite key={k()} n={m[5]} url={href} />);
      else if (href.startsWith("entity:")) out.push(<EntityLink key={k()} name={m[5].replace(/[*_`]/g, "")} label={inline(m[5], k())} />);
      else if (isFilePath(href)) out.push(<FileLink key={k()} path={href} label={m[5]} />);
      else out.push(<a key={k()} href={href} target="_blank" rel="noreferrer">{inline(m[5], k())}</a>);
    }
    else if (m[7]) out.push(<code key={k()}>{m[7].slice(1, -1)}</code>);
    else if (m[8]) out.push(<strong key={k()}><em>{inline(m[8].slice(3, -3), k())}</em></strong>);
    else if (m[9]) out.push(<strong key={k()}>{inline(m[9].slice(2, -2), k())}</strong>);
    else if (m[10]) out.push(<em key={k()}>{inline(m[10].slice(1, -1), k())}</em>);
    else if (m[11]) out.push(<del key={k()}>{inline(m[11].slice(2, -2), k())}</del>);
    else if (m[12]) out.push(<mark key={k()}>{inline(m[12].slice(2, -2), k())}</mark>);
    else if (m[13]) { const T = m[14] as "kbd"; out.push(<T key={k()}>{m[15]}</T>); }
    else if (m[16]) out.push(isFilePath(m[16]) ? <FileLink key={k()} path={m[16]} label="" /> : <a key={k()} href={m[16]} target="_blank" rel="noreferrer">{m[16].replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const CALLOUT: Record<string, string> = { NOTE: "Note", TIP: "Tip", IMPORTANT: "Important", WARNING: "Warning", CAUTION: "Caution" };
const splitRow = (r: string) => r.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
const isTableSep = (l?: string) => Boolean(l && l.includes("-") && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l));
const isBlockStart = (l: string, next?: string) => /^(#{1,6}\s|```|~~~|>|\s*([-*+]|\d+[.)])\s|\s*(-{3,}|\*{3,}|_{3,})\s*$)/.test(l) || (l.includes("|") && isTableSep(next));

/** Nested lists from indentation, with task-list checkboxes and ordered starts. */
function renderList(lines: string[], key: string): ReactNode {
  type Item = { text: string; kids: string[] };
  const base = (lines[0].match(LIST)?.[1].length) ?? 0;
  const first = lines[0].match(LIST)!;
  const ordered = /\d/.test(first[2]);
  const items: Item[] = [];
  for (const l of lines) {
    const m = l.match(LIST);
    if (m && m[1].length <= base) items.push({ text: m[3], kids: [] });
    else if (items.length) items[items.length - 1].kids.push(l);
  }
  const L = ordered ? "ol" : "ul";
  const task = items.some((it) => /^\[[ xX]\]\s/.test(it.text));
  return (
    <L key={key} className={task ? "md-tasks" : undefined} start={ordered ? Number(first[2].replace(/\D/g, "")) || 1 : undefined}>
      {items.map((it, j) => {
        const t = it.text.match(/^\[([ xX])\]\s+(.*)$/);
        const kidList = it.kids.filter((x) => x.trim());
        return (
          <li key={j} className={t ? `task ${t[1] !== " " ? "done" : ""}` : undefined}>
            {t && <span className="md-check" aria-checked={t[1] !== " "} role="checkbox">{t[1] !== " " && <svg viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.6l4.6-5" /></svg>}</span>}
            <span>{inline(t ? t[2] : it.text, `${key}-${j}`)}</span>
            {kidList.length > 0 && LIST.test(kidList[0]) && renderList(kidList, `${key}-${j}-k`)}
          </li>
        );
      })}
    </L>
  );
}

function renderBlocks(lines: string[], keyBase: string): ReactNode[] {
  const blocks: ReactNode[] = [];
  let i = 0, k = 0;
  const key = () => `${keyBase}-${k++}`;
  while (i < lines.length) {
    const l = lines[i];
    const fence = l.match(/^(```|~~~)\s*([\w+#.-]*)/);
    if (fence) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith(fence[1])) code.push(lines[i++]);
      const open = i >= lines.length; // still streaming in
      i++;
      const lang = fence[2].toLowerCase();
      blocks.push(lang === "products" ? <ProductCards key={key()} code={code.join("\n")} streaming={open} />
        : lang === "images" ? <ImageGallery key={key()} code={code.join("\n")} streaming={open} />
        : <CodeBlock key={key()} lang={fence[2]} code={code.join("\n")} />);
      continue;
    }
    const h = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) { const T = (`h${Math.min(6, h[1].length)}`) as "h1"; blocks.push(<T key={key()}>{inline(h[2], k)}</T>); i++; continue; }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) { blocks.push(<hr key={key()} />); i++; continue; }
    if (l.includes("|") && isTableSep(lines[i + 1])) {
      const head = splitRow(l);
      const align = splitRow(lines[i + 1]).map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : "left") as "left");
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(splitRow(lines[i++]));
      blocks.push(
        <div key={key()} className="md-table"><table>
          <thead><tr>{head.map((c, j) => <th key={j} style={{ textAlign: align[j] }}>{inline(c, `${k}-h${j}`)}</th>)}</tr></thead>
          <tbody>{rows.map((r, ri) => <tr key={ri}>{head.map((_, j) => <td key={j} style={{ textAlign: align[j] }}>{inline(r[j] ?? "", `${k}-${ri}-${j}`)}</td>)}</tr>)}</tbody>
        </table></div>,
      );
      continue;
    }
    if (LIST.test(l)) {
      const chunk: string[] = [];
      const base = l.match(LIST)![1].length;
      while (i < lines.length && (LIST.test(lines[i]) || (lines[i].trim() && /^\s+/.test(lines[i]) && (lines[i].match(/^\s*/)![0].length > base)) || (!lines[i].trim() && LIST.test(lines[i + 1] ?? "")))) chunk.push(lines[i++]);
      blocks.push(renderList(chunk.filter((x) => x.trim()), key()));
      continue;
    }
    if (l.startsWith(">")) {
      const q: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) q.push(lines[i++].replace(/^>\s?/, ""));
      const c = q[0]?.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
      if (c) {
        const kind = c[1].toUpperCase();
        const body = [c[2], ...q.slice(1)].filter((x, j) => j > 0 || x);
        blocks.push(<div key={key()} className={`md-callout ${kind.toLowerCase()}`}><div className="md-callout-h">{CALLOUT[kind]}</div>{renderBlocks(body, `${keyBase}-c${k}`)}</div>);
      } else blocks.push(<blockquote key={key()}>{renderBlocks(q, `${keyBase}-q${k}`)}</blockquote>);
      continue;
    }
    if (!l.trim()) { i++; continue; }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1])) para.push(lines[i++]);
    if (!para.length) { para.push(lines[i++]); }
    // A trailing double space or backslash is a hard line break; other newlines join.
    const parts: ReactNode[] = [];
    para.forEach((p, j) => { const hard = / {2,}$|\\$/.test(p); parts.push(...inline(p.replace(/( {2,}|\\)$/, ""), `${k}-${j}`)); if (j < para.length - 1) parts.push(hard ? <br key={`br${j}`} /> : " "); });
    blocks.push(<p key={key()}>{parts}</p>);
  }
  return blocks;
}

export function Markdown({ text, streaming }: { text: string; streaming?: boolean }) {
  // Drop app-specific directives some agents emit (e.g. "::browser-complete{…}"); they are not for people.
  const lines = text.split(/\r?\n/).filter((l) => !/^::[\w-]+(\{.*\})?\s*$/.test(l.trim()));
  return <div className={`md${streaming ? " streaming" : ""}`}>{renderBlocks(lines, "b")}</div>;
}


/* ---------------- rich blocks: ```products and ```images (JSON) ---------------- */
type Product = { name: string; price?: string; was?: string; image?: string; url?: string; store?: string; rating?: number; reviews?: number; note?: string; badge?: string };
type Img = { url: string; caption?: string; source?: string; link?: string };
const tryJson = <T,>(s: string): T | null => { try { return JSON.parse(s) as T; } catch { return null; } };
const hostName = (u?: string) => { try { return u ? new URL(u).hostname.replace(/^www\./, "") : ""; } catch { return ""; } };

/** Finds a product's photo: the given image, else the page's own (og:image or the rendered page's main image).
    Reports "ok" once a real photo has loaded, "none" when there isn't one. */
function useProductImage(src: string | undefined, url: string | undefined) {
  const [img, setImg] = useState(src ?? "");
  const [state, setState] = useState<"finding" | "ok" | "none">("finding");
  const [tried, setTried] = useState(false);
  const find = () => {
    const og = (window.zero as unknown as { web?: { ogImage: (u: string) => Promise<string> } } | undefined)?.web?.ogImage;
    if (tried || !url || !og) { setState("none"); return; }
    setTried(true); setImg("");
    void og(url).then((u) => { if (u) setImg(u); else setState("none"); }, () => setState("none"));
  };
  useEffect(() => { if (!src) find(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { img, state, onLoad: (e: React.SyntheticEvent<HTMLImageElement>) => { const t = e.currentTarget; if (t.naturalWidth < 80 || t.naturalHeight < 80) find(); else setState("ok"); }, onError: find };
}

function ProductCard({ p, i, onState }: { p: Product; i: number; onState: (i: number, s: "ok" | "none") => void }) {
  const { img, state, onLoad, onError } = useProductImage(p.image, p.url);
  useEffect(() => { if (state !== "finding") onState(i, state); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  if (state === "none") return null;
  const host = p.store || hostName(p.url);
  // While the photo loads the card stays hidden (it takes no space); it appears once the photo is real.
  return (
    <motion.a className={`pc${state === "ok" ? "" : " pc-wait"}`} href={p.url} target="_blank" rel="noreferrer" initial={false} animate={state === "ok" ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }} transition={spring}>
      <span className="pc-img">{img && <img src={img} alt="" referrerPolicy="no-referrer" onLoad={onLoad} onError={onError} />}{p.badge && <span className="pc-badge">{p.badge}</span>}</span>
      <span className="pc-tx">
        <span className="pc-name">{p.name}</span>
        <span className="pc-price">{p.price && <b>{p.price}</b>}{p.was && <del>{p.was}</del>}</span>
        {(p.rating || host) && <span className="pc-meta">{p.rating ? <span>★ {p.rating}{p.reviews ? ` (${p.reviews.toLocaleString()})` : ""}</span> : null}{host && <span className="pc-store"><Favicon host={hostName(p.url) || host} size={12} />{host}</span>}</span>}
        {p.note && <span className="pc-note">{p.note}</span>}
      </span>
    </motion.a>
  );
}

/** Product cards show only products with a real photo. If none has one, a compact list keeps the answer. */
function ProductCards({ code, streaming }: { code: string; streaming?: boolean }) {
  const list = tryJson<Product[] | { products: Product[] }>(code);
  const items = (Array.isArray(list) ? list : list?.products ?? []).filter((p) => p?.name);
  const [states, setStates] = useState<Record<number, "ok" | "none">>({});
  const onState = useCallback((i: number, s: "ok" | "none") => setStates((x) => (x[i] === s ? x : { ...x, [i]: s })), []);
  if (!items.length) return streaming ? <div className="pc-row">{[0, 1, 2].map((i) => <div key={i} className="pc skel" />)}</div> : <CodeBlock lang="json" code={code} />;
  const done = items.every((_, i) => states[i]);
  const shown = items.filter((_, i) => states[i] === "ok").length;
  const finding = !done && shown === 0;
  return (
    <>
      <div className="pc-row">
        {items.map((p, i) => <ProductCard key={i + (p.url ?? p.name)} p={p} i={i} onState={onState} />)}
        {finding && [0, 1, 2].slice(0, Math.min(3, items.length)).map((i) => <div key={"s" + i} className="pc skel" />)}
      </div>
      {done && shown === 0 && (
        <div className="pc-list">
          {items.map((p, i) => { const host = p.store || hostName(p.url); return (
            <a key={i} className="pc-li" href={p.url} target="_blank" rel="noreferrer">
              {host && <Favicon host={hostName(p.url) || host} size={14} />}
              <span className="pc-li-n">{p.name}{p.note && <span>{p.note}</span>}</span>
              {p.price && <b>{p.price}</b>}
            </a>
          ); })}
        </div>
      )}
    </>
  );
}

function ImageGallery({ code, streaming }: { code: string; streaming?: boolean }) {
  const [big, setBig] = useState<Img | null>(null);
  const list = tryJson<Img[] | { images: Img[] }>(code);
  const items = (Array.isArray(list) ? list : list?.images ?? []).filter((x) => x?.url);
  if (!items.length) return streaming ? <div className="ig-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="ig-cell skel" />)}</div> : <CodeBlock lang="json" code={code} />;
  return (
    <>
      <div className={`ig-grid n${Math.min(items.length, 4)}`}>
        {items.slice(0, 8).map((x, i) => (
          <motion.button key={i} className="ig-cell" onClick={() => setBig(x)} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...spring, delay: i * 0.04 }} title={x.caption}>
            <img src={x.url} alt={x.caption ?? ""} loading="lazy" onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = "none"; }} />
            {x.source && <span className="ig-src"><Favicon host={hostName(x.link || x.url)} size={11} />{x.source}</span>}
          </motion.button>
        ))}
      </div>
      <AnimatePresence>
        {big && (
          <motion.div className="scrim ig-light" onClick={() => setBig(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.figure initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }} transition={spring} onClick={(e) => e.stopPropagation()}>
              <img src={big.url} alt={big.caption ?? ""} />
              {(big.caption || big.link) && <figcaption>{big.caption}{big.link && <a href={big.link} target="_blank" rel="noreferrer"> · {hostName(big.link)}</a>}</figcaption>}
            </motion.figure>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ---------------- entity links: [Name](entity:Name) ---------------- */
/** Generic words never get a page, whoever linked them. */
const GENERIC = /^(the |a |an )?(document|documents|doc|docs|spreadsheet|sheet|file|files|folder|browser|computer|website|site|app|application|tool|tools|feature|features|data|database|api|server|code|project|page|pages|image|images|chart|table|report|email|message|user|users|team|company|product|service|research|analysis|competitor|competitors|startup|founder|founders|community|platform|dashboard|artifact|artifacts|model|models|agent|agents|ai|search|web|internet|cloud|software|hardware|system|design|ui|ux)$/i;
function EntityLink({ name, label }: { name: string; label: ReactNode }) {
  const on = useZ((s) => s.prefs.entities !== false);
  if (!on || GENERIC.test(name.trim()) || name.trim().length < 2) return <>{label}</>;
  return <button type="button" className="ent" onClick={(e) => window.dispatchEvent(new CustomEvent("zero:entity", { detail: { name, context: (e.currentTarget.closest(".md") as HTMLElement | null)?.innerText.slice(0, 1200) ?? "" } }))}>{label}</button>;
}

/* ---------------- streaming glow: follows the text as it's written ---------------- */
export function StreamGlow({ active, children, finishWave = false, className = "" }: { active: boolean; children: ReactNode; finishWave?: boolean; className?: string }) {
  const inner = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  const [done, setDone] = useState(0);
  const was = useRef(active);
  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { if (was.current && !active) setDone((d) => d + 1); was.current = active; }, [active]);
  return (
    <div className={`sglow ${active ? "on" : ""} ${className}`}>
      <div className="sglow-band" style={{ transform: `translateY(${Math.max(0, h - 70)}px)` }} />
      <div ref={inner} className="sglow-in">{children}</div>
      {finishWave && done > 0 && <Wave key={done} />}
    </div>
  );
}
