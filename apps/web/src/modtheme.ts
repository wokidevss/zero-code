/* Build a complete, consistent token set from a small palette, so a mod never mixes its own
   colours with leftovers from the light or dark theme underneath. Also checks contrast. */

export type Palette = { base: "dark" | "light"; bg: string; ink?: string; accent: string; surface?: string; side?: string };

type RGB = [number, number, number];
const hex = (h: string): RGB => {
  let s = h.trim().replace(/^#/, "");
  if (s.length === 3) s = s.split("").map((c) => c + c).join("");
  const n = parseInt(s.slice(0, 6), 16);
  return Number.isNaN(n) ? [128, 128, 128] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = ([r, g, b]: RGB) => "#" + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const mix = (a: string, b: string, t: number) => { const x = hex(a), y = hex(b); return toHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); };
const rgba = (h: string, a: number) => { const [r, g, b] = hex(h); return `rgba(${r}, ${g}, ${b}, ${a})`; };
const lum = (h: string) => { const c = hex(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const isHex = (s?: string) => Boolean(s && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.trim()));

export function derive(p: Palette): Record<string, string> {
  const dark = p.base === "dark";
  const bg = isHex(p.bg) ? p.bg : dark ? "#141416" : "#ffffff";
  const ink = isHex(p.ink) ? p.ink! : dark ? mix(bg, "#ffffff", 0.92) : mix(bg, "#000000", 0.92);
  const ac = isHex(p.accent) ? p.accent : "#1f6bff";
  const toward = dark ? "#ffffff" : "#000000";
  const panel = isHex(p.surface) ? p.surface! : dark ? mix(bg, "#ffffff", 0.035) : bg;
  const side = isHex(p.side) ? p.side! : dark ? mix(bg, "#000000", 0.25) : mix(bg, "#000000", 0.025);
  // Accent text must stay readable on the background; nudge it if not.
  let acText = ac;
  for (let i = 0; i < 8 && contrast(acText, bg) < 3.2; i++) acText = mix(acText, toward, 0.15);
  const onAc = contrast("#ffffff", ac) >= contrast("#0b0b0c", ac) ? "#ffffff" : "#0b0b0c";
  return {
    "--bg": bg, "--side": side, "--panel": panel, "--raise": dark ? mix(panel, "#ffffff", 0.025) : panel,
    "--sunk": mix(bg, toward, dark ? 0.06 : 0.045), "--sunk-2": mix(bg, toward, dark ? 0.1 : 0.075),
    "--hover": rgba(dark ? "#ffffff" : ink, dark ? 0.055 : 0.045), "--press": rgba(dark ? "#ffffff" : ink, dark ? 0.09 : 0.08),
    "--line": rgba(dark ? "#ffffff" : ink, dark ? 0.07 : 0.08), "--line-2": rgba(dark ? "#ffffff" : ink, dark ? 0.12 : 0.14),
    "--ink": ink, "--ink-2": mix(ink, bg, 0.3), "--ink-3": mix(ink, bg, 0.5), "--ink-4": mix(ink, bg, 0.72), "--on-ink": bg,
    "--ac": acText, "--ac-2": mix(acText, toward, 0.12), "--on-ac": onAc,
    "--add": dark ? "#46c787" : "#138a4a", "--add-soft": dark ? "rgba(70, 199, 135, 0.12)" : "rgba(19, 138, 74, 0.09)",
    "--del": dark ? "#f2727a" : "#d1343f", "--del-soft": dark ? "rgba(242, 114, 122, 0.12)" : "rgba(209, 52, 63, 0.08)",
    "--warn": dark ? "#e8a94e" : "#c27a12", "--warn-soft": dark ? "rgba(232, 169, 78, 0.12)" : "rgba(194, 122, 18, 0.1)",
    "--sh-1": dark ? "0 1px 2px rgba(0, 0, 0, 0.4)" : "0 1px 2px rgba(0, 0, 0, 0.05)",
    "--sh-2": dark ? "0 0 0 1px var(--line), 0 2px 10px rgba(0, 0, 0, 0.3)" : "0 0 0 1px var(--line), 0 2px 8px rgba(0, 0, 0, 0.04)",
    "--sh-pop": dark ? "0 0 0 1px var(--line-2), 0 18px 50px rgba(0, 0, 0, 0.6), 0 2px 8px rgba(0, 0, 0, 0.3)" : "0 0 0 1px var(--line-2), 0 12px 40px rgba(0, 0, 0, 0.12), 0 2px 6px rgba(0, 0, 0, 0.05)",
    "--code-kw": dark ? "#c49bff" : "#8a3ffc", "--code-str": dark ? "#8fd19e" : "#1a7f37", "--code-fn": dark ? mix(acText, "#ffffff", 0.25) : mix(acText, "#000000", 0.1),
    "--code-com": mix(ink, bg, 0.55), "--code-num": dark ? "#f2b27a" : "#b5560b", "--code-tag": dark ? "#ff8f86" : "#c0362c", "--code-prop": dark ? "#79c7e8" : "#0b6e99",
    "color-scheme": dark ? "dark" : "light",
  };
}

/** Problems a person would notice: unreadable text, invisible accents, washed-out surfaces. */
export function audit(t: Record<string, string>) {
  const out: string[] = [];
  const pairs: [string, string, number, string][] = [["--ink", "--bg", 7, "main text on the background"], ["--ink", "--panel", 7, "text on cards and the composer"], ["--ink-2", "--bg", 4.5, "secondary text"], ["--ink-3", "--bg", 2.8, "muted labels"], ["--ac", "--bg", 3, "links and the accent colour"], ["--ink", "--side", 7, "sidebar text"]];
  for (const [a, b, min, what] of pairs) {
    if (!isHex(t[a]) || !isHex(t[b])) continue;
    const c = contrast(t[a], t[b]);
    if (c < min) out.push(`${what}: contrast ${c.toFixed(1)}:1 (needs ${min}:1). Change ${a} or ${b}.`);
  }
  if (isHex(t["--bg"]) && isHex(t["--panel"]) && contrast(t["--bg"], t["--panel"]) > 1.6) out.push("Cards stand out too much from the background; keep --panel within a few shades of --bg.");
  return out;
}
