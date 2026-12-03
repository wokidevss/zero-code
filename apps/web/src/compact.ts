/* Context compaction: estimate how full a thread's context is, and build what a fresh session
   needs to continue (a summary of the earlier conversation plus the recent turns verbatim). */
import type { Thread, AiTurn } from "./store";

export type Compaction = { status: "running" | "done" | "error"; summary: string; upto: number; at: number; before: number; after?: number; auto?: boolean; error?: string };

const WINDOW: Record<string, number> = { claude: 200_000, codex: 272_000, gemini: 1_000_000, opencode: 128_000, ollama: 32_000 };
export const windowOf = (provider: string) => WINDOW[provider] ?? 128_000;
const OVERHEAD = 15_000; // system prompt, tool definitions, project rules

const turnText = (t: Thread["turns"][number]) => {
  if (t.role === "user") return t.text;
  return (t as AiTurn).blocks.map((b) => (b.k === "text" || b.k === "thinking" ? b.text : b.k === "tool" ? `${b.name} ${JSON.stringify(b.input).slice(0, 400)} ${b.output ?? ""}` : "")).join("\n");
};

/** Rough tokens in the live context: everything since the last compaction, plus its summary. */
export function contextTokens(t: Thread & { compact?: Compaction }) {
  const from = t.compact?.status === "done" ? t.compact.upto : 0;
  const chars = t.turns.slice(from).reduce((n, x) => n + turnText(x).length, 0) + (t.compact?.status === "done" ? t.compact.summary.length : 0);
  return Math.round(chars / 3.5) + OVERHEAD;
}

/** The transcript handed to the summariser: user words verbatim, tool use condensed. */
export function transcript(t: Thread, upto: number) {
  return t.turns.slice(0, upto).map((x) => {
    if (x.role === "user") return `## User\n${x.text}`;
    const a = x as AiTurn;
    const tools = a.blocks.filter((b) => b.k === "tool").map((b) => b.k === "tool" ? `- ${b.name}: ${String(b.input.command ?? b.input.file_path ?? b.input.path ?? b.input.url ?? b.input.query ?? JSON.stringify(b.input)).slice(0, 160)}${b.ok === false ? " (failed)" : ""}` : "").join("\n");
    const text = a.blocks.filter((b) => b.k === "text").map((b) => (b.k === "text" ? b.text : "")).join("\n");
    return `## Assistant\n${tools ? `Actions:\n${tools}\n` : ""}${text.slice(0, 6000)}`;
  }).join("\n\n").slice(-180_000);
}

export const SUMMARY_PROMPT = (body: string) => `You are compacting a long working session so it can continue in a fresh context. Write a dense, faithful summary another agent can pick up from without the original messages.

Use exactly these sections (Markdown headings), omitting any that are empty:
## Goal
## Decisions and constraints
## Work done
(files created or changed, with paths; commands run and their outcome)
## Current state
## Open tasks
## Key facts
(names, IDs, URLs, numbers, user preferences; copy them exactly)

Rules: keep every concrete detail that could matter later; drop chit-chat and repeated attempts; no preamble; under 900 words.

<conversation>
${body}
</conversation>`;

/** First message of a fresh session after compaction. */
export function resumePrompt(t: Thread & { compact?: Compaction }, next: string) {
  const c = t.compact!;
  const recent = t.turns.slice(c.upto).map((x) => `${x.role === "user" ? "User" : "Assistant"}: ${turnText(x).slice(0, 4000)}`).join("\n\n");
  return `<conversation_summary>\n${c.summary.trim()}\n</conversation_summary>\n${recent ? `\n<recent_messages>\n${recent}\n</recent_messages>\n` : ""}\nContinue the conversation above. The user's new message:\n\n${next}`;
}

/** Every file the user attached anywhere in the thread, newest last, de-duplicated. */
export function attachmentsOf(t: Thread) {
  const seen = new Map<string, string>();
  for (const x of t.turns) if (x.role === "user") for (const f of (x as { files?: { name: string; path: string }[] }).files ?? []) seen.set(f.path, f.name);
  return [...seen.entries()].map(([path, name]) => ({ path, name }));
}

/** Files the agents created or changed in this thread. */
export function touchedFiles(t: Thread) {
  const out = new Set<string>();
  for (const x of t.turns) if (x.role === "assistant") for (const b of (x as AiTurn).blocks) if (b.k === "tool" && /^(Edit|MultiEdit|Write)$/.test(b.name) && b.ok !== false && b.input.file_path) out.add(String(b.input.file_path));
  return [...out].slice(-40);
}

/** First message of a fresh session when the previous one can't be resumed (another agent took over,
    a different account, or no saved session): the conversation so far, condensed, so nothing is lost. */
export function handoverPrompt(t: Thread, next: string) {
  const prior = t.turns.slice(0, -2); // the new user turn and its empty reply are already in the thread
  if (!prior.length) return next;
  const body = transcript({ ...t, turns: prior }, prior.length).slice(-24_000);
  const files = attachmentsOf({ ...t, turns: prior });
  const touched = touchedFiles({ ...t, turns: prior });
  return `You are continuing an ongoing conversation in Zero; earlier turns may have been handled by another agent. Here is what happened so far.

<conversation_so_far>
${body}
</conversation_so_far>
${files.length ? `\nFiles the user attached earlier (still available; read them when relevant):\n${files.map((f) => `- ${f.path}`).join("\n")}\n` : ""}${touched.length ? `\nFiles created or changed so far:\n${touched.map((p) => `- ${p}`).join("\n")}\n` : ""}
Continue from here. The user's new message:

${next}`;
}
