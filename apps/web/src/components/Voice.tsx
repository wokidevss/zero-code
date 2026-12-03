import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { create } from "zustand";
import { Cancel01Icon, Tick02Icon, PreviousIcon, NextIcon, PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { spring } from "../ui";

type SR = { continuous: boolean; interimResults: boolean; lang: string; start: () => void; stop: () => void; abort: () => void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
const SRCtor = (window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition;

/** Dictation panel: live mic level drives the orb and waveform; speech recognition fills the transcript. */
export function VoicePanel({ onCancel, onDone }: { onCancel: () => void; onDone: (text: string) => void }) {
  const [level, setLevel] = useState(0);
  const [bars, setBars] = useState<number[]>(Array(32).fill(0.06));
  const [finalText, setFinal] = useState("");
  const [interim, setInterim] = useState("");
  const [secs, setSecs] = useState(0);
  const [note, setNote] = useState("");
  const raf = useRef(0);
  const cleanup = useRef<() => void>(() => {});

  useEffect(() => {
    let alive = true;
    const t = setInterval(() => setSecs((x) => x + 1), 1000);
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!alive) { stream.getTracks().forEach((x) => x.stop()); return; }
        const ctx = new AudioContext();
        const an = ctx.createAnalyser();
        an.fftSize = 128;
        ctx.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.frequencyBinCount);
        const tick = () => {
          an.getByteFrequencyData(buf);
          const vals = Array.from({ length: 32 }, (_, i) => buf[Math.floor((i / 32) * buf.length * 0.8)] / 255);
          setBars(vals.map((v) => Math.max(0.06, v)));
          setLevel(vals.reduce((a, b) => a + b, 0) / vals.length);
          raf.current = requestAnimationFrame(tick);
        };
        tick();
        cleanup.current = () => { cancelAnimationFrame(raf.current); stream.getTracks().forEach((x) => x.stop()); ctx.close(); };
      } catch {
        setNote("Microphone access was blocked. Allow it in your system settings.");
      }
    })();
    let rec: SR | null = null;
    if (SRCtor) {
      rec = new SRCtor();
      rec.continuous = true; rec.interimResults = true; rec.lang = navigator.language || "en-US";
      rec.onresult = (e) => {
        let fin = "", mid = "";
        for (let i = 0; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) fin += r[0].transcript; else mid += r[0].transcript; }
        setFinal(fin); setInterim(mid);
      };
      rec.onerror = (e) => { if (e.error === "network" || e.error === "service-not-allowed") setNote("Live transcription isn't available on this machine yet."); };
      try { rec.start(); } catch { /* already started */ }
    } else setNote("Live transcription isn't available on this machine yet.");
    return () => { alive = false; clearInterval(t); cleanup.current(); rec?.abort(); };
  }, []);

  const text = (finalText + " " + interim).trim();
  const words = text ? text.split(/\s+/) : [];
  return (
    <motion.div className="voice" initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(6px)" }} transition={{ duration: 0.25 }}>
      <div className="voice-orb" style={{ ["--lv" as string]: String(level) }}>
        <span className="vo-bloom" /><span className="vo-ring" /><span className="vo-core" />
      </div>
      <div className="voice-mid">
        <div className="voice-text">
          {words.length ? words.map((w, i) => <span key={i + w} className={`w ${i >= finalText.split(/\s+/).filter(Boolean).length ? "interim" : ""}`}>{w} </span>) : <span className="muted">{note || "Listening…"}</span>}
        </div>
        <div className="voice-wave">{bars.map((b, i) => <i key={i} style={{ transform: `scaleY(${b})` }} />)}</div>
      </div>
      <span className="voice-time mono">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</span>
      <button className="ib" onClick={onCancel} title="Cancel"><Icon i={Cancel01Icon} size={16} /></button>
      <button className="send" onClick={() => onDone(text)} title="Use this"><Icon i={Tick02Icon} size={16} stroke={2.2} /></button>
    </motion.div>
  );
}

/* ---------------- read aloud ----------------
   Spoken sentence by sentence (Chromium cuts long utterances off after ~15s, and it lets us skip,
   pause and highlight), with the system's best voice once voices have loaded. */
type Speech = { id: string | null; sents: string[]; i: number; paused: boolean; rate: number };
const useSpeech = create<Speech>(() => ({ id: null, sents: [], i: 0, paused: false, rate: Number(localStorage.getItem("zero.ttsRate")) || 1 }));

const voicesReady = () => new Promise<SpeechSynthesisVoice[]>((resolve) => {
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) { resolve(now); return; }
  const done = () => resolve(synth.getVoices());
  synth.addEventListener("voiceschanged", done, { once: true });
  setTimeout(done, 1500);
});
/** The best voice: the one chosen in settings, else a natural/neural voice in the user's language. */
export async function pickVoice() {
  const vs = await voicesReady();
  const want = localStorage.getItem("zero.ttsVoice");
  const lang = (navigator.language || "en").toLowerCase();
  const mine = vs.filter((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
  return vs.find((v) => v.name === want)
    ?? mine.find((v) => /natural|neural|online/i.test(v.name) && v.lang.toLowerCase() === lang)
    ?? mine.find((v) => /natural|neural|online/i.test(v.name))
    ?? mine.find((v) => v.lang.toLowerCase() === lang) ?? mine[0] ?? vs[0];
}
export const listVoices = voicesReady;

/** Markdown to plain sentences: no code, links read as their text, tables and images skipped. */
function sentencesOf(md: string) {
  const plain = md.replace(/```[\s\S]*?```/g, " ").replace(/!\[[^\]]*\]\([^)]+\)/g, " ").replace(/\[(\d+)\]\([^)]+\)/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s*\|.*\|\s*$/gm, " ").replace(/^#+\s*/gm, "").replace(/[*_`>~]/g, "").replace(/^\s*[-•]\s+/gm, "").replace(/\s+/g, " ").trim();
  return (plain.match(/[^.!?…]+[.!?…]+["')\]]*|[^.!?…]+$/g) ?? []).map((s) => s.trim()).filter((s) => s.length > 1);
}

let gen = 0;
async function say(i: number) {
  const st = useSpeech.getState();
  const synth = window.speechSynthesis;
  if (!st.id || i >= st.sents.length) { stopSpeaking(); return; }
  const my = ++gen;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(st.sents[i]);
  const v = await pickVoice();
  if (my !== gen) return;
  if (v) u.voice = v;
  u.rate = st.rate;
  u.onend = () => { if (my === gen && !useSpeech.getState().paused) { useSpeech.setState({ i: i + 1 }); void say(i + 1); } };
  u.onerror = (e) => { if (my === gen && e.error !== "interrupted" && e.error !== "canceled") { useSpeech.setState({ i: i + 1 }); void say(i + 1); } };
  useSpeech.setState({ i, paused: false });
  synth.speak(u);
}

export function speak(id: string, text: string) {
  if (!window.speechSynthesis) return;
  if (useSpeech.getState().id === id) { stopSpeaking(); return; }
  const sents = sentencesOf(text);
  if (!sents.length) return;
  useSpeech.setState({ id, sents, i: 0, paused: false });
  void say(0);
}
export function stopSpeaking() { gen++; window.speechSynthesis?.cancel(); useSpeech.setState({ id: null, sents: [], i: 0, paused: false }); highlight(null, ""); }
const togglePause = () => {
  const st = useSpeech.getState();
  if (st.paused) void say(st.i); else { gen++; window.speechSynthesis.cancel(); useSpeech.setState({ paused: true }); }
};
const jump = (d: number) => { const st = useSpeech.getState(); void say(Math.max(0, Math.min(st.sents.length - 1, st.i + d))); };
const RATES = [1, 1.25, 1.5, 1.75, 0.85];
const nextRate = () => { const st = useSpeech.getState(); const r = RATES[(RATES.indexOf(st.rate) + 1) % RATES.length] ?? 1; try { localStorage.setItem("zero.ttsRate", String(r)); } catch { /* private */ } useSpeech.setState({ rate: r }); if (!st.paused) void say(st.i); };

export const useSpeaking = (id: string) => useSpeech((s) => s.id === id);

/** Mark the sentence being read inside its message (CSS Custom Highlight API; nothing re-renders). */
function highlight(id: string | null, sentence: string) {
  const H = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
  const HL = (window as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
  if (!H || !HL) return;
  H.delete("zero-speak");
  if (!id || !sentence) return;
  const root = document.querySelector(`[data-turn="${CSS.escape(id)}"] .md`);
  if (!root) return;
  const probe = sentence.slice(0, 40).toLowerCase();
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = []; let all = "";
  while (walk.nextNode()) { nodes.push(walk.currentNode as Text); all += (walk.currentNode as Text).data; }
  const norm = all.replace(/\s+/g, " ").toLowerCase();
  let at = norm.indexOf(probe);
  if (at < 0) return;
  // Map positions in the whitespace-collapsed text back to text nodes.
  const len = Math.min(sentence.length, norm.length - at);
  let seen = 0, start: [Text, number] | null = null, end: [Text, number] | null = null, prevSpace = false;
  for (const n of nodes) {
    for (let k = 0; k < n.data.length; k++) {
      const sp = /\s/.test(n.data[k]);
      if (sp && prevSpace) continue;
      prevSpace = sp;
      if (seen === at && !start) start = [n, k];
      if (seen === at + len - 1) { end = [n, k + 1]; break; }
      seen++;
    }
    if (end) break;
  }
  if (!start || !end) return;
  const r = document.createRange();
  r.setStart(start[0], start[1]); r.setEnd(end[0], end[1]);
  H.set("zero-speak", new HL(r));
}

export function SpeakingPill() {
  const { id, sents, i, paused, rate } = useSpeech();
  useEffect(() => { highlight(id, id ? sents[i] ?? "" : ""); }, [id, i, sents]);
  useEffect(() => {
    if (!id) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") stopSpeaking(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [id]);
  const pct = sents.length ? ((i + (paused ? 0 : 0.5)) / sents.length) * 100 : 0;
  return (
    <AnimatePresence>
      {id && (
        <motion.div className="tts" role="region" aria-label="Reading aloud" initial={{ y: 24, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 24, opacity: 0, scale: 0.96 }} transition={spring}>
          <div className="tts-row">
            <button className="tts-b" onClick={() => jump(-1)} disabled={i === 0} title="Previous sentence"><Icon i={PreviousIcon} size={14} /></button>
            <button className="tts-play" onClick={togglePause} title={paused ? "Play" : "Pause"}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={String(paused)} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ duration: 0.14 }}><Icon i={paused ? PlayIcon : PauseIcon} size={14} /></motion.span>
              </AnimatePresence>
            </button>
            <button className="tts-b" onClick={() => jump(1)} disabled={i >= sents.length - 1} title="Next sentence"><Icon i={NextIcon} size={14} /></button>
            <div className="tts-mid">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={i} className="tts-line" initial={{ opacity: 0, y: 6 }} animate={{ opacity: paused ? 0.55 : 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>{sents[i]}</motion.span>
              </AnimatePresence>
              <span className="tts-bar"><motion.i animate={{ width: `${pct}%` }} transition={{ duration: 0.4, ease: "easeOut" }} /></span>
            </div>
            <span className="tts-n">{i + 1}/{sents.length}</span>
            <button className="tts-rate" onClick={nextRate} title="Speed">{rate}×</button>
            <button className="tts-b" onClick={stopSpeaking} title="Stop (Esc)"><Icon i={Cancel01Icon} size={13} /></button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Settings: which voice reads replies aloud, with a quick preview. */
export function VoiceSetting() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [cur, setCur] = useState(() => localStorage.getItem("zero.ttsVoice") ?? "");
  useEffect(() => { void listVoices().then((v) => { setVoices(v); if (!cur) void pickVoice().then((p) => p && setCur(p.name)); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (name: string) => { setCur(name); try { localStorage.setItem("zero.ttsVoice", name); } catch { /* private */ } };
  const sorted = [...voices].sort((a, b) => Number(/natural|neural|online/i.test(b.name)) - Number(/natural|neural|online/i.test(a.name)) || a.lang.localeCompare(b.lang));
  return (
    <div className="set-row"><div className="l"><div className="n">Reading voice</div><div className="d">Used when you read a reply aloud. Natural voices sound best.</div></div>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <select className="input" style={{ width: 220, height: 32 }} value={cur} onChange={(e) => choose(e.target.value)}>
          {sorted.map((v) => <option key={v.name} value={v.name}>{v.name.replace(/^Microsoft /, "").replace(/ - .*$/, "")} ({v.lang})</option>)}
        </select>
        <button className="btn sm" onClick={() => speak("voice-preview", "Hi, this is how Zero reads your replies aloud.")}>Preview</button>
      </div>
    </div>
  );
}
