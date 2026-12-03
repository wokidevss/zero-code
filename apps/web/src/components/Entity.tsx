/* Entity pages: a short, generated encyclopedia page for an important name in a reply,
   opened beside the conversation. Wikipedia supplies the lead image and summary when it has one. */
import { motion, AnimatePresence } from "motion/react";
import { useState } from "react";
import { RefreshIcon, LinkSquare02Icon, BookOpen01Icon, Cancel01Icon, ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Markdown, Shimmer, Favicon } from "../effects";
import { useStore } from "../store";
import { sysApi } from "../bridge";

export type Wiki = { title: string; description?: string; extract?: string; image?: string; url?: string; images?: { src: string; caption?: string }[]; sections?: { title: string; text: string }[] };
export type Entity = { key: string; name: string; status: "running" | "done" | "error"; md: string; wiki?: Wiki | null; context?: string; at: number; error?: string };

export const entityKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

/** Find the right Wikipedia article: the exact title if it is a real article, otherwise a search that uses
    the conversation for context (so "Stripe" in a payments chat finds Stripe the company), skipping disambiguation pages. */
export async function fetchWiki(name: string, context = ""): Promise<Wiki | null> {
  const get = async (title: string) => {
    const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}?redirect=true`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const j = await r.json();
    if (j.type === "disambiguation" || !j.extract) return null;
    return { title: j.title, description: j.description, extract: j.extract, image: j.originalimage?.source ?? j.thumbnail?.source, url: j.content_urls?.desktop?.page } as Wiki;
  };
  const search = async (q: string) => {
    const r = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=5&format=json&origin=*&srsearch=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(8000) }).then((x) => x.json());
    return ((r?.query?.search ?? []) as { title: string }[]).map((x) => x.title);
  };
  try {
    const direct = await get(name);
    if (direct) return direct;
    const words = context.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/s+/).filter((w) => w.length > 4 && !name.toLowerCase().includes(w)).slice(0, 4).join(" ");
    const first = name.toLowerCase().split(/s+/)[0];
    for (const q of [words ? `${name} ${words}` : "", name].filter(Boolean)) {
      const titles = (await search(q)).filter((t) => t.toLowerCase().includes(first));
      for (const t of titles.slice(0, 3)) { const w = await get(t); if (w) return w; }
    }
    return null;
  } catch { return null; }
}

/** Photos and figures from the article (no icons, flags or tiny logos). */
export async function fetchMedia(title: string): Promise<{ src: string; caption?: string }[]> {
  try {
    const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(title.replace(/ /g, "_"))}`, { signal: AbortSignal.timeout(8000) }).then((x) => x.json());
    const out: { src: string; caption?: string }[] = [];
    for (const it of (r?.items ?? []) as { type: string; title?: string; srcset?: { src: string; scale: string }[]; caption?: { text?: string } }[]) {
      if (it.type !== "image" || !it.srcset?.length || /\.svg$/i.test(it.title ?? "") || /(icon|logo|flag|symbol|signature|map)/i.test(it.title ?? "")) continue;
      const best = it.srcset[it.srcset.length - 1].src;
      out.push({ src: best.startsWith("//") ? "https:" + best : best, caption: it.caption?.text });
      if (out.length >= 8) break;
    }
    return out;
  } catch { return []; }
}

/** The article split into its sections, for "Read more" below the summary. */
export function sectionsOf(article: string) {
  const parts = article.split(/\n==\s*([^=\n]+?)\s*==\n/);
  const out: { title: string; text: string }[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const text = parts[i + 1]?.replace(/\n===+\s*([^=\n]+?)\s*===+\n/g, "\n\n**$1**\n").trim() ?? "";
    if (text.length > 80) out.push({ title: parts[i].trim(), text: text.slice(0, 2400) });
    if (out.length >= 8) break;
  }
  return out;
}

/** The article's plain text (lead and body), trimmed to a size a small model reads well. */
export async function fetchArticle(title: string): Promise<string> {
  try {
    const r = await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&origin=*&titles=${encodeURIComponent(title)}`, { signal: AbortSignal.timeout(10000) }).then((x) => x.json());
    const page = Object.values((r?.query?.pages ?? {}) as Record<string, { extract?: string }>)[0];
    return (page?.extract ?? "").replace(/\n==+ (See also|References|External links|Further reading|Notes|Bibliography|Sources) ==+[\s\S]*$/i, "").slice(0, 30000);
  } catch { return ""; }
}

/** Rewrite the Wikipedia article as a short page. No tools, no browsing: only what the article says. */
export const ENTITY_PROMPT = (name: string, context: string, title: string, article: string) => article
  ? `Rewrite the Wikipedia article below about "${title}" as a short encyclopedia page. Use only facts that are in the article. Reword and summarise it clearly; keep names, dates and numbers exactly as the article gives them.

Output Markdown only. Start directly with the first sentence. No preamble, no notes about yourself, the task or the article, no closing remarks. Under 320 words:
- First line: one plain sentence saying what it is.
- ## At a glance: a two-column table with 4 to 7 key facts from the article, header "| Fact | Detail |".
- ## Overview: one or two short paragraphs.
- ## Key points: 3 to 6 bullets with the most useful specifics.
${context ? `- ## In this conversation: one sentence on why it came up, based on this excerpt: "${context.slice(0, 400).replace(/\s+/g, " ")}". Skip this section if the link is unclear.` : ""}

Article:
"""
${article.slice(0, 9000)}
"""`
  : `Write a short encyclopedia page about "${name}" as used in this conversation excerpt: "${context.slice(0, 600).replace(/\s+/g, " ")}".
Markdown only, under 200 words, starting directly with one plain sentence saying what it is, then "## Key points" with 3 to 5 bullets. Only state facts you are sure of. If you do not know what it is, reply with one sentence saying so. No preamble or notes about yourself.`;

/** Models sometimes open with a line about what they are doing; drop it. */
export const cleanEntity = (md: string) => md.replace(/^\s*(here('s| is)|i('ll| will)|sure|okay|certainly|below is)[^\n]*\n+/i, "").replace(/\n+(let me know|i hope|feel free)[\s\S]*$/i, "").trim();

/** A large image with a strip of the article's other photos to switch between. */
function Gallery({ images }: { images: { src: string; caption?: string }[] }) {
  const [i, setI] = useState(0);
  const [bad, setBad] = useState<Set<string>>(new Set());
  const list = images.filter((x) => !bad.has(x.src));
  if (!list.length) return null;
  const cur = list[Math.min(i, list.length - 1)];
  return (
    <div className="ent-gal">
      <div className="ent-hero">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.img key={cur.src} src={cur.src} alt={cur.caption ?? ""} initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} onError={() => setBad((b) => new Set(b).add(cur.src))} />
        </AnimatePresence>
        {cur.caption && <span className="ent-cap">{cur.caption.replace(/<[^>]+>/g, "")}</span>}
      </div>
      {list.length > 1 && (
        <div className="ent-thumbs">
          {list.map((x, n) => <button key={x.src} className={n === i ? "on" : ""} onClick={() => setI(n)}><img src={x.src} alt="" loading="lazy" onError={() => setBad((b) => new Set(b).add(x.src))} /></button>)}
        </div>
      )}
    </div>
  );
}

function Section({ title, text }: { title: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`ent-sec ${open ? "open" : ""}`}>
      <button onClick={() => setOpen(!open)}><span>{title}</span><Icon i={ArrowDown01Icon} size={12} /></button>
      <AnimatePresence initial={false}>
        {open && <motion.div className="ent-sec-b" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}><Markdown text={text} /></motion.div>}
      </AnimatePresence>
    </div>
  );
}

export function EntityView({ k }: { k: string }) {
  const e = useStore((s) => s.entities[k]);
  const regen = () => useStore.getState().openEntity(e?.name ?? k, e?.context ?? "", true);
  if (!e) return <div className="media-empty">This page isn't available.</div>;
  const w = e.wiki;
  return (
    <div className="ent-view">
      <Gallery images={w?.images?.length ? w.images : w?.image ? [{ src: w.image }] : []} />
      <div className="ent-body">
        <div className="ent-head">
          <h1>{w?.title ?? e.name}</h1>
          {w?.description && <span className="ent-sub">{w.description}</span>}
          <div className="ent-actions">
            {w?.url && <button className="ent-src" onClick={() => sysApi.open(w.url!)}><Favicon host="wikipedia.org" size={13} /> Wikipedia <Icon i={LinkSquare02Icon} size={11} /></button>}
            <span className="grow" />
            {e.status !== "running" && <button className="ib sm" title="Write it again" onClick={regen}><Icon i={RefreshIcon} size={13} /></button>}
          </div>
        </div>
        {e.status === "running" && !e.md && (
          <div className="ent-wait">
            <Shimmer>Writing a page about {e.name}…</Shimmer>
            {w?.extract && <p className="ent-extract">{w.extract}</p>}
            <div className="ent-skel"><i /><i /><i style={{ width: "70%" }} /></div>
          </div>
        )}
        {e.md && <Markdown text={e.md} streaming={e.status === "running"} />}
        {w?.sections && w.sections.length > 0 && e.status !== "running" && (
          <div className="ent-more">
            <div className="ent-more-h"><Favicon host="wikipedia.org" size={12} /> Read more from Wikipedia</div>
            {w.sections.map((sec) => <Section key={sec.title} title={sec.title} text={sec.text} />)}
          </div>
        )}
        {e.status === "error" && <div className="ac-err">{e.error ?? "Couldn't write this page."} <button className="lnk" onClick={regen}>Try again</button></div>}
      </div>
    </div>
  );
}

/** The entity page in its own panel beside the conversation: a calm header, then the page. */
export function EntityPanel({ k, onClose }: { k: string; onClose?: () => void }) {
  const e = useStore((s) => s.entities[k]);
  const regen = () => useStore.getState().openEntity(e?.name ?? k, e?.context ?? "", true);
  const w = e?.wiki;
  return (
    <div className="ent-panel">
      <div className="art-bar">
        <span className="ent-mark">{w?.url ? <Favicon host="wikipedia.org" size={15} /> : <Icon i={BookOpen01Icon} size={15} />}</span>
        <div className="art-title">
          <b className="trunc">{w?.title ?? e?.name ?? k}</b>
          <span>{e?.status === "running" ? <Shimmer>Writing this page</Shimmer> : w?.description ?? "Generated page"}</span>
        </div>
        {w?.url && <button className="ib sm" title="Open on Wikipedia" onClick={() => sysApi.open(w.url!)}><Icon i={LinkSquare02Icon} size={13} /></button>}
        {e && e.status !== "running" && <button className="ib sm" title="Write it again" onClick={regen}><Icon i={RefreshIcon} size={13} /></button>}
        {onClose && <button className="ib sm" title="Close" onClick={onClose}><Icon i={Cancel01Icon} size={13} /></button>}
      </div>
      {e?.status === "running" && <div className="art-progress"><i /></div>}
      <div className="ent-scroll"><EntityView k={k} /></div>
    </div>
  );
}
