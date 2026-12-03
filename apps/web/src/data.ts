import type { BrandId } from "./brand";

export type ProviderKey = "claude" | "codex" | "opencode" | "gemini" | "ollama";
export type Provider = { key: ProviderKey; name: string; brand: BrandId; desc: string; login: string; install: string };

export const PROVIDERS: Provider[] = [
  { key: "claude", name: "Claude Code", brand: "claudecode", desc: "Anthropic's agent. Uses your Claude plan or API key.", login: "claude  →  /login", install: "irm https://claude.ai/install.ps1 | iex" },
  { key: "codex", name: "ChatGPT", brand: "openai", desc: "OpenAI's coding agent from the ChatGPT app. Sign in with your ChatGPT plan.", login: "codex login", install: "npm i -g @openai/codex" },
  { key: "gemini", name: "Gemini CLI", brand: "geminicli", desc: "Google's agent. Google account or API key.", login: "gemini  →  sign in", install: "npm i -g @google/gemini-cli" },
  { key: "opencode", name: "OpenCode", brand: "opencode", desc: "Open agent, 75+ model providers and local models.", login: "opencode auth login", install: "npm i -g opencode-ai" },
  { key: "ollama", name: "Ollama", brand: "ollama", desc: "Run open models on this machine.", login: "ollama pull qwen3-coder", install: "winget install Ollama.Ollama" },
];

export type Model = { id: string; cli: string; name: string; provider: ProviderKey; brand: BrandId; note: string; tag?: "New" | "Fast" | "Local"; effort?: boolean };

export const MODELS: Model[] = [
  { id: "opus", cli: "opus", name: "Opus 5.5", provider: "claude", brand: "claude", note: "Hardest problems", effort: true },
  { id: "sonnet", cli: "sonnet", name: "Sonnet 5.5", provider: "claude", brand: "claude", note: "Everyday coding", effort: true },
  { id: "haiku", cli: "haiku", name: "Haiku 5.5", provider: "claude", brand: "claude", note: "Quick tasks", tag: "Fast" },
  { id: "gpt", cli: "", name: "GPT · Codex", provider: "codex", brand: "openai", note: "Your Codex model and plan", effort: true },
  { id: "gem-pro", cli: "gemini-3-pro", name: "Gemini 3 Pro", provider: "gemini", brand: "gemini", note: "2M context" },
  { id: "gem-flash", cli: "gemini-3-flash", name: "Gemini 3 Flash", provider: "gemini", brand: "gemini", note: "Fast", tag: "Fast" },
  { id: "kimi", cli: "opencode/kimi-k3", name: "Kimi K3", provider: "opencode", brand: "kimi", note: "Open weights", tag: "New" },
  { id: "qwen", cli: "opencode/qwen3-coder", name: "Qwen3 Coder", provider: "opencode", brand: "qwen", note: "Refactors" },
  { id: "deepseek", cli: "opencode/deepseek-v4", name: "DeepSeek V4", provider: "opencode", brand: "deepseek", note: "Low cost" },
  { id: "local", cli: "qwen3-coder:32b", name: "qwen3-coder 32B", provider: "ollama", brand: "ollama", note: "On this machine", tag: "Local" },
];

/** Auto is not a model: it routes each message to one of MODELS and to the plan with room left. */
export const AUTO: Model = { id: "auto", cli: "", name: "Auto", provider: "claude", brand: "auto", note: "Best model and plan for each message", effort: true };

export const EFFORTS = ["Low", "Medium", "High", "Max"] as const;
export type Effort = (typeof EFFORTS)[number];

export const THEMES = [
  { id: "light", name: "Light", bg: "#ffffff", side: "#f7f7f8", ink: "#0d0d0d" },
  { id: "paper", name: "Paper", bg: "#fbfaf7", side: "#f3f1ec", ink: "#1f1d1a" },
  { id: "dark", name: "Dark", bg: "#141416", side: "#0f0f11", ink: "#ededef" },
  { id: "graphite", name: "Graphite", bg: "#202125", side: "#1a1b1e", ink: "#e8e9ec" },
  { id: "midnight", name: "Midnight", bg: "#000000", side: "#000000", ink: "#e6e6e9" },
] as const;
export type ThemeId = (typeof THEMES)[number]["id"];

export const ACCENTS = [
  { id: "blue", c: "#1f6bff" }, { id: "indigo", c: "#5b5bf0" }, { id: "violet", c: "#8b5cf6" },
  { id: "pink", c: "#e5488f" }, { id: "orange", c: "#f2711c" }, { id: "graphite", c: "#6b6f76" },
] as const;
export type AccentId = (typeof ACCENTS)[number]["id"];

export const TAGS = [
  { id: "bug", label: "Bug", c: "#e5484d" }, { id: "feature", label: "Feature", c: "#1f6bff" },
  { id: "ui", label: "UI", c: "#8b5cf6" }, { id: "infra", label: "Infra", c: "#6b6f76" },
  { id: "research", label: "Research", c: "#f2711c" }, { id: "urgent", label: "Urgent", c: "#e5488f" },
] as const;

export const DEFAULT_RULES = [
  { id: "style", text: "Match the existing code style and patterns of the file you are editing.", on: true },
  { id: "small", text: "Keep diffs minimal; no unrelated refactors.", on: true },
  { id: "comments", text: "No comments that restate the code.", on: true },
  { id: "verify", text: "Run the typecheck and relevant tests before finishing.", on: true },
  { id: "deps", text: "Ask before adding a new dependency.", on: true },
  { id: "tests", text: "Add or update tests for behaviour you change.", on: false },
];

export type GenModel = { id: string; name: string; maker: string; kind: "image" | "video"; note: string; cost: string; speed: string; score: number };
export const GEN_MODELS: GenModel[] = [
  { id: "gpt-image", name: "GPT Image 2", maker: "OpenAI", kind: "image", note: "Best text and layout", cost: "$$", speed: "~8s", score: 9 },
  { id: "imagen", name: "Imagen 5", maker: "Google", kind: "image", note: "Photoreal, cheap", cost: "$", speed: "~5s", score: 8 },
  { id: "flux", name: "FLUX 2 Pro", maker: "Black Forest Labs", kind: "image", note: "Styles and detail", cost: "$$", speed: "~6s", score: 7 },
  { id: "veo", name: "Veo 4", maker: "Google", kind: "video", note: "Best motion and audio", cost: "$$$", speed: "~60s", score: 9 },
  { id: "sora", name: "Sora 3", maker: "OpenAI", kind: "video", note: "Long, coherent shots", cost: "$$$", speed: "~90s", score: 8 },
  { id: "kling", name: "Kling 3", maker: "Kuaishou", kind: "video", note: "Fast and cheap", cost: "$", speed: "~40s", score: 7 },
];

export const KEY_ACTIONS: { id: string; label: string; group: string }[] = [
  { id: "palette", label: "Search and commands", group: "General" },
  { id: "newThread", label: "New thread", group: "General" },
  { id: "closeTab", label: "Close tab", group: "Tabs" },
  { id: "nextTab", label: "Next tab", group: "Tabs" },
  { id: "prevTab", label: "Previous tab", group: "Tabs" },
  { id: "toggleSidebar", label: "Toggle sidebar", group: "Layout" },
  { id: "toggleDock", label: "Toggle side panel", group: "Layout" },
  { id: "terminal", label: "Open terminal", group: "Layout" },
  { id: "theme", label: "Light / dark", group: "Layout" },
  { id: "voice", label: "Dictate", group: "Composer" },
  { id: "askSelection", label: "Ask about selection", group: "Editor" },
  { id: "save", label: "Save file", group: "Editor" },
];
export const DEFAULT_KEYS: Record<string, string> = {
  palette: "Ctrl+K", newThread: "Ctrl+N", closeTab: "Ctrl+W", nextTab: "Ctrl+Tab", prevTab: "Ctrl+Shift+Tab",
  toggleSidebar: "Ctrl+B", toggleDock: "Ctrl+J", terminal: "Ctrl+`", theme: "Ctrl+Shift+L", voice: "Ctrl+Shift+Space",
  askSelection: "Ctrl+L", save: "Ctrl+S",
};
