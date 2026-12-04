/* Settings › System › Uninstall: removes Zero and everything it keeps on this computer, after saying exactly
   what goes and asking the person to type a word, so it can't happen by accident. */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Alert02Icon, Cancel01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { Switch, spring } from "../ui";

type Item = { path: string; label: string };
type Plan = { data: Item[]; files: Item[]; app: string; dev: boolean; manual: string | null };
type Api = { plan: () => Promise<Plan>; run: (o: { files: boolean }) => Promise<{ ok: boolean; dryRun?: boolean; paths: string[] }> };
const api = () => (window.zero as unknown as { uninstall?: Api } | undefined)?.uninstall;

const WORD = "uninstall";

export function UninstallSection() {
  const [open, setOpen] = useState(false);
  if (!api()) return null;
  return (
    <>
      <h2 className="uni-h2">Danger zone</h2>
      <div className="set-card uni-card">
        <div className="set-row">
          <div className="l"><div className="n">Uninstall Zero Code</div><div className="d">Remove the app and everything Zero saved on this computer: threads, settings, sign-ins, keys, apps and bots. This can't be undone.</div></div>
          <button className="btn sm uni-danger" onClick={() => setOpen(true)}><Icon i={Delete02Icon} size={13} /> Uninstall…</button>
        </div>
      </div>
      {/* On body: the settings view is animated, and a transformed parent would trap a fixed overlay inside it. */}
      {createPortal(<AnimatePresence>{open && <UninstallDialog onClose={() => setOpen(false)} />}</AnimatePresence>, document.body)}
    </>
  );
}

function UninstallDialog({ onClose }: { onClose: () => void }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [files, setFiles] = useState(true);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => { void api()!.plan().then(setPlan); }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [busy, onClose]);

  const go = async () => {
    setBusy(true);
    const r = await api()!.run({ files });
    // A real uninstall closes Zero; only dev runs come back here.
    if (r.dryRun) { setBusy(false); setDone(`Dev run, nothing deleted. A real uninstall would remove ${r.paths.length} folder${r.paths.length === 1 ? "" : "s"} and the app.`); }
  };
  const ready = typed.trim().toLowerCase() === WORD && !busy;

  return (
    <motion.div className="scrim am-scrim" onMouseDown={() => !busy && onClose()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="uni-dlg" role="alertdialog" aria-labelledby="uni-t" onMouseDown={(e) => e.stopPropagation()} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }} transition={spring}>
        <div className="uni-head">
          <span className="uni-ic"><Icon i={Alert02Icon} size={18} /></span>
          <div className="grow"><h3 id="uni-t">Uninstall Zero Code?</h3><p>Zero will close, then remove itself and its data. <b>This can't be undone.</b></p></div>
          {!busy && <button className="ib sm" onClick={onClose} title="Cancel"><Icon i={Cancel01Icon} size={14} /></button>}
        </div>

        {!plan ? <div className="sys-load"><span className="spinner" /> Looking for Zero's files…</div> : (
          <div className="uni-body">
            <div className="uni-label">Will be deleted</div>
            <ul className="uni-list">
              {plan.app !== "dev" && plan.app !== "package" && plan.app !== "none" && <li><b>The Zero Code app</b><small>with its shortcuts, Start menu entry and startup settings</small></li>}
              {plan.data.map((d) => <li key={d.path}><b>{d.label}</b><small>{d.path}</small></li>)}
              <li><b>Bots' computers</b><small>the Linux accounts Zero made for bots, if any</small></li>
            </ul>
            {plan.files.length > 0 && (
              <div className="uni-files">
                <div className="grow"><b>Also delete files agents made for you</b>{plan.files.map((f) => <small key={f.path}>{f.label}: {f.path}</small>)}</div>
                <Switch on={files} onChange={setFiles} />
              </div>
            )}
            <p className="uni-note">Your project folders, and the agents themselves (Claude Code, Codex and their sign-ins), are not touched.</p>
            {plan.manual && <p className="uni-note warn">{plan.manual}</p>}
            {done ? <div className="uni-done">{done}</div> : (
              <label className="uni-confirm"><span>Type <code>{WORD}</code> to confirm</span>
                <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ready && void go()} placeholder={WORD} spellCheck={false} disabled={busy} />
              </label>
            )}
          </div>
        )}

        <div className="uni-actions">
          <button className="btn sm" onClick={onClose} disabled={busy}>{done ? "Close" : "Cancel"}</button>
          {!done && <button className="btn sm uni-go" onClick={() => void go()} disabled={!ready}>{busy ? <><span className="spinner" /> Uninstalling…</> : <><Icon i={Delete02Icon} size={13} /> Uninstall and delete everything</>}</button>}
        </div>
      </motion.div>
    </motion.div>
  );
}
