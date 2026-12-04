/* How Zero fits into the computer: start at sign-in, shortcuts, the app menu and "Open with Zero Code".
   Every switch reads and changes the real thing (shortcut files, login items, Explorer's menu), so it matches
   what the installer set up too. Shared by Settings › System and the onboarding step. */
import { useEffect, useState } from "react";
import { Switch } from "../ui";
import { UninstallSection } from "./Uninstall";

export type SystemState = {
  platform: string; dev: boolean;
  login: boolean; loginMinimized: boolean;
  desktopShortcut: boolean | null; menuEntry: boolean | null; folderMenu: boolean | null; inApplications: boolean | null;
};
type SystemApi = { state: () => Promise<SystemState>; set: (key: string, on: boolean) => Promise<SystemState | { error: string }>; onOpenFolder: (cb: (path: string) => void) => () => void };
export const systemApi = () => (window.zero as unknown as { system?: SystemApi } | undefined)?.system;

function useSystem() {
  const [st, setSt] = useState<SystemState | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { void systemApi()?.state().then(setSt); }, []);
  const set = async (key: string, on: boolean) => {
    setErr(null);
    if (st) setSt({ ...st, [key]: on }); // feels instant; the real state replaces it a moment later
    const r = await systemApi()?.set(key, on);
    if (r && "error" in r) { setErr(r.error); setSt(await systemApi()!.state()); } else if (r) setSt(r);
  };
  return { st, set, err };
}

/** The switches themselves, as rows. `compact` is the onboarding layout. */
export function SystemOptions({ compact }: { compact?: boolean }) {
  const { st, set, err } = useSystem();
  if (!systemApi()) return <p className="lead">These options are only available in the desktop app.</p>;
  if (!st) return <div className="sys-load"><span className="spinner" /> Checking this computer…</div>;
  const win = st.platform === "win32", mac = st.platform === "darwin";
  const menuName = win ? "Start menu" : "app menu";
  const rows: { k: string; n: string; d: string; on: boolean; show: boolean; disabled?: boolean }[] = [
    { k: "login", n: "Open Zero when you sign in", d: "Your agents, bots and routines are ready as soon as your computer is.", on: st.login, show: true },
    { k: "loginMinimized", n: "Start minimised", d: mac ? "Open in the background at sign-in, without a window." : "At sign-in, open in the taskbar instead of popping up a window.", on: st.loginMinimized, show: true, disabled: !st.login },
    { k: "desktopShortcut", n: "Desktop shortcut", d: "A Zero Code icon on your desktop.", on: Boolean(st.desktopShortcut), show: st.desktopShortcut !== null },
    { k: "menuEntry", n: `Show in the ${menuName}`, d: win ? "Find Zero from Start and search. Windows also uses this for Zero's taskbar icon." : "Find Zero in your applications menu and launcher search.", on: Boolean(st.menuEntry), show: st.menuEntry !== null },
    { k: "folderMenu", n: "“Open with Zero Code” on folders", d: "Right-click any folder in File Explorer to open it as a project.", on: Boolean(st.folderMenu), show: st.folderMenu !== null },
  ];
  return (
    <div className={compact ? "ob2-labs sys-opts" : "set-card"}>
      {rows.filter((r) => r.show).map((r) => compact ? (
        <div key={r.k} className={r.disabled ? "off" : ""}><span><b>{r.n}</b><small>{r.d}</small></span><Switch on={r.on && !r.disabled} onChange={(v) => !r.disabled && void set(r.k, v)} /></div>
      ) : (
        <div key={r.k} className={`set-row ${r.disabled ? "off" : ""}`}><div className="l"><div className="n">{r.n}</div><div className="d">{r.d}</div></div><Switch on={r.on && !r.disabled} onChange={(v) => !r.disabled && void set(r.k, v)} /></div>
      ))}
      {mac && st.inApplications === false && (
        compact
          ? <div><span><b>Move to Applications</b><small>Zero is running from {"Downloads or a disk image"}. Move it so it stays put and updates cleanly.</small></span><button className="btn" onClick={() => void set("moveToApplications", true)}>Move</button></div>
          : <div className="set-row"><div className="l"><div className="n">Move to Applications</div><div className="d">Zero isn't in your Applications folder. Move it so it stays put, opens from Launchpad and updates cleanly.</div></div><button className="btn" onClick={() => void set("moveToApplications", true)}>Move</button></div>
      )}
      {err && <div className="ac-err">{err}</div>}
    </div>
  );
}

export function SystemSettings() {
  const st = useSystemPlatform();
  return (
    <>
      <div className="set-title"><h1>System</h1></div>
      <p className="lead">How Zero fits into your computer: starting up, shortcuts and where you can open it from.</p>
      <SystemOptions />
      {st === "win32" && <p className="set-tip">To pin Zero to the taskbar, right-click its icon in the taskbar while it's open and choose <b>Pin to taskbar</b>. Windows only lets you do that yourself.</p>}
      {st === "darwin" && <p className="set-tip">To keep Zero in the Dock, right-click its Dock icon and choose <b>Options › Keep in Dock</b>.</p>}
      <UninstallSection />
    </>
  );
}
const useSystemPlatform = () => (window.zero as unknown as { platform?: string } | undefined)?.platform;
