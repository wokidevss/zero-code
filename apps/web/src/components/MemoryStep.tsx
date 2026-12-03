/* Memory in the conversation: a quiet row when the agent checks memory, and a card when it
   saves something, so you always see what it learned and can take it back. */
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight01Icon, Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { memoryApi } from "../bridge";
import { useStore, type Block } from "../store";
import { Shimmer } from "../effects";
import { spring } from "../ui";

type ToolB = Extract<Block, { k: "tool" }>;

/** A small two-lobe mark for memory, drawn to match the step nubs. */
export function MemoryGlyph({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M8 3.2c-1-1.3-3.6-1.2-4.3.7-1.6.3-2.2 2.3-1.1 3.4-.7 1.5.4 3.3 2 3.2.4 1.6 2.4 2.1 3.4 1V3.2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8 3.2c1-1.3 3.6-1.2 4.3.7 1.6.3 2.2 2.3 1.1 3.4.7 1.5-.4 3.3-2 3.2-.4 1.6-2.4 2.1-3.4 1" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

const parse = (out?: string): { id?: string; text: string }[] => {
  if (!out) return [];
  try {
    const j = JSON.parse(out);
    const items = Array.isArray(j) ? j : j.items;
    return Array.isArray(items) ? items.filter((x) => x && x.text).map((x) => ({ id: x.id, text: String(x.text) })) : [];
  } catch { return []; }
};

export function MemorySearchRow({ b }: { b: ToolB }) {
  const [open, setOpen] = useState(false);
  const items = parse(b.output);
  const off = /"disabled":\s*true/.test(b.output ?? "");
  const label = !b.done ? null : off ? "Memory is off" : items.length ? `Remembered ${items.length} ${items.length === 1 ? "thing" : "things"}` : "Checked memory";
  return (
    <motion.div className={`mem-row ${open ? "open" : ""}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <button className="mem-head" disabled={!items.length} onClick={() => setOpen(!open)}>
        <span className="mem-ico"><MemoryGlyph /></span>
        {b.done ? <span>{label}</span> : <Shimmer>Checking memory</Shimmer>}
        {b.done && !items.length && !off && <span className="mem-dim">nothing relevant yet</span>}
        {items.length > 0 && <Icon i={ArrowRight01Icon} size={10} className="chev" />}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul className="mem-list" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
            {items.map((m, i) => <li key={m.id ?? i}>{m.text}</li>)}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function MemorySaveCard({ b }: { b: ToolB }) {
  const [gone, setGone] = useState(false);
  let id = ""; try { id = JSON.parse(b.output ?? "{}").saved ?? ""; } catch { /* still running */ }
  const off = /"disabled":\s*true/.test(b.output ?? "");
  const text = String(b.input.text ?? "");
  const forget = async () => { if (!id) return; await memoryApi.remove(id).catch(() => {}); setGone(true); useStore.getState().toast({ title: "Forgotten", body: "Removed from memory.", tone: "ok" }); };
  if (off) return null;
  return (
    <motion.div className={`mem-save ${gone ? "gone" : ""}`} initial={{ opacity: 0, y: 6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring}>
      <span className="mem-ico ac">{b.done && !gone ? <Icon i={Tick02Icon} size={11} /> : <MemoryGlyph />}</span>
      <div className="mem-save-tx">
        <span className="mem-save-h">{gone ? "Forgotten" : b.done ? "Saved to memory" : <Shimmer>Saving to memory</Shimmer>}{b.input.scope === "global" && <span className="mem-scope">All projects</span>}</span>
        <span className="mem-save-b">{text}</span>
      </div>
      {b.done && id && !gone && <button className="mem-forget" onClick={forget} title="Remove from memory"><Icon i={Cancel01Icon} size={11} /> Forget</button>}
    </motion.div>
  );
}

/** Other sessions are only worth a line when there are some. */
export const sessionsWorthShowing = (b: ToolB) => {
  if (!b.done) return false;
  try { const j = JSON.parse(b.output ?? "[]"); return Array.isArray(j) && j.length > 0; } catch { return false; }
};
