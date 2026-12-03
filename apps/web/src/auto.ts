/* Auto: pick the model and the subscription for each message.
   1. Size the task from the prompt and attachments (light / standard / deep).
   2. Walk that tier's preferred models; for each, take the signed-in account with the most headroom.
   3. Skip accounts that are nearly out, so work moves to another plan before you hit a wall. */
import { MODELS, type Model } from "./data";
import type { AccountUse, UsageSummary } from "./components/Usage";
import type { Account, Attachment } from "./store";

export type Tier = "light" | "standard" | "deep";
export type AutoPick = { model: string; accountId: string; accountLabel: string; tier: Tier; reason: string; left: number | null };

const DEEP = /\b(architect|architecture|design (a|the)|refactor|rewrite|migrat|debug|investigat|root cause|race condition|memory leak|security|vulnerab|performance|optimi[sz]e|plan (out|the)|from scratch|end[- ]to[- ]end|multi[- ]?file|across the (code|repo)|build (an?|the|me) (app|site|website|feature|dashboard|game|api|backend))/i;
const LIGHT = /\b(rename|typo|spelling|format|reformat|lint|comment|docstring|quick|small|tiny|one[- ]liner|translate|summari[sz]e|what (is|does)|explain (this|the) (line|error)|bump|version)\b/i;

export function sizeTask(prompt: string, files: Attachment[] = []): Tier {
  const len = prompt.trim().length;
  const code = (prompt.match(/```/g)?.length ?? 0) / 2;
  if (DEEP.test(prompt) || len > 1400 || files.length > 3 || code > 2) return "deep";
  if ((LIGHT.test(prompt) && len < 240 && !files.length) || (len < 50 && !code && !files.length)) return "light";
  return "standard";
}

const ORDER: Record<Tier, string[]> = {
  deep: ["opus", "gpt", "sonnet"],
  standard: ["sonnet", "gpt", "opus"],
  light: ["haiku", "sonnet", "gpt"],
};
const TIER_WORD: Record<Tier, string> = { deep: "Complex task", standard: "Everyday task", light: "Quick task" };

/** Headroom left on the windows that matter for this model (Opus also has its own weekly cap). */
function left(a: AccountUse | undefined, model: Model) {
  if (!a || !a.windows.length) return null;
  const ws = a.windows.filter((w) => !(w.id === "seven_day_opus" && model.id !== "opus") && !(w.id === "seven_day_sonnet" && model.id !== "sonnet"));
  return Math.max(0, 100 - Math.max(...ws.map((w) => w.used)));
}

/* ---------- smart routing: a small model classifies, then models are scored on strengths, usage and cost ---------- */
export type TaskClass = { type: "build" | "fix" | "review" | "research" | "write" | "data" | "design" | "computer" | "question" | "chat"; difficulty: number; long?: boolean; cheap_ok?: boolean };
export type AutoBias = "quality" | "balanced" | "save";
// How good each model is at each kind of work (0–10). Codex leads long autonomous coding; Claude leads design and
// careful reasoning; small models are plenty for quick questions and chat.
const STRENGTH: Record<string, Partial<Record<TaskClass["type"], number>>> = {
  opus: { build: 9, fix: 9, review: 9.5, research: 8.5, write: 9, data: 8, design: 9.5, computer: 8.5, question: 8, chat: 7 },
  sonnet: { build: 8.5, fix: 8.5, review: 8, research: 8, write: 8.5, data: 7.5, design: 8.5, computer: 8.5, question: 8, chat: 8 },
  haiku: { build: 5, fix: 5.5, review: 5.5, research: 6, write: 6.5, data: 5.5, design: 5, computer: 5, question: 7.5, chat: 8.5 },
  gpt: { build: 9.5, fix: 9, review: 8.5, research: 7.5, write: 7, data: 8.5, design: 6.5, computer: 7.5, question: 7.5, chat: 6.5 },
  "gem-pro": { build: 7.5, fix: 7.5, review: 7.5, research: 8.5, write: 7.5, data: 8.5, design: 6.5, computer: 5, question: 8, chat: 7 },
  "gem-flash": { build: 5, fix: 5, review: 5, research: 6.5, write: 6.5, data: 6, design: 4.5, computer: 4, question: 7.5, chat: 8 },
  kimi: { build: 7, fix: 7, review: 6.5, research: 6, write: 6.5, data: 6.5, design: 5.5, question: 7, chat: 7 },
  qwen: { build: 7, fix: 7.5, review: 6.5, research: 5, write: 5.5, data: 6, design: 5, question: 6.5, chat: 6 },
  deepseek: { build: 7, fix: 7, review: 7, research: 6, write: 6.5, data: 7, design: 5, question: 7, chat: 7 },
};
// Rough usage cost per message, relative.
const COST: Record<string, number> = { opus: 3, sonnet: 1.5, haiku: 0.35, gpt: 1.5, "gem-pro": 1.2, "gem-flash": 0.3, kimi: 0.6, qwen: 0.5, deepseek: 0.4, local: 0 };
const TYPE_WORD: Record<TaskClass["type"], string> = { build: "Building", fix: "Fixing code", review: "Code review", research: "Research", write: "Writing", data: "Data work", design: "Design", computer: "Computer use", question: "Quick question", chat: "Chat" };

/** Pick the best model and plan for a classified task. */
export function routeClass(cls: TaskClass, usage: UsageSummary | undefined, extra: Account[], installed: (provider: string) => boolean, bias: AutoBias = "balanced"): AutoPick | null {
  const d = Math.max(1, Math.min(5, Math.round(cls.difficulty || 3)));
  const costW = (bias === "quality" ? 0.4 : bias === "save" ? 3.5 : 1.4) * (d <= 2 || cls.cheap_ok ? 2.2 : d >= 4 ? 0.5 : 1);
  const qualW = d >= 4 ? 1.6 : d <= 2 ? 0.7 : 1;
  const tier: Tier = d >= 4 ? "deep" : d <= 2 ? "light" : "standard";
  const opts: (AutoPick & { score: number })[] = [];
  for (const m of MODELS) {
    const st = STRENGTH[m.id]?.[cls.type]; if (st == null || !installed(m.provider)) continue;
    const accts = [{ id: m.provider, label: "Default" }, ...extra.filter((a) => a.agent === m.provider).map((a) => ({ id: a.id, label: a.label }))];
    for (const acc of accts) {
      const use = usage?.accounts?.find((u) => u.id === acc.id);
      if (use && !use.signedIn) continue;
      const l = left(use, m);
      if (l !== null && l < 5) continue;
      let score = st * 10 * qualW - (COST[m.id] ?? 1) * 10 * costW;
      if (cls.long && m.id === "gpt") score += 12; // long autonomous coding runs are Codex's strength
      if (l !== null) score += Math.min(l, 50) * 0.35 - (l < 15 ? 30 : 0);
      else score += 8;
      opts.push({ model: m.id, accountId: acc.id, accountLabel: acc.label, tier, left: l, score, reason: "" });
    }
  }
  const best = opts.sort((a, b) => b.score - a.score)[0];
  if (!best) return null;
  const m = MODELS.find((x) => x.id === best.model)!;
  const where = best.accountLabel === "Default" ? "" : ` on ${best.accountLabel}`;
  const room = best.left === null ? "" : `, ${best.left}% of the plan left`;
  const lvl = ["", "trivial", "easy", "moderate", "hard", "very hard"][d];
  return { ...best, reason: `${TYPE_WORD[cls.type]}, ${lvl}${cls.long ? ", long-running" : ""} → ${m.name}${where}${room}.` };
}

type SorterApi = { classify?: (t: string, m: unknown) => Promise<TaskClass | null>; sorterWarm?: () => Promise<void> };
const sorterApi = () => (window.zero as unknown as { agents?: SorterApi } | undefined)?.agents;

/** Ask the small model to sort the message (with a short deadline); fall back to the keyword heuristic.
    If the composer already sorted these words while they were typed, the answer is there at once. */
export async function classify(prompt: string, files: Attachment[] | undefined, mode: string, sorter?: string): Promise<TaskClass | null> {
  const api = sorterApi()?.classify;
  if (!api) return null;
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 8000));
  try { return await Promise.race([api(prompt, { mode, files: files?.length ?? 0, sorter }), timeout]); } catch { return null; }
}

/** Sort while typing: called by the composer after a short pause, so sending doesn't wait.
    One at a time; if the words changed meanwhile, the latest words are sorted next (never a backlog). */
let busy = false, next: [string, number, string, string | undefined] | null = null;
export function preclassify(text: string, files: number, mode: string, sorter?: string) {
  const t = text.trim();
  if (t.length < 8 || t.startsWith("/")) return;
  const api = sorterApi()?.classify;
  if (!api) return;
  if (busy) { next = [t, files, mode, sorter]; return; }
  busy = true;
  void api(t, { mode, files, sorter }).catch(() => null).finally(() => {
    busy = false;
    const n = next; next = null;
    if (n && n[0] !== t) preclassify(...n);
  });
}
let warmedAt = 0;
/** Typing started: make sure the sorter is ready (it rests after 15 idle minutes). */
export function warmSorter() {
  if (Date.now() - warmedAt < 60000) return;
  warmedAt = Date.now();
  void sorterApi()?.sorterWarm?.()?.catch(() => {});
}

export function routeAuto(prompt: string, files: Attachment[] | undefined, usage: UsageSummary | undefined, extra: Account[], installed: (provider: string) => boolean): AutoPick {
  const tier = sizeTask(prompt, files);
  const options: (AutoPick & { score: number })[] = [];
  ORDER[tier].forEach((id, rank) => {
    const m = MODELS.find((x) => x.id === id);
    if (!m || !installed(m.provider)) return;
    const accts = [{ id: m.provider, label: "Default" }, ...extra.filter((a) => a.agent === m.provider).map((a) => ({ id: a.id, label: a.label }))];
    for (const acc of accts) {
      const use = usage?.accounts?.find((u) => u.id === acc.id);
      if (use && !use.signedIn) continue;
      const l = left(use, m);
      if (l !== null && l < 5) continue; // effectively out until it resets
      // Prefer the tier's first choice, but trade down a rank when it would leave less than ~15% headroom.
      const score = (3 - rank) * 30 + (l === null ? 40 : Math.min(l, 60)) - (l !== null && l < 15 ? 45 : 0);
      options.push({ model: m.id, accountId: acc.id, accountLabel: acc.label, tier, left: l, score, reason: "" });
    }
  });
  const best = options.sort((a, b) => b.score - a.score)[0];
  if (!best) {
    const fallback = MODELS.find((m) => installed(m.provider)) ?? MODELS[0];
    return { model: fallback.id, accountId: fallback.provider, accountLabel: "Default", tier, left: null, reason: "Every plan is near its limit, so this uses the first available model." };
  }
  const m = MODELS.find((x) => x.id === best.model)!;
  const where = best.accountLabel === "Default" ? "" : ` on ${best.accountLabel}`;
  const room = best.left === null ? "" : `, ${best.left}% of the plan left`;
  return { ...best, reason: `${TIER_WORD[tier]} → ${m.name}${where}${room}.` };
}
