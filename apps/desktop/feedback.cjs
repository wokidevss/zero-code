// Ratings on Zero's replies (thumbs up/down with reasons), kept locally in ~/.zero/feedback.jsonl.
// When learning is on (the default), a background pass reviews new ratings with a small model and rewrites a
// short list of guidance that rides along with every run, so replies drift toward what the user likes.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");

const DIR = path.join(os.homedir(), ".zero");
const LOG = path.join(DIR, "feedback.jsonl");
const LEARNED = path.join(DIR, "learned.json");
const readAll = () => { try { return fs.readFileSync(LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
const learned = () => { try { return JSON.parse(fs.readFileSync(LEARNED, "utf8")); } catch { return { rules: [], reviewed: [], at: 0 }; } };
const saveLearned = (l) => { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(LEARNED, JSON.stringify(l, null, 2)); };

let reviewing = false, timer = null;

/** Record (or replace) a rating for one reply. */
function add(f) {
  fs.mkdirSync(DIR, { recursive: true });
  const items = readAll().filter((x) => x.turnId !== f.turnId);
  if (f.rating) items.push({ id: crypto.randomUUID(), at: Date.now(), turnId: f.turnId, rating: f.rating, reasons: (f.reasons || []).slice(0, 6), note: String(f.note || "").slice(0, 600), model: f.model, mode: f.mode, prompt: String(f.prompt || "").slice(0, 1200), reply: String(f.reply || "").slice(0, 2000), tools: (f.tools || []).slice(0, 20) });
  fs.writeFileSync(LOG, items.map((x) => JSON.stringify(x)).join("\n") + (items.length ? "\n" : ""));
  return { ok: true, count: items.length };
}

function stats() { const all = readAll(); const l = learned(); return { count: all.length, up: all.filter((x) => x.rating === "up").length, down: all.filter((x) => x.rating === "down").length, pending: all.filter((x) => !l.reviewed.includes(x.id)).length, rules: l.rules, at: l.at }; }
function clear() { try { fs.unlinkSync(LOG); } catch { /* none */ } saveLearned({ rules: [], reviewed: [], at: 0 }); return stats(); }

/** Guidance for every run, from the user's ratings. Empty until there is something learned. */
function rules() { const r = learned().rules; return r.length ? `What this user has liked and disliked in past replies (from their ratings; follow it):\n${r.map((x) => `  - ${x}`).join("\n")}` : ""; }

/** Review new ratings in the background: at least 2 new, or 1 new that is a thumbs down with a note. */
function schedule(enabled = true) {
  if (!enabled) return;
  clearTimeout(timer);
  timer = setTimeout(() => void review(), 20000);
}
async function review(force = false) {
  if (reviewing) return stats();
  const l = learned();
  const fresh = readAll().filter((x) => !l.reviewed.includes(x.id));
  if (!fresh.length || (!force && fresh.length < 2 && !fresh.some((x) => x.rating === "down" && x.note))) return stats();
  reviewing = true;
  try {
    const sample = fresh.slice(-30).map((x, i) => `#${i + 1} ${x.rating === "up" ? "LIKED" : "DISLIKED"}${x.reasons?.length ? ` (${x.reasons.join(", ")})` : ""}${x.note ? ` note: "${x.note}"` : ""} [${x.mode || "chat"}, ${x.model || "?"}]\nUser asked: ${x.prompt.slice(0, 400)}\nReply began: ${x.reply.slice(0, 500)}`).join("\n\n");
    const prompt = `You maintain a short style guide for an AI assistant, learned from one user's thumbs up/down ratings.\n\nCurrent guide:\n${l.rules.length ? l.rules.map((r) => `- ${r}`).join("\n") : "(empty)"}\n\nNew ratings:\n${sample}\n\nRewrite the guide: at most 10 bullets, each one short, specific and actionable (what to do or avoid, e.g. "Lead with the answer; skip preambles"). Keep rules the new ratings don't contradict, merge duplicates, drop anything one-off or about a specific task. Output only the bullets, one per line, starting with "- ". If nothing general can be learned, output the current guide unchanged.`;
    const out = await require("./agents/adapters.cjs").quickText(prompt, {}, 90000);
    const next = String(out || "").split("\n").map((s) => s.replace(/^\s*[-*•]\s*/, "").trim()).filter((s) => s && s.length < 220).slice(0, 10);
    saveLearned({ rules: next.length ? next : l.rules, reviewed: [...l.reviewed, ...fresh.map((x) => x.id)].slice(-2000), at: Date.now() });
  } catch { /* try again next time */ } finally { reviewing = false; }
  return stats();
}

module.exports = { add, stats, clear, rules, review, schedule };
