// Auto's sorter: a small, fast model reads each message and says what kind of work it is (type, difficulty,
// long-running, would a small model do), and Auto routes on that. It uses the fastest sorter the user actually
// has, never assuming a Claude plan: an API key they gave Zero, a local Ollama model, or a signed-in CLI.
// Answers are cached by text, so the composer can sort while you type and sending reuses the answer.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { resolveBin, needsShell } = require("./agents/bins.cjs");
const { spawn } = require("node:child_process");

const TYPES = ["build", "fix", "review", "research", "write", "data", "design", "computer", "question", "chat"];
const SYSTEM = "You sort requests for a router. Output exactly one line: TYPE DIFFICULTY LONG CHEAP. Nothing else, ever. Never answer, discuss or ask about the request itself.";
const ask = (text, meta) => `TYPE: build (make new software, apps, sites) | fix (change or debug existing code) | review (read and critique code) | research (find and compare information) | write (prose, emails, docs) | data (analyse files, sheets, numbers) | design (UI, visuals, decks) | computer (operate apps or the desktop) | question (factual or how-to) | chat (small talk)
DIFFICULTY: 1 trivial … 5 hard multi-step engineering or deep reasoning.
LONG: y if it is likely more than ~10 minutes of autonomous work, else n.
CHEAP: y if a small fast model would do it just as well, else n.
Examples: "hey" -> chat 1 n y | "build a SaaS dashboard with Stripe billing and auth" -> build 4 y n | "what's the capital of Peru" -> question 1 n y
Context: ${String(meta?.mode || "chat")} mode, ${Number(meta?.files || 0)} attached files.
Request: <<<${String(text).slice(0, 3000)}>>>`;

/** "build 4 y n" (or JSON, or a chatty reply that still contains it) → a TaskClass. */
function parse(out) {
  const s = String(out || "").toLowerCase();
  try { const j = JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1)); if (TYPES.includes(j.type)) return { type: j.type, difficulty: Math.min(5, Math.max(1, Number(j.difficulty) || 2)), long: !!j.long, cheap_ok: !!j.cheap_ok }; } catch { /* not JSON */ }
  const m = s.match(new RegExp(`\\b(${TYPES.join("|")})\\b\\W+([1-5])\\W+(y|n|yes|no|true|false)\\W+(y|n|yes|no|true|false)`));
  if (!m) return null;
  const yes = (v) => v[0] === "y" || v === "true";
  return { type: m[1], difficulty: Number(m[2]), long: yes(m[3]), cheap_ok: yes(m[4]) };
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timed out")), ms))]);
async function post(url, headers, body, ms = 5000) {
  const r = await withTimeout(fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) }), ms);
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
}

// ---------- backends ----------

let keys = null; // set by configure()
let detectAuth = async () => false; // (agentId) => signed in?

const API = {
  "claude-api": { name: "Claude Haiku (your API key)", key: () => keys?.get("claude"), run: (k, p) => post("https://api.anthropic.com/v1/messages", { "x-api-key": k, "anthropic-version": "2023-06-01" }, { model: "claude-haiku-5-5", max_tokens: 16, system: SYSTEM, messages: [{ role: "user", content: p }] }).then((j) => j.content?.map((c) => c.text).join("")) },
  "gemini-api": { name: "Gemini Flash-Lite (your API key)", key: () => keys?.get("gemini"), run: (k, p) => post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent`, { "x-goog-api-key": k }, { systemInstruction: { parts: [{ text: SYSTEM }] }, contents: [{ role: "user", parts: [{ text: p }] }], generationConfig: { maxOutputTokens: 16, temperature: 0, thinkingConfig: { thinkingBudget: 0 } } }).then((j) => j.candidates?.[0]?.content?.parts?.map((x) => x.text).join("")) },
  "openai-api": { name: "GPT nano (your API key)", key: () => keys?.get("openai") || keys?.get("codex"), run: (k, p) => post("https://api.openai.com/v1/chat/completions", { authorization: `Bearer ${k}` }, { model: "gpt-5-nano", reasoning_effort: "minimal", max_completion_tokens: 200, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: p }] }).then((j) => j.choices?.[0]?.message?.content) },
  "openrouter-api": { name: "Gemini Flash-Lite (OpenRouter key)", key: () => keys?.get("opencode"), run: (k, p) => post("https://openrouter.ai/api/v1/chat/completions", { authorization: `Bearer ${k}` }, { model: "google/gemini-2.5-flash-lite", max_tokens: 16, temperature: 0, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: p }] }).then((j) => j.choices?.[0]?.message?.content) },
};

// Ollama: the smallest model that's pulled, kept loaded between messages.
let ollamaModel = null;
async function ollamaPick() {
  try {
    const r = await withTimeout(fetch("http://127.0.0.1:11434/api/tags"), 600);
    const ms = (await r.json()).models || [];
    const chat = ms.filter((m) => !/embed|vision|bge|nomic/i.test(m.name)).sort((a, b) => a.size - b.size);
    ollamaModel = chat[0]?.name ?? null;
  } catch { ollamaModel = null; }
  return ollamaModel;
}
const ollamaRun = (p) => post("http://127.0.0.1:11434/api/chat", {}, { model: ollamaModel, stream: false, think: false, keep_alive: "30m", options: { num_predict: 16, temperature: 0 }, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: p }] }, 8000).then((j) => j.message?.content);

function spawnBin(bin, args, opts) {
  const file = resolveBin(bin);
  const q = (a) => (/^[\w.:/\\=-]+$/.test(a) ? a : `"${String(a).replace(/"/g, '""')}"`);
  return needsShell(file) ? spawn(`"${file}"`, args.map(q), { ...opts, shell: true }) : spawn(file, args, opts);
}
const installed = (bin) => { try { const f = resolveBin(bin); return f !== bin && fs.existsSync(f); } catch { return false; } };
// Outside any repo, so the CLI doesn't pick up project instructions or memory.
const QUIET = path.join(os.tmpdir(), "zero-sorter");

/* Claude CLI on the user's plan. A process is started ahead of time and answers exactly one message (fresh
   context every time, nothing carried over); the next one is started as soon as it's taken. Thinking off and
   no tools or MCP servers: Haiku answers in ~0.7s, about 2s with the CLI around it. */
let spare = null, spareIdle = null;
function claudeProc() {
  try { fs.mkdirSync(QUIET, { recursive: true }); } catch { /* exists */ }
  const p = spawnBin("claude", ["-p", "--model", "haiku", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--tools", "", "--strict-mcp-config", "--no-session-persistence", "--effort", "low", "--system-prompt", SYSTEM],
    { cwd: QUIET, env: { ...process.env, MAX_THINKING_TOKENS: "0", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" }, windowsHide: true });
  const w = { p, buf: "", done: null };
  p.stdout.on("data", (d) => {
    w.buf += d; let i;
    while ((i = w.buf.indexOf("\n")) >= 0) {
      const line = w.buf.slice(0, i); w.buf = w.buf.slice(i + 1);
      try { const ev = JSON.parse(line); if (ev.type === "result") w.done?.(String(ev.result || "")); } catch { /* partial */ }
    }
  });
  p.on("close", () => { w.done?.(""); if (spare === w) spare = null; });
  p.on("error", () => {});
  return w;
}
function claudeWarm() {
  if (!spare || spare.p.exitCode !== null) spare = claudeProc();
  clearTimeout(spareIdle); spareIdle = setTimeout(() => { try { spare?.p.kill(); } catch { /* gone */ } spare = null; }, 15 * 60 * 1000);
}
function claudeRun(prompt, ms) {
  claudeWarm();
  const w = spare; spare = null;
  setTimeout(claudeWarm, 50); // the next message's process starts now
  return new Promise((resolve) => {
    const fin = (v) => { w.done = null; try { w.p.kill(); } catch { /* gone */ } resolve(v); };
    w.done = fin;
    w.p.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: prompt } }) + "\n");
    setTimeout(() => fin(""), ms);
  });
}

// One-shot CLIs: slower (they start fresh each time), used only when nothing faster is there.
function cliOnce(bin, args, input, ms) {
  return new Promise((resolve) => {
    let out = "";
    try { fs.mkdirSync(QUIET, { recursive: true }); } catch { /* exists */ }
    let p; try { p = spawnBin(bin, args, { cwd: QUIET, windowsHide: true }); } catch { resolve(""); return; }
    p.stdout.on("data", (d) => { out += d; });
    p.on("error", () => resolve(""));
    p.on("close", () => resolve(out));
    if (input != null) p.stdin.end(input);
    setTimeout(() => { try { p.kill(); } catch { /* gone */ } resolve(out); }, ms);
  });
}

/** Every sorter, fastest first. `available` is checked; Automatic uses the first available one. */
const SORTERS = [
  ...Object.entries(API).map(([id, a]) => ({ id, name: a.name, speed: "under a second", available: async () => !!a.key(), run: (p) => a.run(a.key(), p) })),
  { id: "ollama", name: "Ollama on this PC", speed: "about a second", available: async () => !!(await ollamaPick()), run: (p) => ollamaRun(p), label: () => (ollamaModel ? `${ollamaModel} on this PC` : "Ollama on this PC") },
  { id: "claude-cli", name: "Claude Haiku (your Claude plan)", speed: "about 2 seconds", available: async () => installed("claude") && (await detectAuth("claude")), run: (p) => claudeRun(p, 9000) },
  { id: "gemini-cli", name: "Gemini Flash (Gemini CLI)", speed: "5–10 seconds", available: async () => installed("gemini") && (await detectAuth("gemini")), run: (p) => cliOnce("gemini", ["-m", "gemini-3-flash", "-p", `${SYSTEM}\n\n${p}`], null, 15000) },
  { id: "codex-cli", name: "Codex (your ChatGPT plan)", speed: "5–10 seconds", available: async () => installed("codex") && (await detectAuth("codex")), run: (p) => cliOnce("codex", ["exec", "--skip-git-repo-check", "-c", "model_reasoning_effort=minimal", "-"], `${SYSTEM}\n\n${p}`, 20000) },
];

// Which sorters are there, re-checked at most once a minute (sign-ins and keys change).
let avail = null, availAt = 0, availing = null;
async function available(force = false) {
  if (!force && avail && Date.now() - availAt < 60000) return avail;
  if (availing) return availing;
  availing = Promise.all(SORTERS.map(async (s) => ((await s.available().catch(() => false)) ? s.id : null)))
    .then((ids) => { avail = ids.filter(Boolean); availAt = Date.now(); availing = null; return avail; });
  return availing;
}

let choice = "auto"; // or a sorter id the user picked in Settings
async function order() {
  const have = await available();
  const list = SORTERS.filter((s) => have.includes(s.id));
  const pick = list.find((s) => s.id === choice);
  return pick ? [pick, ...list.filter((s) => s !== pick)] : list;
}

const cache = new Map(); // key -> Promise<{cls, by, ms}>
// Keyed on the words and file count only, so what the composer sorted while typing is reused whatever the page.
const keyOf = (text, meta) => `${meta?.files || 0}|${String(text).trim()}`;

/** Sort a message. The same text asked again (typing, then sending) gets the same answer, at once. */
function classify(text, meta = {}) {
  if (meta.sorter) choice = meta.sorter;
  const k = keyOf(text, meta);
  if (cache.has(k)) return cache.get(k);
  const p = (async () => {
    const t0 = Date.now();
    const prompt = ask(text, meta);
    for (const s of (await order()).slice(0, 2)) { // the chosen one, and one fallback if it fails
      const cls = parse(await Promise.resolve(s.run(prompt)).catch(() => ""));
      if (cls) return { cls, by: s.id, ms: Date.now() - t0 };
    }
    return { cls: null, by: null, ms: Date.now() - t0 };
  })();
  cache.set(k, p);
  p.then((r) => { if (!r.cls) cache.delete(k); });
  if (cache.size > 60) cache.delete(cache.keys().next().value);
  return p;
}

/** What Settings shows: each sorter, whether it's there, and which one Automatic uses. */
async function list(force = false) {
  const have = await available(force);
  const auto = SORTERS.find((s) => have.includes(s.id))?.id ?? null;
  return { choice, auto, sorters: SORTERS.map((s) => ({ id: s.id, name: s.label?.() ?? s.name, speed: s.speed, available: have.includes(s.id) })) };
}

/** Get the first sorter ready (start the Claude process, load the Ollama model) so the first message is quick. */
async function warm() {
  const first = (await order())[0];
  if (first?.id === "claude-cli") claudeWarm();
  if (first?.id === "ollama" && ollamaModel) post("http://127.0.0.1:11434/api/generate", {}, { model: ollamaModel, keep_alive: "30m" }, 20000).catch(() => {});
}

function configure(o) { if (o.keys) keys = o.keys; if (o.signedIn) detectAuth = o.signedIn; if (o.choice) choice = o.choice; }
function dispose() { try { spare?.p.kill(); } catch { /* gone */ } }

module.exports = { configure, classify, list, warm, dispose, parse };
