/* Keybinds as "Ctrl+Shift+K" strings. */
const MOD_KEYS = new Set(["Control", "Shift", "Alt", "Meta"]);

export function comboFromEvent(e: KeyboardEvent | React.KeyboardEvent): string | null {
  if (MOD_KEYS.has(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("Ctrl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  const k = e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  parts.push(k === "`" || k === "~" ? "`" : k);
  return parts.join("+");
}

export const keyParts = (combo: string) => combo.split("+").map((k) => (k === "Ctrl" ? "Ctrl" : k === "Shift" ? "Shift" : k === "Alt" ? "Alt" : k === "Space" ? "Space" : k === "Tab" ? "Tab" : k === "Enter" ? "Enter ↵" : k));

/** Which action a key event triggers, if any. */
export function actionFor(e: KeyboardEvent, binds: Record<string, string>): string | null {
  const c = comboFromEvent(e);
  if (!c) return null;
  for (const [action, combo] of Object.entries(binds)) if (combo.toLowerCase() === c.toLowerCase()) return action;
  return null;
}
