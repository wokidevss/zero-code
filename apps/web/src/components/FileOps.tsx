/* The file_ops tool in the chat: what was deleted, renamed, moved, copied or created, at a glance. */
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Delete02Icon, ArrowRight01Icon, Copy01Icon, FolderAddIcon, Alert02Icon, FileEditIcon } from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { FileIcon } from "../fileicons";
import { Shimmer } from "../effects";
import { spring } from "../ui";
import type { Block } from "../store";

type ToolB = Extract<Block, { k: "tool" }>;
type Row = { op: string; path: string; to?: string; ok: boolean; error?: string };
const ICON: Record<string, IconData> = { delete: Delete02Icon, rename: FileEditIcon, move: ArrowRight01Icon, copy: Copy01Icon, mkdir: FolderAddIcon };
const VERB: Record<string, [string, string]> = { delete: ["Deleted", "Deleting"], rename: ["Renamed", "Renaming"], move: ["Moved", "Moving"], copy: ["Copied", "Copying"], mkdir: ["Created", "Creating"] };
const base = (p = "") => p.split(/[\\/]/).pop() || p;

export function FileOpsCard({ b }: { b: ToolB }) {
  const [all, setAll] = useState(false);
  const res = useMemo(() => { try { return JSON.parse(b.output ?? "{}") as { done?: number; failed?: number; results?: Row[] }; } catch { return {}; } }, [b.output]);
  const planned = ((b.input.ops as { op: string; path?: string; to?: string; glob?: string }[]) ?? []);
  const rows: Row[] = res.results ?? planned.map((o) => ({ op: o.op, path: o.glob ? `${o.path ?? "."}/${o.glob}` : o.path ?? "", to: o.to, ok: false }));
  const by = rows.reduce<Record<string, number>>((m, r) => ((m[r.op] = (m[r.op] ?? 0) + (r.ok || !b.done ? 1 : 0)), m), {});
  const head = Object.entries(by).filter(([, n]) => n).map(([op, n]) => `${(VERB[op] ?? [op, op])[b.done ? 0 : 1]} ${n} item${n === 1 ? "" : "s"}`).join(" · ") || (b.done ? "No changes" : "Working");
  const shown = all ? rows : rows.slice(0, 6);
  return (
    <motion.div className={`fop ${b.done ? "" : "live"}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
      <div className="fop-h">
        <span className="fop-ic"><Icon i={ICON[rows[0]?.op] ?? FileEditIcon} size={14} /></span>
        <b>{b.done ? head : <Shimmer>{head}</Shimmer>}</b>
        {Boolean(res.failed) && <span className="fop-bad"><Icon i={Alert02Icon} size={12} /> {res.failed} failed</span>}
        {by.delete && b.done ? <span className="fop-note">In the Recycle Bin</span> : null}
      </div>
      <ul className="fop-l">
        {shown.map((r, i) => (
          <motion.li key={i} className={`${r.op} ${b.done && !r.ok ? "bad" : ""}`} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: Math.min(i, 8) * 0.025 }}>
            <FileIcon name={base(r.path)} size={13} />
            <span className={`p ${r.op === "delete" && r.ok ? "gone" : ""}`}>{r.path}</span>
            {r.to && <><Icon i={ArrowRight01Icon} size={11} /><span className="p">{r.to}</span></>}
            {r.error && <em>{r.error}</em>}
          </motion.li>
        ))}
        {rows.length > shown.length && <li className="more"><button onClick={() => setAll(true)}>Show {rows.length - shown.length} more</button></li>}
      </ul>
    </motion.div>
  );
}
