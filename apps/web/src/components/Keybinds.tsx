import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RefreshIcon, Search01Icon, AlertCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore } from "../store";
import { KEY_ACTIONS, DEFAULT_KEYS } from "../data";
import { comboFromEvent, keyParts } from "../keys";
import { spring } from "../ui";

/** woki keycaps: they travel down while the matching physical key is held. */
function Keycaps({ held, combo }: { held: Set<string>; combo: string | null }) {
  const parts = combo ? keyParts(combo) : [];
  const show = parts.length ? parts : ["Ctrl", "Shift", "K"];
  return (
    <div className="ui-keys">
      {show.map((k, i) => {
        const down = held.has(k.toLowerCase()) || (k === "Ctrl" && (held.has("control") || held.has("meta")));
        return (
          <motion.span key={k + i} className={`ui-key ${k.length > 3 ? "ui-key--wide" : ""} ${k.startsWith("Enter") ? "ui-key--enter" : ""} ${down ? "down" : ""} ${parts.length ? "" : "ghost"}`}
            initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: i * 0.03 }}>
            {k === "Ctrl" ? "ctrl" : k.toLowerCase()}
          </motion.span>
        );
      })}
    </div>
  );
}

function Recorder({ action, onDone }: { action: string; onDone: () => void }) {
  const { keybinds, setKeybind } = useStore();
  const [held, setHeld] = useState<Set<string>>(new Set());
  const [combo, setCombo] = useState<string | null>(null);
  const label = KEY_ACTIONS.find((a) => a.id === action)?.label;
  const clash = combo && Object.entries(keybinds).find(([a, c]) => a !== action && c.toLowerCase() === combo.toLowerCase());

  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === "Escape" && !e.ctrlKey && !e.shiftKey) return onDone();
      setHeld((h) => new Set(h).add(e.key.toLowerCase()));
      const c = comboFromEvent(e);
      if (c) setCombo(c);
    };
    const up = (e: KeyboardEvent) => setHeld((h) => { const n = new Set(h); n.delete(e.key.toLowerCase()); return n; });
    window.addEventListener("keydown", dn, true);
    window.addEventListener("keyup", up, true);
    return () => { window.removeEventListener("keydown", dn, true); window.removeEventListener("keyup", up, true); };
  }, [onDone]);

  return (
    <motion.div className="kb-recorder" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring}>
      <div className="kb-rec-in">
        <div className="kb-rec-h">Press the new shortcut for <b>{label}</b></div>
        <Keycaps held={held} combo={combo} />
        <AnimatePresence>{clash && <motion.div className="kb-clash" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Icon i={AlertCircleIcon} size={13} /> Already used by {KEY_ACTIONS.find((a) => a.id === clash[0])?.label}. Saving swaps them.</motion.div>}</AnimatePresence>
        <div className="kb-rec-act">
          <button className="btn ghost" onClick={onDone}>Cancel</button>
          <button className="btn ink" disabled={!combo} onClick={() => { if (!combo) return; if (clash) setKeybind(clash[0], keybinds[action]); setKeybind(action, combo); onDone(); }}>Save shortcut</button>
        </div>
      </div>
    </motion.div>
  );
}

export function Keybinds() {
  const { keybinds, setKeybind, set } = useStore();
  const [editing, setEditing] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const groups = [...new Set(KEY_ACTIONS.map((a) => a.group))];
  const list = KEY_ACTIONS.filter((a) => !q || a.label.toLowerCase().includes(q.toLowerCase()) || (keybinds[a.id] ?? "").toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="set-title"><h1>Keyboard</h1><button className="btn" onClick={() => set({ keybinds: { ...DEFAULT_KEYS } })}><Icon i={RefreshIcon} size={13} /> Reset all</button></div>
      <div className="search-field"><Icon i={Search01Icon} size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shortcuts" /></div>
      {groups.map((g) => {
        const items = list.filter((a) => a.group === g);
        if (!items.length) return null;
        return (
          <div key={g} className="set-sec">
            <div className="h">{g}</div>
            <div className="set-card">
              {items.map((a) => (
                <div key={a.id}>
                  <button className={`set-row kb-row ${editing === a.id ? "on" : ""}`} onClick={() => setEditing(editing === a.id ? null : a.id)}>
                    <div className="l"><div className="n">{a.label}</div></div>
                    <span className="kb-keys">{keyParts(keybinds[a.id] ?? "").map((k, i) => <kbd key={i} className="ui-kbd">{k === "Ctrl" ? "ctrl" : k.toLowerCase()}</kbd>)}</span>
                    {keybinds[a.id] !== DEFAULT_KEYS[a.id] && <span className="kb-reset" onClick={(e) => { e.stopPropagation(); setKeybind(a.id, DEFAULT_KEYS[a.id]); }} title="Reset"><Icon i={RefreshIcon} size={12} /></span>}
                  </button>
                  <AnimatePresence>{editing === a.id && <Recorder action={a.id} onDone={() => setEditing(null)} />}</AnimatePresence>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
