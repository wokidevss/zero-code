import { useEffect, useMemo, useRef, useState } from "react";
import { Add01Icon, Download04Icon, SparklesIcon, Delete02Icon, ArrowUp01Icon, ArrowDown01Icon, Copy01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { useStore } from "../store";
import { fsApi } from "../bridge";
import { Wave } from "../effects";
import { Composer } from "../components/Composer";
import { openContextMenu, type MenuItem } from "../ui";

/* CSV with quoted fields. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
const toCsv = (rows: string[][]) => rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n") + "\n";
const COL = (i: number): string => (i >= 26 ? COL(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const STAGE: Record<string, string> = { discovery: "disc", proposal: "prop", negotiation: "neg", won: "win", done: "win", todo: "disc", "to do": "disc", "in progress": "neg", blocked: "prop", lost: "prop" };
const num = (v: string) => Number(v.replace(/[$,%\s]/g, ""));
const isNum = (v: string) => /^-?\$?[\d,]+(\.\d+)?%?$/.test(v.trim());
type Cell = [number, number];

export function Sheet({ path, text, onSaved }: { path: string; text: string; onSaved: (t: string) => void }) {
  const run = useStore((s) => s.sheetRuns[path]);
  const live = useStore((s) => s.sheetStream[path]);
  const wave = useStore((s) => s.waves["file:" + path] ?? 0);
  const { fillSheet, askAgent } = useStore();
  const [rows, setRows] = useState<string[][]>(() => parseCsv(text));
  const [cur, setCur] = useState<Cell>([1, 0]);
  const [anchor, setAnchor] = useState<Cell | null>(null);
  const [edit, setEdit] = useState<{ c: Cell; v: string } | null>(null);
  const dragging = useRef(false);
  const saveT = useRef<number>(0);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => { setRows(parseCsv(text)); }, [text]);

  const running = run === "running";
  const view = rows;
  const cols = Math.max(view[0]?.length ?? 0, 6);
  const shown = Math.max(18, view.length + 3);
  void live;

  const persist = (next: string[][]) => {
    setRows(next);
    clearTimeout(saveT.current);
    saveT.current = window.setTimeout(() => { const t = toCsv(next); fsApi.write(path, t).then(() => onSaved(t)); }, 350);
  };
  const ensure = (r: number, c: number) => {
    const next = rows.length ? rows.map((x) => [...x]) : [Array.from({ length: cols }, (_, i) => COL(i))];
    while (next.length <= r) next.push(Array(Math.max(cols, c + 1)).fill(""));
    for (const row of next) while (row.length <= Math.max(c, cols - 1)) row.push("");
    return next;
  };
  const setCell = (r: number, c: number, v: string) => { const n = ensure(r, c); n[r][c] = v; persist(n); };
  const range = useMemo(() => {
    const a = anchor ?? cur;
    return { r0: Math.min(a[0], cur[0]), r1: Math.max(a[0], cur[0]), c0: Math.min(a[1], cur[1]), c1: Math.max(a[1], cur[1]) };
  }, [anchor, cur]);
  const inRange = (r: number, c: number) => r >= range.r0 && r <= range.r1 && c >= range.c0 && c <= range.c1;
  const rangeVals = () => { const out: string[][] = []; for (let r = range.r0; r <= range.r1; r++) out.push(Array.from({ length: range.c1 - range.c0 + 1 }, (_, j) => rows[r]?.[range.c0 + j] ?? "")); return out; };
  const stats = useMemo(() => { const v = rangeVals().flat().filter(isNum).map(num); return v.length > 1 ? { sum: v.reduce((a, b) => a + b, 0), avg: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null; }, [range, rows]); // eslint-disable-line react-hooks/exhaustive-deps

  const insertRow = (at: number) => { const n = ensure(at, 0); n.splice(at, 0, Array(cols).fill("")); persist(n); };
  const deleteRows = () => { const n = rows.filter((_, i) => i < range.r0 || i > range.r1 || i === 0); persist(n); setAnchor(null); };
  const insertCol = (at: number) => { const n = ensure(0, cols); n.forEach((r, i) => r.splice(at, 0, i === 0 ? `Column ${COL(at)}` : "")); persist(n); };
  const deleteCols = () => { const n = rows.map((r) => r.filter((_, j) => j < range.c0 || j > range.c1)); persist(n); setAnchor(null); };
  const sortBy = (c: number, dir: 1 | -1) => {
    const [h, ...b] = rows;
    b.sort((x, y) => { const a = x[c] ?? "", z = y[c] ?? ""; return (isNum(a) && isNum(z) ? num(a) - num(z) : a.localeCompare(z)) * dir; });
    persist([h, ...b]);
  };
  const clearRange = () => { const n = rows.map((r) => [...r]); for (let r = range.r0; r <= range.r1; r++) for (let c = range.c0; c <= range.c1; c++) if (n[r]) n[r][c] = ""; persist(n); };
  const copyRange = () => navigator.clipboard?.writeText(rangeVals().map((r) => r.join("\t")).join("\n"));
  const askAboutRange = () => {
    const ref = `${COL(range.c0)}${range.r0 + 1}:${COL(range.c1)}${range.r1 + 1}`;
    askAgent(`In \`${path.split(/[\\/]/).pop()}\` cells ${ref}:\n\`\`\`csv\n${rangeVals().map((r) => r.join(",")).join("\n")}\n\`\`\`\n`, [{ name: path.split(/[\\/]/).pop()!, path, kind: "sheet" }], true);
  };

  const key = (e: React.KeyboardEvent) => {
    if (edit) return;
    const [r, c] = cur;
    const move = (dr: number, dc: number) => { e.preventDefault(); const n: Cell = [Math.max(0, r + dr), Math.max(0, Math.min(cols - 1, c + dc))]; if (e.shiftKey) setAnchor(anchor ?? cur); else setAnchor(null); setCur(n); };
    if (e.key === "ArrowDown") move(1, 0); else if (e.key === "ArrowUp") move(-1, 0);
    else if (e.key === "ArrowRight" || (e.key === "Tab" && !e.shiftKey)) move(0, 1); else if (e.key === "ArrowLeft" || (e.key === "Tab" && e.shiftKey)) move(0, -1);
    else if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); setEdit({ c: cur, v: rows[r]?.[c] ?? "" }); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); clearRange(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") copyRange();
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { setEdit({ c: cur, v: e.key }); e.preventDefault(); }
  };
  const menu = (e: React.MouseEvent, r: number, c: number) => {
    if (!inRange(r, c)) { setCur([r, c]); setAnchor(null); }
    const items: MenuItem[] = [
      { label: "Ask Zero about selection", icon: SparklesIcon, onClick: askAboutRange },
      { label: "Copy", icon: Copy01Icon, kbd: "Ctrl C", onClick: copyRange },
      { label: "Clear", onClick: clearRange },
      { sep: true },
      { label: "Insert row above", onClick: () => insertRow(Math.max(1, r)) },
      { label: "Insert row below", onClick: () => insertRow(r + 1) },
      { label: "Insert column left", onClick: () => insertCol(c) },
      { label: "Insert column right", onClick: () => insertCol(c + 1) },
      { sep: true },
      { label: `Sort ${COL(c)} A → Z`, icon: ArrowUp01Icon, onClick: () => sortBy(c, 1) },
      { label: `Sort ${COL(c)} Z → A`, icon: ArrowDown01Icon, onClick: () => sortBy(c, -1) },
      { sep: true },
      { label: range.r1 > range.r0 ? `Delete rows ${range.r0 + 1}–${range.r1 + 1}` : "Delete row", icon: Delete02Icon, danger: true, onClick: deleteRows },
      { label: range.c1 > range.c0 ? `Delete columns ${COL(range.c0)}–${COL(range.c1)}` : "Delete column", icon: Delete02Icon, danger: true, onClick: deleteCols },
    ];
    openContextMenu(e, items);
  };

  const totals = useMemo(() => (view[0] ?? []).map((_, c) => { const v = view.slice(1).map((r) => r[c] ?? "").filter(isNum); return v.length > (view.length - 1) / 2 && v.length > 1 ? v.reduce((a, x) => a + num(x), 0) : null; }), [view]);
  const delay = (r: number) => `${Math.round(180 + (1 - (r + 1) / Math.max(view.length, 1)) * 820)}ms`;
  const display = (r: number, v: string) => {
    const pill = r > 0 && STAGE[v.toLowerCase()];
    if (pill) return <span className={`pill ${pill}`}>{v}</span>;
    if (r > 0 && isNum(v) && /^\d{4,}/.test(v.replace(/,/g, ""))) return "$" + num(v).toLocaleString("en-US");
    return v;
  };

  return (
    <div className="sheet-area">
      <div className="sheet-scroll">
        <div className="sheet-card" ref={grid} tabIndex={0} onKeyDown={key}>
          <div className="formula">
            <span className="ref">{range.r1 > range.r0 || range.c1 > range.c0 ? `${COL(range.c0)}${range.r0 + 1}:${COL(range.c1)}${range.r1 + 1}` : `${COL(cur[1])}${cur[0] + 1}`}</span>
            <span className="fx">fx</span>
            <input className="formula-in" value={edit && edit.c[0] === cur[0] && edit.c[1] === cur[1] ? edit.v : rows[cur[0]]?.[cur[1]] ?? ""}
              onChange={(e) => setEdit({ c: cur, v: e.target.value })} onBlur={() => { if (edit) { setCell(edit.c[0], edit.c[1], edit.v); setEdit(null); } }} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
            {stats && <span className="sheet-stats mono">Sum {stats.sum.toLocaleString("en-US")} · Avg {Math.round(stats.avg).toLocaleString("en-US")} · {stats.n} cells</span>}
            <button className="ib sm" title="Add row" onClick={() => insertRow(rows.length || 1)}><Icon i={Add01Icon} size={13} /></button>
            <button className="ib sm" title="Download CSV" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv" })); a.download = path.split(/[\\/]/).pop()!; a.click(); }}><Icon i={Download04Icon} size={13} /></button>
          </div>
          <div className="grid-wrap">
            <table className="grid" onMouseUp={() => { dragging.current = false; }}>
              <thead><tr><th style={{ width: 40 }} />{Array.from({ length: cols }).map((_, c) => <th key={c} className={c >= range.c0 && c <= range.c1 ? "hl" : ""}>{COL(c)}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: shown }).map((_, r) => (
                  <tr key={r + "-" + wave} className={r === 0 && view.length ? "head-row" : ""}>
                    <td className={`rh ${r >= range.r0 && r <= range.r1 ? "hl" : ""}`}>{r + 1}</td>
                    {Array.from({ length: cols }).map((_, c) => {
                      const v = view[r]?.[c] ?? "";
                      const editing = edit && edit.c[0] === r && edit.c[1] === c;
                      return (
                        <td key={c} className={`${inRange(r, c) ? "rng" : ""} ${cur[0] === r && cur[1] === c ? "cur" : ""} ${r > 0 && isNum(v) ? "num" : ""}`}
                          onMouseDown={(e) => { if (e.button !== 0) return; grid.current?.focus(); if (e.shiftKey) setAnchor(anchor ?? cur); else setAnchor([r, c]); setCur([r, c]); dragging.current = true; }}
                          onMouseEnter={() => { if (dragging.current) setCur([r, c]); }}
                          onDoubleClick={() => setEdit({ c: [r, c], v })}
                          onContextMenu={(e) => menu(e, r, c)}>
                          {editing ? (
                            <input className="cell-edit" autoFocus value={edit!.v} onChange={(e) => setEdit({ c: [r, c], v: e.target.value })}
                              onBlur={() => { setCell(r, c, edit!.v); setEdit(null); }}
                              onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); setCell(r, c, edit!.v); setEdit(null); setCur(e.key === "Enter" ? [r + 1, c] : [r, c + 1]); grid.current?.focus(); } if (e.key === "Escape") { setEdit(null); grid.current?.focus(); } }} />
                          ) : v ? (
                            <span className={`${wave ? "rv" : ""} ${running ? "pending" : ""}`} style={{ ["--d" as string]: wave ? delay(r) : "0ms" }}>{display(r, v)}</span>
                          ) : !view.length && r < 13 && c < 6 ? (
                            <span className={`ph ${running ? "sh" : ""}`} style={{ width: [62, 34, 48, 44, 40, 30][c] + "%", marginLeft: c === 3 ? "auto" : 0, animationDelay: r * 60 + "ms" }} />
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {totals.some((t) => t !== null) && !running && (
                  <tr className="total-row"><td className="rh">Σ</td>{Array.from({ length: cols }).map((_, c) => <td key={c} className="num">{totals[c] !== null && totals[c] !== undefined ? totals[c]!.toLocaleString("en-US") : c === 0 ? "Total" : ""}</td>)}</tr>
                )}
              </tbody>
            </table>
          </div>
          {wave > 0 && <Wave key={wave} />}
        </div>
      </div>
      <div className="float-comp">
        <Composer compact run={running ? "running" : "idle"} onSend={(t) => fillSheet(path, rows.length ? `${t}\n\nCurrent sheet:\n${toCsv(rows)}` : t)}
          placeholder={rows.length ? "Ask Zero to change, extend or clean this sheet…" : "Describe what this sheet should contain; Zero fills it…"} />
      </div>
    </div>
  );
}
