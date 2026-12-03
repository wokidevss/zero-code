/* Line diffs for edit previews: real +/− counts and only the lines that changed (with a little context),
   for Claude's Edit/MultiEdit/Write inputs and Codex's unified diffs. */
export type Row = { t: " " | "+" | "-" | "gap"; text: string; o?: number; n?: number; skipped?: number };

/** LCS line diff (fine for edit-sized inputs; very large inputs fall back to remove-all/add-all). */
export function lineDiff(a: string, b: string, o0 = 1, n0 = 1): Row[] {
  const A = a ? a.split(/\r?\n/) : [], B = b ? b.split(/\r?\n/) : [];
  if (A.length * B.length > 640000) return [...A.map((t, i) => ({ t: "-" as const, text: t, o: o0 + i })), ...B.map((t, i) => ({ t: "+" as const, text: t, n: n0 + i }))];
  const m = A.length, n = B.length;
  const L: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const rows: Row[] = []; let i = 0, j = 0;
  while (i < m && j < n) {
    if (A[i] === B[j]) { rows.push({ t: " ", text: A[i], o: o0 + i, n: n0 + j }); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) { rows.push({ t: "-", text: A[i], o: o0 + i }); i++; }
    else { rows.push({ t: "+", text: B[j], n: n0 + j }); j++; }
  }
  while (i < m) { rows.push({ t: "-", text: A[i], o: o0 + i }); i++; }
  while (j < n) { rows.push({ t: "+", text: B[j], n: n0 + j }); j++; }
  return rows;
}

/** Rows from a unified diff (git diff output). */
export function parseUnified(d: string): Row[] {
  const rows: Row[] = []; let o = 0, n = 0, started = false;
  for (const line of d.split(/\r?\n/)) {
    const h = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (h) { if (started) rows.push({ t: "gap", text: "" }); o = Number(h[1]); n = Number(h[2]); started = true; continue; }
    if (!started || line.startsWith("\\")) continue;
    if (line.startsWith("+")) rows.push({ t: "+", text: line.slice(1), n: n++ });
    else if (line.startsWith("-")) rows.push({ t: "-", text: line.slice(1), o: o++ });
    else rows.push({ t: " ", text: line.slice(1), o: o++, n: n++ });
  }
  return rows;
}

/** Every edit shape agents send, as diff rows. */
export function editRows(input: Record<string, unknown>): Row[] {
  if (typeof input.diff === "string" && input.diff) return parseUnified(input.diff);
  if (Array.isArray(input.edits)) {
    const out: Row[] = [];
    (input.edits as { old_string?: string; new_string?: string }[]).forEach((e, k) => { if (k) out.push({ t: "gap", text: "" }); out.push(...lineDiff(String(e.old_string ?? ""), String(e.new_string ?? ""))); });
    return out;
  }
  if (typeof input.old_string === "string" || typeof input.new_string === "string") return lineDiff(String(input.old_string ?? ""), String(input.new_string ?? ""));
  if (typeof input.content === "string") return lineDiff("", input.content);
  return [];
}

export const countRows = (rows: Row[]) => rows.reduce((c, r) => (r.t === "+" ? { ...c, add: c.add + 1 } : r.t === "-" ? { ...c, del: c.del + 1 } : c), { add: 0, del: 0 });

/** Keep changed lines with `ctx` lines around them; long unchanged runs become one "N unchanged lines" row. */
export function hunks(rows: Row[], ctx = 3): Row[] {
  const keep = rows.map((r) => r.t !== " ");
  const near = rows.map((_, i) => { for (let k = Math.max(0, i - ctx); k <= Math.min(rows.length - 1, i + ctx); k++) if (keep[k]) return true; return false; });
  const out: Row[] = []; let skip = 0;
  rows.forEach((r, i) => {
    if (r.t === "gap" || near[i] || r.t !== " ") { if (skip) { out.push({ t: "gap", text: "", skipped: skip }); skip = 0; } out.push(r); }
    else skip++;
  });
  if (skip && out.length) out.push({ t: "gap", text: "", skipped: skip });
  return out;
}
