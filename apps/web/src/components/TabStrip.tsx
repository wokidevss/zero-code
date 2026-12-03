/* Drag-to-reorder for any row of tabs, without a reorder library. Positions are measured once when
   the drag starts; while dragging only CSS transforms change (the dragged tab follows the pointer,
   the others slide aside); the new order is saved once, on release. Pull a tab out of its row and
   it becomes a cross-area drag (split view, side panel). Nothing re-renders per pointer move. */
import { useEffect, useRef } from "react";
import { drag, type DragPayload } from "./Layout";

type Opts = {
  /** Current order of ids, as rendered. */
  ids: string[];
  onReorder: (ids: string[]) => void;
  /** What a tab becomes when pulled out of the row; return null to keep it in the row. */
  payload?: (id: string) => DragPayload | null;
  label?: (id: string) => string;
  /** How far (px) the pointer must leave the row vertically to pull a tab out. */
  pullOut?: number;
};

export function useTabStrip<T extends HTMLElement>({ ids, onReorder, payload, label, pullOut = 34 }: Opts) {
  const ref = useRef<T>(null);
  const opts = useRef({ ids, onReorder, payload, label, pullOut });
  opts.current = { ids, onReorder, payload, label, pullOut };

  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    let s: null | {
      id: string; el: HTMLElement; x0: number; y0: number; from: number; to: number; moved: boolean; out: boolean;
      items: { id: string; el: HTMLElement; mid: number; w: number }[]; pid: number; w: number;
    } = null;
    let raf = 0;
    const gap = () => { const g = parseFloat(getComputedStyle(row).columnGap || "0"); return Number.isFinite(g) ? g : 0; };

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-strip-id]");
      if (!el || !row.contains(el) || (e.target as HTMLElement).closest("[data-no-drag]")) return;
      const items = [...row.querySelectorAll<HTMLElement>("[data-strip-id]")].map((x) => { const r = x.getBoundingClientRect(); return { id: x.dataset.stripId!, el: x, mid: r.left + r.width / 2, w: r.width }; });
      const from = items.findIndex((x) => x.el === el);
      e.preventDefault(); // no text selection while dragging (clicks still fire)
      getSelection()?.removeAllRanges();
      s = { id: el.dataset.stripId!, el, x0: e.clientX, y0: e.clientY, from, to: from, moved: false, out: false, items, pid: e.pointerId, w: el.getBoundingClientRect().width + gap() };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up, { once: true });
      window.addEventListener("pointercancel", cancel, { once: true });
    };

    const paint = () => {
      raf = 0;
      if (!s) return;
      const { el, items, from, to, w, out } = s;
      // Others slide aside to show where the tab will land.
      items.forEach((it, i) => {
        if (it.el === el) return;
        const shift = !out && from < to && i > from && i <= to ? -w : !out && from > to && i < from && i >= to ? w : 0;
        it.el.style.transform = shift ? `translateX(${shift}px)` : "";
      });
    };

    const move = (e: PointerEvent) => {
      if (!s || e.pointerId !== s.pid) return;
      const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
      if (!s.moved) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
        s.moved = true;
        row.classList.add("strip-dragging");
        s.el.classList.add("strip-lift");
        s.items.forEach((it) => { if (it.el !== s!.el) it.el.style.transition = "transform .18s cubic-bezier(.2,.8,.2,1)"; });
      }
      const o = opts.current;
      const pulled = Math.abs(dy) > o.pullOut && Boolean(o.payload?.(s.id));
      if (pulled && !s.out) {
        s.out = true;
        s.el.classList.add("strip-out");
        drag.start(o.payload!(s.id)!, o.label?.(s.id) ?? "Tab", e.clientX, e.clientY);
      } else if (!pulled && s.out) {
        s.out = false;
        s.el.classList.remove("strip-out");
        drag.cancel();
      }
      if (s.out) { drag.move(e.clientX, e.clientY); s.el.style.transform = ""; }
      else {
        // Follow the pointer along the row; the landing slot is the last midpoint passed.
        s.el.style.transform = `translateX(${dx}px)`;
        const x = s.items[s.from].mid + dx;
        let to = s.from;
        s.items.forEach((it, i) => { if (i < s!.from && x < it.mid) to = Math.min(to, i); if (i > s!.from && x > it.mid) to = Math.max(to, i); });
        s.to = to;
      }
      if (!raf) raf = requestAnimationFrame(paint);
    };

    const reset = () => {
      if (!s) return;
      cancelAnimationFrame(raf); raf = 0;
      row.classList.remove("strip-dragging");
      s.el.classList.remove("strip-lift", "strip-out");
      s.items.forEach((it) => { it.el.style.transition = "none"; it.el.style.transform = ""; });
      requestAnimationFrame(() => s?.items.forEach((it) => { it.el.style.transition = ""; }));
      window.removeEventListener("pointermove", move);
    };

    const up = (e: PointerEvent) => {
      if (!s) return;
      const cur = s;
      const wasOut = cur.out, moved = cur.moved, { from, to, id } = cur;
      reset();
      if (moved) {
        // A drag is not a click.
        const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
        window.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
      }
      s = null;
      if (wasOut) { drag.move(e.clientX, e.clientY); setTimeout(() => drag.end(), 0); return; }
      if (moved && from !== to) {
        const next = opts.current.ids.filter((x) => x !== id);
        next.splice(to, 0, id);
        opts.current.onReorder(next);
      }
    };
    const cancel = () => { if (s?.out) drag.cancel(); reset(); s = null; };

    row.addEventListener("pointerdown", down);
    return () => { row.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
    // Re-attach when the row appears (a row with no tabs may not be rendered at all).
  }, [ids.length === 0]);

  return ref;
}
