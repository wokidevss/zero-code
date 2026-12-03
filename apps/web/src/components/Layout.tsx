/* Moving things between areas. Drag a tab, a side-panel preview, or a thread or file from the sidebar,
   and drop zones appear: split the main area, open in the side panel, or open as a tab. Tabs also have
   a hover menu with the same moves. The split pane is resizable and keeps its own header. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Cancel01Icon, LayoutTwoColumnIcon, SidebarRightIcon, ArrowDataTransferHorizontalIcon, Add01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore, type Tab } from "../store";
import { spring } from "../ui";

export type DragPayload =
  | { type: "tab"; tabId: string }
  | { type: "preview"; ref: string }
  | { type: "thread"; id: string }
  | { type: "file"; path: string };
type Zone = "split" | "dock" | "tabs";
type DragState = { payload: DragPayload; label: string; x: number; y: number; zone: Zone | null } | null;

/* ---------- a tiny shared drag state ---------- */
let state: DragState = null;
const subs = new Set<() => void>();
// Pointer moves arrive far faster than frames. Notify at most once per frame, and never synchronously
// inside a drag handler, so rendering can never feed back into the drag that caused it.
let frame = 0;
const emit = () => { if (frame) return; frame = requestAnimationFrame(() => { frame = 0; subs.forEach((f) => f()); }); };
export const drag = {
  sub: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  get: () => state,
  start(payload: DragPayload, label: string, x: number, y: number) { state = { payload, label, x, y, zone: zoneAt(x, y, payload) }; emit(); },
  move(x: number, y: number) { if (!state || (Math.abs(x - state.x) < 1 && Math.abs(y - state.y) < 1)) return; state = { ...state, x, y, zone: zoneAt(x, y, state.payload) }; emit(); },
  /** Finish: perform the drop if over a zone. Returns true when something happened. */
  end() { const s = state; state = null; emit(); if (s?.zone) { perform(s.payload, s.zone); return true; } return false; },
  cancel() { state = null; emit(); },
};
export const useDrag = () => useSyncExternalStore(drag.sub, drag.get);

const rectOf = (sel: string) => (document.querySelector(sel) as HTMLElement | null)?.getBoundingClientRect() ?? null;
const inside = (r: DOMRect | null, x: number, y: number) => Boolean(r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);

/** What can go where: the side panel only shows files and documents. */
function dockable(p: DragPayload) {
  if (p.type === "preview" || p.type === "file") return true;
  if (p.type === "tab") { const t = useStore.getState().tabs.find((x) => x.id === p.tabId); return t?.kind === "file" || t?.kind === "doc"; }
  return false;
}
function zoneAt(x: number, y: number, p: DragPayload): Zone | null {
  const tabs = rectOf(".main .tabbar"), main = rectOf(".main"), dock = rectOf(".dock:not(.closed)");
  if (inside(tabs, x, y) && p.type !== "tab") return "tabs";
  if (dock && inside(dock, x, y)) return dockable(p) ? "dock" : null;
  if (main && inside(main, x, y) && x > main.left + main.width * 0.62) return "split";
  return null;
}

/** Turn a payload into a main-area tab id, opening it without stealing focus from the current tab. */
function asTab(p: DragPayload): string | null {
  const s = useStore.getState();
  if (p.type === "tab") return p.tabId;
  const want: Omit<Tab, "id"> | null = p.type === "thread" ? { kind: "thread", ref: p.id }
    : p.type === "file" ? { kind: "file", ref: p.path }
    : p.ref.startsWith("doc:") ? { kind: "doc", ref: p.ref.slice(4) }
    : /^(entity|artifact):/.test(p.ref) ? null : { kind: "file", ref: p.ref };
  if (!want) return null;
  // Add the tab without making it active, so nothing flickers and the current tab stays put.
  const id = `${want.kind}:${want.ref}`;
  if (!s.tabs.some((t) => t.id === id)) s.set({ tabs: [...s.tabs, { id, ...want }] });
  return id;
}

export function perform(p: DragPayload, zone: Zone) {
  const s = useStore.getState();
  if (zone === "tabs") { const id = asTab(p); if (id) s.set({ active: id }); return; }
  if (zone === "dock") {
    const ref = p.type === "preview" ? p.ref : p.type === "file" ? p.path : (() => { const t = s.tabs.find((x) => x.id === (p as { tabId: string }).tabId); return t ? (t.kind === "doc" ? "doc:" + t.ref : t.ref) : ""; })();
    if (!ref) return;
    s.previewFile(ref, true);
    if (p.type === "tab") s.close(p.tabId);
    return;
  }
  // Split: the dragged thing goes on the right, the current tab stays on the left.
  const id = asTab(p);
  if (!id) return;
  const st = useStore.getState();
  if (id === st.active) {
    const other = st.tabs.find((t) => t.id !== id && t.id !== st.split?.tabId) ?? st.tabs.find((t) => t.id !== id);
    if (!other) return;
    st.set({ active: other.id });
  }
  useStore.getState().set({ split: { tabId: id, ratio: useStore.getState().split?.ratio ?? 0.5 } });
  if (p.type === "preview") s.closePreview(p.ref);
}

/** Menu entries shared by tab hover menus and right-click menus. */
export function moveItems(p: DragPayload) {
  return [
    { label: "Split right", icon: LayoutTwoColumnIcon, onClick: () => perform(p, "split") },
    ...(dockable(p) ? [{ label: "Open in side panel", icon: SidebarRightIcon, onClick: () => perform(p, "dock") }] : []),
    ...(p.type !== "tab" ? [{ label: "Open as tab", icon: Add01Icon, onClick: () => perform(p, "tabs") }] : []),
  ];
}

/* ---------- overlay: drop zones that light up under the pointer ---------- */
export function DropOverlay() {
  const d = useDrag();
  const [html5, setHtml5] = useState<DragPayload | null>(null);
  const live = useRef<DragPayload | null>(null);

  // Sidebar rows use native drag and drop; mirror them into the same zones.
  useEffect(() => {
    const parse = (e: DragEvent): DragPayload | null => {
      const t = e.dataTransfer?.types ?? [];
      if (t.includes("zero/thread")) return { type: "thread", id: "" };
      if (t.includes("zero/file")) return { type: "file", path: "" };
      return null;
    };
    const over = (e: DragEvent) => {
      const p = live.current ?? parse(e); if (!p) return;
      if (!live.current) { live.current = p; setHtml5(p); drag.start(p, p.type === "thread" ? "Thread" : "File", e.clientX, e.clientY); }
      drag.move(e.clientX, e.clientY);
      if (drag.get()?.zone) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "move"; }
    };
    const drop = (e: DragEvent) => {
      const st = drag.get(); if (!st || !live.current) return;
      const zone = st.zone;
      if (zone) {
        e.preventDefault(); e.stopPropagation();
        const id = e.dataTransfer?.getData("zero/thread"); const f = e.dataTransfer?.getData("zero/file");
        const p: DragPayload | null = id ? { type: "thread", id } : f ? { type: "file", path: (JSON.parse(f) as { path: string }).path } : null;
        drag.cancel(); if (p) perform(p, zone);
      } else drag.cancel();
      live.current = null; setHtml5(null);
    };
    const leave = (e: DragEvent) => { if (!e.relatedTarget && live.current) { live.current = null; setHtml5(null); drag.cancel(); } };
    const endAll = () => { if (live.current) { live.current = null; setHtml5(null); drag.cancel(); } };
    window.addEventListener("dragover", over, true); window.addEventListener("drop", drop, true);
    window.addEventListener("dragleave", leave, true); window.addEventListener("dragend", endAll, true);
    return () => { window.removeEventListener("dragover", over, true); window.removeEventListener("drop", drop, true); window.removeEventListener("dragleave", leave, true); window.removeEventListener("dragend", endAll, true); };
  }, []);

  // One preview glides to wherever the item will land; nothing else on screen changes.
  const main = rectOf(".main .panes") ?? rectOf(".main"), dock = rectOf(".dock:not(.closed)"), tabs = rectOf(".main .tabbar");
  const target = !d ? null : d.zone === "split" && main ? { left: main.left + main.width / 2 + 4, top: main.top + 6, width: main.width / 2 - 10, height: main.height - 12, label: "Split right", icon: LayoutTwoColumnIcon }
    : d.zone === "dock" && dock ? { left: dock.left + 6, top: dock.top + 6, width: dock.width - 12, height: dock.height - 12, label: "Open in side panel", icon: SidebarRightIcon }
    : d.zone === "tabs" && tabs ? { left: tabs.left + 4, top: tabs.top + 4, width: tabs.width - 8, height: tabs.height - 8, label: "Open as tab", icon: Add01Icon }
    : null;
  return (
    <div className="dz-root">
      <AnimatePresence>
        {target && (
          <motion.div key="dz" className="dz-preview" initial={{ opacity: 0, scale: 0.98, ...target }} animate={{ opacity: 1, scale: 1, left: target.left, top: target.top, width: target.width, height: target.height }} exit={{ opacity: 0, scale: 0.98 }} transition={{ type: "spring", stiffness: 520, damping: 42, mass: 0.7 }}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={target.label} className="dz-label" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.14 }}><Icon i={target.icon} size={13} />{target.label}</motion.span>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {d && !html5 && (
          <motion.div key="ghost" className="dz-ghost" initial={{ opacity: 0, scale: 0.9, x: d.x + 12, y: d.y + 10 }} animate={{ opacity: 1, scale: 1, x: d.x + 12, y: d.y + 10, rotate: d.zone ? 0 : -2 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: "spring", stiffness: 700, damping: 40, mass: 0.5 }}>
            {d.label}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- the split pane ---------- */
export function SplitDivider() {
  const ratio = useStore((s) => s.split?.ratio ?? 0.5);
  const [on, setOn] = useState(false);
  const start = (e: React.PointerEvent) => {
    e.preventDefault(); setOn(true);
    const host = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    const move = (ev: PointerEvent) => { const r = Math.min(0.8, Math.max(0.2, (ev.clientX - host.left) / host.width)); const s = useStore.getState(); if (s.split) s.set({ split: { ...s.split, ratio: r } }); };
    const up = () => { setOn(false); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  };
  return <div className={`split-div ${on ? "on" : ""}`} onPointerDown={start} style={{ left: `calc(${ratio * 100}% - 3px)` }} title="Drag to resize" />;
}

export function SplitHeader({ tab, title, icon }: { tab: Tab; title: string; icon: React.ReactNode }) {
  const s = useStore.getState();
  return (
    <div className="split-head">
      <span className="split-ic">{icon}</span><b className="trunc">{title}</b>
      <span className="grow" />
      <button className="ib sm" title="Swap sides" onClick={() => { const cur = useStore.getState(); if (cur.split) cur.set({ active: tab.id, split: { ...cur.split, tabId: cur.active } }); }}><Icon i={ArrowDataTransferHorizontalIcon} size={13} /></button>
      <button className="ib sm" title="Close split" onClick={() => s.set({ split: undefined })}><Icon i={Cancel01Icon} size={13} /></button>
    </div>
  );
}

export { AnimatePresence };
