import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { SparklesIcon, QuoteDownIcon, Copy01Icon, VolumeHighIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore } from "../store";
import { speak } from "./Voice";
import { spring } from "../ui";

/** Floating actions over selected text in chats, docs and research. */
export function SelectionAsk() {
  const askAgent = useStore((s) => s.askAgent);
  const [sel, setSel] = useState<{ x: number; y: number; text: string } | null>(null);
  useEffect(() => {
    const up = () => setTimeout(() => {
      const s = window.getSelection();
      const text = s?.toString().trim() ?? "";
      if (!s || !text || s.rangeCount === 0) return setSel(null);
      const node = s.anchorNode?.parentElement;
      if (!node?.closest(".msg-ai, .doc-page, .rs-page, .msg-user") || node.closest(".tiptap-host, .ProseMirror, .cm-editor")) return setSel(null);
      const r = s.getRangeAt(0).getBoundingClientRect();
      setSel({ x: r.left + r.width / 2, y: r.top, text });
    }, 10);
    const down = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest(".sel-ask")) setSel(null); };
    document.addEventListener("mouseup", up);
    document.addEventListener("mousedown", down);
    return () => { document.removeEventListener("mouseup", up); document.removeEventListener("mousedown", down); };
  }, []);
  const quote = (t: string) => t.split("\n").map((l) => "> " + l).join("\n");
  return createPortal(
    <AnimatePresence>
      {sel && (
        <motion.div className="sel-ask" style={{ left: sel.x, top: sel.y }} initial={{ opacity: 0, y: 6, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4, scale: 0.96 }} transition={spring}>
          <button onClick={() => { askAgent(quote(sel.text) + "\n\n"); setSel(null); }}><Icon i={SparklesIcon} size={13} /> Ask</button>
          <button onClick={() => { askAgent(quote(sel.text) + "\n\nExplain this."); setSel(null); }}><Icon i={QuoteDownIcon} size={13} /> Explain</button>
          <button onClick={() => { speak("sel", sel.text); setSel(null); }} title="Read aloud"><Icon i={VolumeHighIcon} size={13} /></button>
          <button onClick={() => { navigator.clipboard?.writeText(sel.text); setSel(null); }} title="Copy"><Icon i={Copy01Icon} size={13} /></button>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
