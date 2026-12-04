/* Update notices. The desktop app checks GitHub Releases; when a newer Zero Code is out, a card slides in with
   "Update now". "Later" hides it for a few hours, but a pill stays in the titlebar and the card comes back on the
   next launch or after the snooze, so an update is never forgotten. */
import { useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Download04Icon, Cancel01Icon, ArrowUpRight01Icon, RefreshIcon } from "@hugeicons/core-free-icons";
import { Icon, Logo } from "../icons";
import { native, type UpdateState } from "../bridge";
import { useStore } from "../store";
import { spring } from "../ui";

const SNOOZE = 4 * 60 * 60 * 1000;

let state: UpdateState = { status: "idle", current: "" };
let snoozed = false;
let wake: ReturnType<typeof setTimeout> | undefined;
let manualCheck = false;
// What the card and pill render from: a new object on every change, so React sees snoozes as well as updates.
let view = { s: state, snoozed };
const subs = new Set<() => void>();
const emit = () => { view = { s: state, snoozed }; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };

if (native?.update) {
  native.update.state().then((s) => { state = s; emit(); }).catch(() => {});
  native.update.onState((s) => {
    const done = manualCheck && (s.status === "latest" || s.status === "available" || s.status === "idle");
    state = s;
    emit();
    if (done) {
      manualCheck = false;
      if (s.status === "latest") useStore.getState().toast({ title: "You're up to date", body: `Zero Code ${s.current} is the latest version.`, tone: "ok" });
    }
  });
}

const pending = (s: UpdateState) => s.status === "available" || s.status === "downloading" || s.status === "ready";

/** From the command palette or settings: check now and show the card whatever the snooze says. */
export function checkForUpdates() {
  if (!native?.update) return;
  if (pending(state)) { show(); return; }
  manualCheck = true;
  void native.update.check();
}

const useUpdate = () => useSyncExternalStore(subscribe, () => view);

/** "Later" hides the card for a few hours; the titlebar pill stays, and the card comes back by itself. */
function later() { clearTimeout(wake); snoozed = true; wake = setTimeout(show, SNOOZE); emit(); }
function show() { clearTimeout(wake); snoozed = false; emit(); }

/** The titlebar reminder while an update waits and its card is snoozed. */
export function UpdatePill() {
  const { s, snoozed } = useUpdate();
  if (!pending(s) || !snoozed) return null;
  const label = s.status === "ready" ? "Restart to update" : s.status === "downloading" ? `Updating ${s.percent ?? 0}%` : "Update available";
  return (
    <button className="upd-pill no-drag" onClick={show} title={`Zero Code ${s.version ?? ""} is ready`}>
      <span className="upd-dot" /> {label}
    </button>
  );
}

export function UpdateCard() {
  const { s, snoozed } = useUpdate();
  const open = pending(s) && !snoozed;
  const api = native?.update;
  return (
    <AnimatePresence>
      {open && api && (
        <motion.div className="upd-card" role="status" initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }} transition={spring}>
          <div className="upd-head">
            <Logo size={28} />
            <div className="upd-tx">
              <div className="t1">{s.status === "ready" ? "Update ready" : `Zero Code ${s.version} is out`}</div>
              <div className="t2">
                {s.status === "ready" ? `Restart to finish updating to ${s.version}. Your threads and settings stay put.`
                  : s.status === "downloading" ? `Downloading ${s.version}…`
                  : s.error ? `The download didn't finish. ${s.error}`
                  : s.notes || `You're on ${s.current}.`}
              </div>
            </div>
            {s.status !== "downloading" && <button className="ib sm" onClick={later} title="Remind me later"><Icon i={Cancel01Icon} size={14} /></button>}
          </div>
          {s.status === "downloading" && <div className="upd-bar"><motion.span animate={{ width: `${s.percent ?? 0}%` }} transition={{ duration: 0.25 }} /></div>}
          <div className="upd-actions">
            {s.status !== "downloading" && <button className="btn sm upd-link" onClick={() => api.open()}>What's new <Icon i={ArrowUpRight01Icon} size={12} /></button>}
            <span className="grow" />
            {s.status === "available" && <button className="btn sm" onClick={later}>Later</button>}
            {s.status === "available" && (s.manual
              ? <button className="btn sm ink" onClick={() => api.download()}>Download <Icon i={ArrowUpRight01Icon} size={13} /></button>
              : <button className="btn sm ink" onClick={() => api.download()}><Icon i={Download04Icon} size={13} /> {s.error ? "Try again" : "Update now"}</button>)}
            {s.status === "ready" && <button className="btn sm" onClick={later}>Later</button>}
            {s.status === "ready" && <button className="btn sm ink" onClick={() => api.install()}><Icon i={RefreshIcon} size={13} /> Restart now</button>}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
