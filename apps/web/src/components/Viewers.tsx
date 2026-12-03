/* Custom viewers for the file preview: video, PDF and Word documents. Real files, no placeholders. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  PlayIcon, PauseIcon, VolumeHighIcon, VolumeMute01Icon, FullScreenIcon, PictureInPictureOnIcon, RepeatIcon,
  GoBackward10SecIcon, GoForward10SecIcon, SidebarLeftIcon, ZoomInAreaIcon, ZoomOutAreaIcon, Camera01Icon,
  ArrowLeft01Icon, ArrowRight01Icon, Search01Icon, Cancel01Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { FileIcon } from "../fileicons";
import { Shimmer } from "../effects";
import { useStore } from "../store";

const fmt = (t: number) => { if (!isFinite(t)) return "0:00"; const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = Math.floor(t % 60); return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + `:${String(s).padStart(2, "0")}`; };

export function ViewerEmpty({ name, text }: { name: string; text: string }) {
  return <div className="media-empty"><FileIcon name={name} size={40} />{text}</div>;
}

/* ---------------- video ---------------- */
export function VideoPlayer({ url, name }: { url: string; name: string }) {
  const v = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [buf, setBuf] = useState(0);
  const [vol, setVol] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null);
  const [idle, setIdle] = useState(false);
  const [flash, setFlash] = useState<{ k: number; icon: typeof PlayIcon } | null>(null);
  const [err, setErr] = useState("");
  const idleT = useRef<number>(0);

  const poke = useCallback(() => { setIdle(false); clearTimeout(idleT.current); idleT.current = window.setTimeout(() => setIdle(true), 2200); }, []);
  const toggle = useCallback(() => { const el = v.current; if (!el) return; if (el.paused) { void el.play(); setFlash({ k: Date.now(), icon: PlayIcon }); } else { el.pause(); setFlash({ k: Date.now(), icon: PauseIcon }); } }, []);
  const seek = (d: number) => { const el = v.current; if (el) el.currentTime = Math.max(0, Math.min(el.duration || 0, el.currentTime + d)); };
  const snap = () => {
    const el = v.current; if (!el) return;
    const c = document.createElement("canvas"); c.width = el.videoWidth; c.height = el.videoHeight;
    c.getContext("2d")?.drawImage(el, 0, 0);
    c.toBlob((b) => { if (!b) return; void navigator.clipboard?.write([new ClipboardItem({ "image/png": b })]).then(() => useStore.getState().toast({ title: "Frame copied", body: `${name} at ${fmt(el.currentTime)}`, tone: "ok" })); });
  };

  useEffect(() => {
    const el = box.current; if (!el) return;
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, [contenteditable]")) return;
      const key = e.key.toLowerCase();
      if (key === " " || key === "k") { e.preventDefault(); toggle(); }
      else if (key === "arrowleft" || key === "j") seek(key === "j" ? -10 : -5);
      else if (key === "arrowright" || key === "l") seek(key === "l" ? 10 : 5);
      else if (key === "m") setMuted((m) => !m);
      else if (key === "f") { if (document.fullscreenElement) void document.exitFullscreen(); else void el.requestFullscreen(); }
      else return;
      poke();
    };
    el.addEventListener("keydown", k); return () => el.removeEventListener("keydown", k);
  }, [toggle, poke]);
  useEffect(() => { if (v.current) { v.current.volume = vol; v.current.muted = muted; } }, [vol, muted]);
  useEffect(() => { if (v.current) v.current.playbackRate = rate; }, [rate]);
  useEffect(() => () => clearTimeout(idleT.current), []);

  const pct = dur ? (t / dur) * 100 : 0;
  const scrub = (e: React.PointerEvent) => {
    const r = bar.current!.getBoundingClientRect();
    const at = (x: number) => Math.max(0, Math.min(1, (x - r.left) / r.width)) * dur;
    if (v.current) v.current.currentTime = at(e.clientX);
    const move = (ev: PointerEvent) => { if (v.current) v.current.currentTime = at(ev.clientX); };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };

  if (err) return <ViewerEmpty name={name} text={err} />;
  return (
    <div ref={box} className={`vp ${idle && playing ? "idle" : ""}`} tabIndex={0} onMouseMove={poke} onMouseLeave={() => setIdle(true)}>
      <video ref={v} src={url} className="vp-video" loop={loop} playsInline onClick={toggle} onDoubleClick={() => (document.fullscreenElement ? void document.exitFullscreen() : void box.current?.requestFullscreen())}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} onError={() => setErr("This video format can't be played here. MP4 (H.264) and WebM work best.")}
        onProgress={(e) => { const b = e.currentTarget.buffered; if (b.length) setBuf(b.end(b.length - 1)); }} />
      <AnimatePresence>
        {flash && <motion.span key={flash.k} className="vp-flash" initial={{ opacity: 0.9, scale: 0.8 }} animate={{ opacity: 0, scale: 1.35 }} transition={{ duration: 0.5 }}><Icon i={flash.icon} size={26} /></motion.span>}
      </AnimatePresence>
      {!playing && t === 0 && <button className="vp-big" onClick={toggle} aria-label="Play"><Icon i={PlayIcon} size={26} /></button>}
      <div className="vp-ctrl" onClick={(e) => e.stopPropagation()}>
        <div ref={bar} className="vp-bar" onPointerDown={scrub} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const x = e.clientX - r.left; setHover({ x, t: (x / r.width) * dur }); }} onMouseLeave={() => setHover(null)}>
          <i className="buf" style={{ width: `${dur ? (buf / dur) * 100 : 0}%` }} />
          <i className="fill" style={{ width: `${pct}%` }} />
          <i className="knob" style={{ left: `${pct}%` }} />
          {hover && <span className="vp-tip" style={{ left: hover.x }}>{fmt(hover.t)}</span>}
        </div>
        <div className="vp-row">
          <button className="vp-b" onClick={toggle} title={playing ? "Pause (K)" : "Play (K)"}><Icon i={playing ? PauseIcon : PlayIcon} size={16} /></button>
          <button className="vp-b" onClick={() => seek(-10)} title="Back 10s (J)"><Icon i={GoBackward10SecIcon} size={15} /></button>
          <button className="vp-b" onClick={() => seek(10)} title="Forward 10s (L)"><Icon i={GoForward10SecIcon} size={15} /></button>
          <div className="vp-vol">
            <button className="vp-b" onClick={() => setMuted((m) => !m)} title="Mute (M)"><Icon i={muted || vol === 0 ? VolumeMute01Icon : VolumeHighIcon} size={15} /></button>
            <input type="range" min={0} max={1} step={0.02} value={muted ? 0 : vol} onChange={(e) => { setVol(Number(e.target.value)); setMuted(false); }} style={{ ["--p" as string]: `${(muted ? 0 : vol) * 100}%` }} />
          </div>
          <span className="vp-time">{fmt(t)} <span>/ {fmt(dur)}</span></span>
          <span className="grow" />
          <button className="vp-b txt" onClick={() => setRate((r) => [0.5, 0.75, 1, 1.25, 1.5, 2][([0.5, 0.75, 1, 1.25, 1.5, 2].indexOf(r) + 1) % 6])} title="Playback speed">{rate}×</button>
          <button className={`vp-b ${loop ? "on" : ""}`} onClick={() => setLoop((l) => !l)} title="Loop"><Icon i={RepeatIcon} size={15} /></button>
          <button className="vp-b" onClick={snap} title="Copy this frame"><Icon i={Camera01Icon} size={15} /></button>
          {"pictureInPictureEnabled" in document && <button className="vp-b" onClick={() => void v.current?.requestPictureInPicture().catch(() => {})} title="Picture in picture"><Icon i={PictureInPictureOnIcon} size={15} /></button>}
          <button className="vp-b" onClick={() => (document.fullscreenElement ? void document.exitFullscreen() : void box.current?.requestFullscreen())} title="Full screen (F)"><Icon i={FullScreenIcon} size={15} /></button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- PDF ---------------- */
type PdfDoc = import("pdfjs-dist").PDFDocumentProxy;
let pdfjs: Promise<typeof import("pdfjs-dist")> | null = null;
const loadPdfjs = () => (pdfjs ??= Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]).then(([m, w]) => { m.GlobalWorkerOptions.workerSrc = w.default; return m; }));

function PdfPage({ doc, n, scale, onVisible, find }: { doc: PdfDoc; n: number; scale: number; onVisible: (n: number) => void; find: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const textEl = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [near, setNear] = useState(n <= 2);
  useEffect(() => { void doc.getPage(n).then((p) => { const vp = p.getViewport({ scale }); setSize({ w: vp.width, h: vp.height }); }); }, [doc, n, scale]);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); if (e.intersectionRatio > 0.5) onVisible(n); }, { rootMargin: "600px 0px", threshold: [0, 0.5] });
    io.observe(el); return () => io.disconnect();
  }, [n, onVisible]);
  useEffect(() => {
    if (!near || !canvas.current) return;
    let cancelled = false; let task: { cancel: () => void; promise: Promise<void> } | null = null;
    void doc.getPage(n).then(async (p) => {
      if (cancelled || !canvas.current) return;
      const dpr = window.devicePixelRatio || 1;
      const vp = p.getViewport({ scale });
      const c = canvas.current; c.width = Math.floor(vp.width * dpr); c.height = Math.floor(vp.height * dpr);
      c.style.width = `${vp.width}px`; c.style.height = `${vp.height}px`;
      task = p.render({ canvasContext: c.getContext("2d")!, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
      await task.promise.catch(() => {});
      if (cancelled || !textEl.current) return;
      const m = await loadPdfjs();
      textEl.current.innerHTML = "";
      textEl.current.style.setProperty("--scale-factor", String(scale));
      await new m.TextLayer({ textContentSource: p.streamTextContent(), container: textEl.current, viewport: vp }).render().catch(() => {});
    });
    return () => { cancelled = true; task?.cancel(); };
  }, [doc, n, scale, near]);
  useEffect(() => {
    const el = textEl.current; if (!el) return;
    const q = find.trim().toLowerCase();
    el.querySelectorAll("span").forEach((s) => s.classList.toggle("hit", Boolean(q) && (s.textContent ?? "").toLowerCase().includes(q)));
  }, [find, near, scale]);
  return (
    <div ref={wrap} className="pdf-page" data-page={n} style={size ? { width: size.w, height: size.h } : { width: 600 * scale, height: 780 * scale }}>
      {near ? <canvas ref={canvas} /> : null}
      <div ref={textEl} className="textLayer" />
      <span className="pdf-num">{n}</span>
    </div>
  );
}

function PdfThumb({ doc, n, on, onClick }: { doc: PdfDoc; n: number; on: boolean; onClick: () => void }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let x = false; void doc.getPage(n).then((p) => { if (x || !c.current) return; const vp = p.getViewport({ scale: 0.18 }); c.current.width = vp.width; c.current.height = vp.height; void p.render({ canvasContext: c.current.getContext("2d")!, viewport: vp }).promise.catch(() => {}); }); return () => { x = true; }; }, [doc, n]);
  return <button className={`pdf-thumb ${on ? "on" : ""}`} onClick={onClick}><canvas ref={c} /><span>{n}</span></button>;
}

export function PdfViewer({ url, name }: { url: string; name: string }) {
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [err, setErr] = useState("");
  const [scale, setScale] = useState(0);
  const [page, setPage] = useState(1);
  const [thumbs, setThumbs] = useState(false);
  const [finding, setFinding] = useState(false);
  const [find, setFind] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let d: PdfDoc | null = null; let gone = false;
    setDoc(null); setErr("");
    loadPdfjs().then(async (m) => {
      const data = await fetch(url).then((r) => { if (!r.ok) throw new Error(`Couldn't read the file (${r.status})`); return r.arrayBuffer(); });
      d = await m.getDocument({ data }).promise;
      if (gone) { void d.destroy(); return; }
      setDoc(d);
      const p1 = await d.getPage(1); const w = scroller.current?.clientWidth ?? 600;
      setScale(Math.min(2, Math.max(0.4, (w - 72) / p1.getViewport({ scale: 1 }).width)));
    }).catch((e: Error) => setErr(e.message || "Couldn't open this PDF."));
    return () => { gone = true; void d?.destroy(); };
  }, [url]);
  const go = (n: number) => { const el = scroller.current?.querySelector(`[data-page="${n}"]`); el?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const onVisible = useCallback((n: number) => setPage(n), []);
  if (err) return <ViewerEmpty name={name} text={err} />;
  if (!doc || !scale) return <div className="media-empty"><FileIcon name={name} size={40} /><Shimmer>Opening {name}…</Shimmer></div>;
  return (
    <div className="pdfv">
      <div className="pv-bar">
        <button className={`ib sm ${thumbs ? "on" : ""}`} onClick={() => setThumbs((x) => !x)} title="Pages"><Icon i={SidebarLeftIcon} size={14} /></button>
        <span className="pv-sep" />
        <button className="ib sm" disabled={page <= 1} onClick={() => go(page - 1)}><Icon i={ArrowLeft01Icon} size={13} /></button>
        <span className="pv-page"><input value={page} onChange={(e) => { const n = Number(e.target.value); if (n >= 1 && n <= doc.numPages) go(n); }} /> / {doc.numPages}</span>
        <button className="ib sm" disabled={page >= doc.numPages} onClick={() => go(page + 1)}><Icon i={ArrowRight01Icon} size={13} /></button>
        <span className="grow" />
        <AnimatePresence initial={false}>
          {finding && (
            <motion.span className="pv-find" initial={{ width: 0, opacity: 0 }} animate={{ width: 160, opacity: 1 }} exit={{ width: 0, opacity: 0 }}>
              <input autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find in page…" onKeyDown={(e) => { if (e.key === "Escape") { setFinding(false); setFind(""); } }} />
            </motion.span>
          )}
        </AnimatePresence>
        <button className="ib sm" onClick={() => { setFinding((f) => !f); setFind(""); }} title="Find"><Icon i={finding ? Cancel01Icon : Search01Icon} size={13} /></button>
        <span className="pv-sep" />
        <button className="ib sm" onClick={() => setScale((s) => Math.max(0.3, +(s - 0.15).toFixed(2)))}><Icon i={ZoomOutAreaIcon} size={13} /></button>
        <button className="pv-zoom" onClick={() => { const w = scroller.current?.clientWidth ?? 600; void doc.getPage(1).then((p) => setScale((w - 72) / p.getViewport({ scale: 1 }).width)); }} title="Fit width">{Math.round(scale * 100)}%</button>
        <button className="ib sm" onClick={() => setScale((s) => Math.min(4, +(s + 0.15).toFixed(2)))}><Icon i={ZoomInAreaIcon} size={13} /></button>
      </div>
      <div className="pv-body">
        <AnimatePresence initial={false}>
          {thumbs && (
            <motion.div className="pdf-thumbs" initial={{ width: 0, opacity: 0 }} animate={{ width: 112, opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
              {Array.from({ length: doc.numPages }, (_, i) => <PdfThumb key={i} doc={doc} n={i + 1} on={page === i + 1} onClick={() => go(i + 1)} />)}
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={scroller} className="pdf-scroll">
          {Array.from({ length: doc.numPages }, (_, i) => <PdfPage key={i} doc={doc} n={i + 1} scale={scale} onVisible={onVisible} find={find} />)}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Word (.docx) ---------------- */
export function DocxViewer({ url, name }: { url: string; name: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    setHtml(null); setErr("");
    Promise.all([import("mammoth"), fetch(url).then((r) => { if (!r.ok) throw new Error(`Couldn't read the file (${r.status})`); return r.arrayBuffer(); })])
      .then(([m, buf]) => (m.default ?? m).convertToHtml({ arrayBuffer: buf }, { convertImage: (m.default ?? m).images.dataUri }))
      .then((r) => setHtml(r.value || "<p><em>This document is empty.</em></p>"))
      .catch((e: Error) => setErr(/zip|central directory/i.test(e.message) ? "This isn't a valid .docx file. Older .doc files need converting first." : e.message));
  }, [url]);
  const words = useMemo(() => (html ? html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length : 0), [html]);
  if (err) return <ViewerEmpty name={name} text={err} />;
  if (html === null) return <div className="media-empty"><FileIcon name={name} size={40} /><Shimmer>Opening {name}…</Shimmer></div>;
  return (
    <div className="pdfv">
      <div className="pv-bar">
        <span className="pv-meta">{words.toLocaleString()} words · ~{Math.max(1, Math.round(words / 230))} min read</span>
        <span className="grow" />
        <button className="ib sm" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(1)))}><Icon i={ZoomOutAreaIcon} size={13} /></button>
        <button className="pv-zoom" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button className="ib sm" onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(1)))}><Icon i={ZoomInAreaIcon} size={13} /></button>
      </div>
      <div className="pdf-scroll">
        <motion.article className="docx-page" style={{ zoom }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}
