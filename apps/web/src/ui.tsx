/* Shared primitives: anchored popovers (portalled, never clipped), context menus, switch, select. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { WokiSwitch } from "./components/Woki";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { create } from "zustand";
import { ArrowDown01Icon, Tick02Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "./icons";

export const spring = { type: "spring", stiffness: 520, damping: 38, mass: 0.8 } as const;
type Place = "bottom-start" | "bottom-end" | "top-start" | "top-end" | "right-start" | "left-start";

function usePosition(anchor: RefObject<HTMLElement | null>, pop: RefObject<HTMLDivElement | null>, open: boolean, place: Place, gap: number) {
  const [pos, setPos] = useState<{ left: number; top: number; origin: string } | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const calc = () => {
      const a = anchor.current?.getBoundingClientRect();
      const p = pop.current;
      if (!a || !p) return;
      const w = p.offsetWidth, h = p.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
      let left = 0, top = 0, origin = "top left";
      const [side, align] = place.split("-") as ["bottom" | "top" | "right" | "left", "start" | "end"];
      if (side === "bottom" || side === "top") {
        left = align === "start" ? a.left : a.right - w;
        top = side === "bottom" ? a.bottom + gap : a.top - h - gap;
        if (side === "bottom" && top + h > vh - 8 && a.top - h - gap > 8) top = a.top - h - gap;
        if (side === "top" && top < 8) top = a.bottom + gap;
        origin = `${top < a.top ? "bottom" : "top"} ${align === "start" ? "left" : "right"}`;
      } else {
        left = side === "right" ? a.right + gap : a.left - w - gap;
        top = a.top;
        origin = `top ${side === "right" ? "left" : "right"}`;
      }
      left = Math.max(8, Math.min(left, vw - w - 8));
      top = Math.max(8, Math.min(top, vh - h - 8));
      setPos({ left, top, origin });
    };
    calc();
    const ro = new ResizeObserver(calc);
    if (pop.current) ro.observe(pop.current);
    window.addEventListener("resize", calc);
    return () => { ro.disconnect(); window.removeEventListener("resize", calc); };
  }, [open, place, gap, anchor, pop]);
  return pos;
}

/** Popover rendered into <body>, positioned against an anchor and kept on screen. */
export function Popover({ open, onClose, anchor, place = "bottom-start", gap = 6, className = "", width, children }: {
  open: boolean; onClose: () => void; anchor: RefObject<HTMLElement | null>; place?: Place; gap?: number; className?: string; width?: number; children: ReactNode;
}) {
  const pop = useRef<HTMLDivElement>(null);
  const pos = usePosition(anchor, pop, open, place, gap);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { const t = e.target as Node; if (!pop.current?.contains(t) && !anchor.current?.contains(t)) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open, onClose, anchor]);
  // Closing is a short CSS fade with a timed unmount: an interrupted exit animation (focus moving into an
  // input the menu just created, a busy frame) used to leave menus stuck on screen.
  // It mounts in the same render that opens it, so the position is measured against the real menu.
  const [shown, setShown] = useState(open);
  useEffect(() => {
    if (open) { setShown(true); return; }
    if (!shown) return;
    const t = window.setTimeout(() => setShown(false), 130);
    return () => clearTimeout(t);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const closing = !open && shown;
  if (!open && !shown) return null;
  return createPortal(
    <motion.div ref={pop} className={`pop floating ${className} ${closing ? "closing" : ""}`}
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, width, transformOrigin: pos?.origin, pointerEvents: closing ? "none" : undefined }}
      initial={{ opacity: 0, scale: 0.96, y: place.startsWith("top") ? 4 : -4 }}
      animate={closing ? { opacity: 0, scale: 0.97, y: 0 } : { opacity: pos ? 1 : 0, scale: 1, y: 0 }}
      transition={closing ? { duration: 0.12 } : spring}>
      {children}
    </motion.div>,
    document.body,
  );
}

export type MenuItem =
  | { sep: true }
  | { label: string; icon?: IconData | ReactNode; kbd?: string; danger?: boolean; checked?: boolean; onClick?: () => void; items?: MenuItem[]; hint?: string };

function MenuList({ items, close }: { items: MenuItem[]; close: () => void }) {
  const [sub, setSub] = useState<number | null>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <>
      {items.map((it, i) => {
        if ("sep" in it) return <div key={i} className="pop-sep" />;
        const ic = it.icon && (typeof it.icon === "object" && it.icon !== null && !("props" in (it.icon as object)) ? <Icon i={it.icon as IconData} size={15} /> : it.icon);
        return (
          <div key={i} onMouseEnter={() => setSub(it.items ? i : null)}>
            <button ref={(el) => { refs.current[i] = el; }} className={`pop-i ${it.danger ? "danger" : ""}`} onClick={() => { if (it.items) return; it.onClick?.(); close(); }}>
              <span className="mi-ico">{ic as ReactNode}</span>
              <span className="trunc">{it.label}</span>
              <span className="r">
                {it.hint && <span className="mi-hint">{it.hint}</span>}
                {it.checked && <Icon i={Tick02Icon} size={14} />}
                {it.kbd && <span className="kbd">{it.kbd}</span>}
                {it.items && <Icon i={ArrowRight01Icon} size={12} />}
              </span>
            </button>
            {it.items && (
              <Popover open={sub === i} onClose={() => setSub(null)} anchor={{ current: refs.current[i] }} place="right-start" gap={4} width={210}>
                <MenuList items={it.items} close={close} />
              </Popover>
            )}
          </div>
        );
      })}
    </>
  );
}

export function Menu({ open, onClose, anchor, items, place, width = 230 }: { open: boolean; onClose: () => void; anchor: RefObject<HTMLElement | null>; items: MenuItem[]; place?: Place; width?: number }) {
  return <Popover open={open} onClose={onClose} anchor={anchor} place={place} width={width}><MenuList items={items} close={onClose} /></Popover>;
}

/* ---- context menu: one global host, opened from any onContextMenu ---- */
const useCtx = create<{ x: number; y: number; items: MenuItem[] | null }>(() => ({ x: 0, y: 0, items: null }));
export const openContextMenu = (e: React.MouseEvent, items: MenuItem[]) => { e.preventDefault(); e.stopPropagation(); useCtx.setState({ x: e.clientX, y: e.clientY, items }); };

export function ContextMenuHost() {
  const { x, y, items } = useCtx();
  const anchor = useRef<HTMLSpanElement>(null);
  const close = () => useCtx.setState({ items: null });
  return (
    <>
      <span ref={anchor} style={{ position: "fixed", left: x, top: y, width: 1, height: 1, pointerEvents: "none" }} />
      <Menu open={Boolean(items)} onClose={close} anchor={anchor} items={items ?? []} place="bottom-start" width={220} />
    </>
  );
}

/* ---- form controls ---- */
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <WokiSwitch on={on} onChange={onChange} label={label} />;
}

export function Select<T extends string>({ value, options, onChange, width = 200, render }: { value: T; options: { value: T; label: string; icon?: ReactNode; hint?: string }[]; onChange: (v: T) => void; width?: number; render?: (o: { label: string; icon?: ReactNode }) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const cur = options.find((o) => o.value === value) ?? options[0];
  return (
    <>
      <button ref={ref} className={`select ${open ? "open" : ""}`} style={{ width }} onClick={() => setOpen(!open)}>
        {render ? render(cur) : <>{cur?.icon}<span className="trunc">{cur?.label}</span></>}
        <Icon i={ArrowDown01Icon} size={12} className="chev" />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchor={ref} place="bottom-start" width={Math.max(width, options.some((o) => o.hint) ? 300 : 200)}>
        {options.map((o) => (
          <button key={o.value} className={`pop-i sel-i ${o.value === value ? "sel" : ""}`} onClick={() => { onChange(o.value); setOpen(false); }}>
            {o.icon}<span className="sel-l">{o.label}</span>{o.hint && <span className="sel-h" title={o.hint}>{o.hint}</span>}<span className="sel-t">{o.value === value && <Icon i={Tick02Icon} size={14} />}</span>
          </button>
        ))}
      </Popover>
    </>
  );
}

export function Segmented<T extends string>({ value, options, onChange, id }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; id: string }) {
  return (
    <div className="segc">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.value === value && <motion.span layoutId={id} className="thumb" transition={spring} />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}
