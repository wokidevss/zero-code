/* Real brand marks (LobeHub icon set, MIT). Mono marks inherit currentColor. */
import claudeColor from "@lobehub/icons-static-svg/icons/claude-color.svg?raw";
import claudeCode from "@lobehub/icons-static-svg/icons/claudecode-color.svg?raw";
import openai from "@lobehub/icons-static-svg/icons/openai.svg?raw";
import codex from "@lobehub/icons-static-svg/icons/codex-color.svg?raw";
import opencode from "@lobehub/icons-static-svg/icons/opencode.svg?raw";
import gemini from "@lobehub/icons-static-svg/icons/gemini-color.svg?raw";
import geminiCli from "@lobehub/icons-static-svg/icons/geminicli-color.svg?raw";
import ollama from "@lobehub/icons-static-svg/icons/ollama.svg?raw";
import kimi from "@lobehub/icons-static-svg/icons/kimi-color.svg?raw";
import qwen from "@lobehub/icons-static-svg/icons/qwen-color.svg?raw";
import deepseek from "@lobehub/icons-static-svg/icons/deepseek-color.svg?raw";
import cursor from "@lobehub/icons-static-svg/icons/cursor.svg?raw";
import telegramRaw from "simple-icons/icons/telegram.svg?raw";
import grok from "@lobehub/icons-static-svg/icons/grok.svg?raw";
import openrouter from "@lobehub/icons-static-svg/icons/openrouter.svg?raw";
import cloudflare from "@lobehub/icons-static-svg/icons/cloudflare-color.svg?raw";
import vercel from "@lobehub/icons-static-svg/icons/vercel.svg?raw";
import github from "@lobehub/icons-static-svg/icons/github.svg?raw";

// Telegram's blue disc with the paper plane cut out of it.
const telegram = telegramRaw.replace("<svg ", '<svg fill="#26A5E4" height="1em" width="1em" ');
const auto = `<svg viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17.5 9.5 6h1L16 17.5"/><path d="M6.3 13h7.4"/><path d="M18.5 4.5v3M17 6h3"/></svg>`;

const SVG = {
  auto,
  claude: claudeColor, claudecode: claudeCode, openai, codex, opencode, gemini, geminicli: geminiCli,
  ollama, kimi, qwen, deepseek, grok, cursor, telegram, openrouter, cloudflare, vercel, github,
} as const;
export type BrandId = keyof typeof SVG;

const clean = (s: string) => s.replace(/<title>.*?<\/title>/, "").replace(/height="1em"/, 'height="100%"').replace(/width="1em"/, 'width="100%"');
const CACHE = Object.fromEntries(Object.entries(SVG).map(([k, v]) => [k, clean(v)])) as Record<BrandId, string>;

export function Brand({ id, size = 16, tile = false, className = "" }: { id: BrandId; size?: number; tile?: boolean; className?: string }) {
  const icon = <span className={`brand-ico ${className}`} style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: CACHE[id] }} />;
  if (!tile) return icon;
  const t = Math.round(size * 1.75);
  return (
    <span className="brand-tile" style={{ width: t, height: t, borderRadius: Math.round(t * 0.28) }}>
      {icon}
    </span>
  );
}
