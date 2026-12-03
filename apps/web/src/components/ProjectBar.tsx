import { useEffect, useRef, useState } from "react";
import {
  ArrowDown01Icon, GitBranchIcon, ComputerIcon, CloudIcon, FolderOpenIcon, Settings02Icon, Tick02Icon, Add01Icon,
  GitForkIcon, ServerStack01Icon, FolderAddIcon, Loading03Icon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconData } from "../icons";
import { useCoarse, useStore } from "../store";
import { gitApi, type Branch } from "../bridge";
import { sshApi } from "../bridge3";
import { Popover } from "../ui";
import { ProjectMark } from "./Sidebar";
import { editProject } from "./ProjectEditor";

const ENVS: { id: "local" | "worktree" | "cloud" | "ssh"; label: string; d: string; i: IconData; soon?: boolean }[] = [
  { id: "local", label: "Local", d: "Work directly in the folder", i: ComputerIcon },
  { id: "worktree", label: "Worktree", d: "Own branch and folder per thread", i: GitForkIcon },
  { id: "cloud", label: "Cloud", d: "Hosted sandboxes are coming later", i: CloudIcon, soon: true },
  { id: "ssh", label: "Remote (SSH)", d: "Run on another machine", i: ServerStack01Icon },
];

/** The strip under the composer: where and on what this thread will run. */
export function ProjectBar() {
  const s = useCoarse();
  const p = s.projects.find((x) => x.id === s.projectId) ?? s.projects[0];
  const [menu, setMenu] = useState<"" | "proj" | "env" | "dev" | "branch">("");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [newB, setNewB] = useState("");
  const [busy, setBusy] = useState(false);
  const [hosts, setHosts] = useState<string[] | null>(null);
  useEffect(() => { if (menu === "dev" && !hosts) sshApi.hosts().then((r) => setHosts(r.hosts.map((h) => h.host))).catch(() => setHosts([])); }, [menu, hosts]);
  const r = { proj: useRef<HTMLButtonElement>(null), env: useRef<HTMLButtonElement>(null), dev: useRef<HTMLButtonElement>(null), branch: useRef<HTMLButtonElement>(null) };
  const close = () => setMenu("");
  const env = ENVS.find((e) => e.id === (p.env ?? "local")) ?? ENVS[0];

  useEffect(() => { if (menu === "branch") gitApi.branches(p.path).then(setBranches).catch(() => setBranches([])); }, [menu, p.path]);
  useEffect(() => { gitApi.status(p.path).then((st) => st.repo && st.branch && s.patchProject(p.id, { branch: st.branch })).catch(() => {}); }, [p.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const checkout = async (b: string, create = false) => {
    setBusy(true);
    try { const st = await gitApi.checkout(p.path, b, create); s.patchProject(p.id, { branch: st.branch ?? b }); close(); }
    catch (e) { s.toast({ title: "Couldn't switch branch", body: String(e), tone: "error" }); }
    setBusy(false);
  };

  return (
    <div className="pbar">
      <button ref={r.proj} className="pb" onClick={() => setMenu(menu === "proj" ? "" : "proj")}><ProjectMark p={p} size={16} /><span className="trunc">{p.name}</span><Icon i={ArrowDown01Icon} size={11} /></button>
      <button ref={r.env} className="pb" onClick={() => setMenu(menu === "env" ? "" : "env")}><Icon i={env.i} size={13} /><span>{env.label}</span><Icon i={ArrowDown01Icon} size={11} /></button>
      <button ref={r.dev} className="pb" onClick={() => setMenu(menu === "dev" ? "" : "dev")}><Icon i={p.device && p.device !== "This PC" ? ServerStack01Icon : ComputerIcon} size={13} /><span className="trunc" style={{ maxWidth: 140 }}>{p.device ?? "This PC"}</span><Icon i={ArrowDown01Icon} size={11} /></button>
      <button ref={r.branch} className="pb" onClick={() => setMenu(menu === "branch" ? "" : "branch")}><Icon i={GitBranchIcon} size={13} /><span className="trunc" style={{ maxWidth: 160 }}>{p.branch ?? "No git"}</span><Icon i={ArrowDown01Icon} size={11} /></button>
      <span className="grow" />
      <button className="pb ghost" title={p.path} onClick={() => s.addProject()}><Icon i={FolderOpenIcon} size={13} /><span className="trunc mono" style={{ maxWidth: 180 }}>{p.path}</span></button>
      <button className="pb ghost icon" title="Edit project" onClick={() => editProject(p.id)}><Icon i={Settings02Icon} size={14} /></button>

      <Popover open={menu === "proj"} onClose={close} anchor={r.proj} place="bottom-start" width={250}>
        <div className="pop-h">Project</div>
        {s.projects.map((x) => (
          <button key={x.id} className="pop-i" onClick={() => { s.set({ projectId: x.id }); close(); }}>
            <ProjectMark p={x} size={18} /><span className="trunc">{x.name}</span><span className="r">{x.id === p.id && <Icon i={Tick02Icon} size={14} />}</span>
          </button>
        ))}
        <div className="pop-sep" />
        <button className="pop-i" onClick={() => { close(); editProject(p.id); }}><Icon i={Settings02Icon} size={15} /> Edit {p.name}…</button>
        <button className="pop-i" onClick={() => { close(); s.addProject(); }}><Icon i={FolderAddIcon} size={15} /> Open folder…</button>
      </Popover>

      <Popover open={menu === "env"} onClose={close} anchor={r.env} place="bottom-start" width={270}>
        <div className="pop-h">Run in</div>
        {ENVS.map((e) => (
          <button key={e.id} className="pop-i tall" disabled={e.soon} onClick={() => { if (e.id === "ssh" && (!p.device || p.device === "This PC" || !p.remotePath)) { close(); editProject(p.id, "env"); s.patchProject(p.id, { env: "ssh" }); return; } s.patchProject(p.id, { env: e.id }); if (e.id === "worktree") s.setPrefs({ worktrees: true }); close(); }}>
            <Icon i={e.i} size={16} /><span><div>{e.label}{e.soon && <span className="chip" style={{ marginLeft: 6 }}>Soon</span>}</div><div className="d">{e.d}</div></span><span className="r">{env.id === e.id && <Icon i={Tick02Icon} size={14} />}</span>
          </button>
        ))}
      </Popover>

      <Popover open={menu === "dev"} onClose={close} anchor={r.dev} place="bottom-start" width={230}>
        <div className="pop-h">Device</div>
        {["This PC", ...(hosts ?? [])].map((d) => (
          <button key={d} className="pop-i" onClick={() => { s.patchProject(p.id, { device: d, env: d === "This PC" ? p.env === "ssh" ? "local" : p.env : "ssh" }); close(); if (d !== "This PC" && !p.remotePath) editProject(p.id, "env"); }}>
            <Icon i={d === "This PC" ? ComputerIcon : ServerStack01Icon} size={15} /><span className="trunc">{d}</span><span className="r">{(p.device ?? "This PC") === d && <Icon i={Tick02Icon} size={14} />}</span>
          </button>
        ))}
        {hosts === null && <div className="pop-i muted"><Icon i={Loading03Icon} size={13} className="spin" /> Looking for SSH hosts…</div>}
        {hosts?.length === 0 && <div className="pop-i muted" style={{ fontSize: "0.8rem" }}>No SSH hosts in ~/.ssh/config</div>}
        <div className="pop-sep" />
        <button className="pop-i" onClick={() => { close(); editProject(p.id, "env"); }}><Icon i={Settings02Icon} size={15} /> Remote settings…</button>
      </Popover>

      <Popover open={menu === "branch"} onClose={close} anchor={r.branch} place="bottom-start" width={280}>
        <div className="pop-h">Branches {busy && <Icon i={Loading03Icon} size={12} className="spin" />}</div>
        <div style={{ maxHeight: 260, overflowY: "auto" }}>
          {branches.map((b) => (
            <button key={b.name} className="pop-i" onClick={() => checkout(b.name)}>
              <Icon i={GitBranchIcon} size={14} /><span className="trunc">{b.name}</span>
              <span className="r">{b.current ? <Icon i={Tick02Icon} size={14} /> : <span className="mi-hint">{b.when}</span>}</span>
            </button>
          ))}
          {!branches.length && <div className="pop-i muted">Not a git repository</div>}
        </div>
        <div className="pop-sep" />
        <div className="pop-i"><Icon i={Add01Icon} size={14} />
          <input className="pop-input" placeholder="Create branch…" value={newB} onChange={(e) => setNewB(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && newB.trim()) { checkout(newB.trim(), true); setNewB(""); } }} />
        </div>
      </Popover>
    </div>
  );
}
