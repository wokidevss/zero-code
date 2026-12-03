/* Opening attachments: in a thread they open in the side panel; elsewhere in a Quick Look sheet. */
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Cancel01Icon, SidebarRightIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore, type Attachment } from "../store";
import { allowFile } from "../bridge";
import { FileView } from "../lazy";
import { spring } from "../ui";

/** A path the preview can open: the real file when we have one, else the in-memory URL with its name in the hash. */
export async function previewRef(a: Pick<Attachment, "name" | "path" | "url">): Promise<string | null> {
  const onDisk = a.path && a.path !== a.name && /[\\/]/.test(a.path);
  if (onDisk) { await allowFile(a.path); return a.path; }
  if (a.url) return `${a.url.split("#")[0]}#${encodeURIComponent(a.name)}`;
  return null;
}

export async function openAttachment(a: Pick<Attachment, "name" | "path" | "url">) {
  const ref = await previewRef(a);
  const s = useStore.getState();
  if (!ref) { s.toast({ title: `Can't preview ${a.name}`, body: "The file is no longer available.", tone: "error" }); return; }
  const tab = s.tabs.find((t) => t.id === s.active);
  if (tab?.kind === "thread" || tab?.kind === "agent") s.previewFile(ref, true);
  else window.dispatchEvent(new CustomEvent("zero:quicklook", { detail: ref }));
}

export function QuickLookHost() {
  const [ref, setRef] = useState<string | null>(null);
  useEffect(() => { const h = (e: Event) => setRef((e as CustomEvent).detail); window.addEventListener("zero:quicklook", h); return () => window.removeEventListener("zero:quicklook", h); }, []);
  useEffect(() => { if (!ref) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setRef(null); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [ref]);
  return (
    <AnimatePresence>
      {ref && (
        <motion.div className="scrim ql-scrim" onMouseDown={() => setRef(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="ql" onMouseDown={(e) => e.stopPropagation()} initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={spring}>
            <div className="ql-top">
              <button className="ib sm" title="Open as a tab" onClick={() => { useStore.getState().open({ kind: "file", ref }); setRef(null); }}><Icon i={SidebarRightIcon} size={14} /></button>
              <button className="ib sm" title="Close (Esc)" onClick={() => setRef(null)}><Icon i={Cancel01Icon} size={14} /></button>
            </div>
            <div className="ql-body"><FileView path={ref} /></div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// File links inside Markdown (agent output) open the same way attachments do.
window.addEventListener("zero:open-path", (e) => { const d = (e as CustomEvent<{ path: string; name: string }>).detail; void openAttachment({ name: d.name, path: d.path }); });
