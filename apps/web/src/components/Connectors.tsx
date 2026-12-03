/* Connectors: official remote MCP servers and synced cloud folders that every agent can use. */
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import * as si from "simple-icons";
import {
  Search01Icon, Tick02Icon, Loading03Icon, Add01Icon, MoreHorizontalIcon, Cancel01Icon, AlertCircleIcon, FolderOpenIcon, PlugSocketIcon, ArrowUpRight01Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../icons";
import { native, fileOps } from "../bridge";
import { useStore } from "../store";
import { Switch, spring, openContextMenu } from "../ui";
import { Favicon } from "../effects";
import { sound } from "../sound";

type Server = { id: string; name: string; url: string; cat: string; site: string; d: string; auth?: "none" | "optional"; transport?: "sse"; custom?: boolean; connected: boolean; on: boolean; at: number | null };
type Drive = { id: string; name: string; site: string; path: string | null; on: boolean };
type Api = {
  list: () => Promise<{ servers: Server[]; drives: Drive[] }>; connect: (id: string) => Promise<boolean>; cancel: (id: string) => Promise<void>;
  disconnect: (id: string) => Promise<boolean>; setOn: (id: string, on: boolean) => Promise<boolean>; addCustom: (c: { name: string; url?: string; command?: string; auth?: string }) => Promise<string>;
  removeCustom: (id: string) => Promise<boolean>; test: (id: string) => Promise<{ ok: boolean; tools: string[]; server?: string }>;
  onEvent: (cb: (ev: { id: string; type: "browser" | "done" | "error"; url?: string; message?: string }) => void) => () => void;
};
const api = (native as unknown as { connectors?: Api } | undefined)?.connectors;

// Brand marks from Simple Icons where they exist, the site's own icon otherwise.
const SI: Record<string, { path: string; hex: string } | undefined> = {
  notion: si.siNotion, linear: si.siLinear, atlassian: si.siJira, clickup: si.siClickup, airtable: si.siAirtable, zapier: si.siZapier,
  figma: si.siFigma, canva: si.siCanva, webflow: si.siWebflow, wix: si.siWix, sentry: si.siSentry, supabase: si.siSupabase, vercel: si.siVercel,
  posthog: si.siPosthog, huggingface: si.siHuggingface, "cloudflare-docs": si.siCloudflare, stripe: si.siStripe, paypal: si.siPaypal, square: si.siSquare,
  intercom: si.siIntercom, gdrive: si.siGoogledrive, dropbox: si.siDropbox, icloud: si.siIcloud,
};
export function Logo({ id, site, size = 22 }: { id: string; site: string; size?: number }) {
  const ic = SI[id];
  if (!ic) return <span className="cx-logo"><Favicon host={site} size={size} /></span>;
  const dark = ["000000", "111111", "181717"].includes(ic.hex.toLowerCase());
  return <span className={`cx-logo ${dark ? "mono" : ""}`} style={{ ["--b" as string]: `#${ic.hex}` }}><svg viewBox="0 0 24 24" width={size} height={size} aria-hidden><path d={ic.path} /></svg></span>;
}

const CATS = ["All", "Connected", "Docs & projects", "Design", "Engineering", "Business", "Files", "Custom"];

export function Connectors() {
  const s = useStore();
  const [data, setData] = useState<{ servers: Server[]; drives: Drive[] } | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [busy, setBusy] = useState<Record<string, { step: "browser" | "testing"; url?: string } | undefined>>({});
  const [tools, setTools] = useState<Record<string, string[]>>({});
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState({ name: "", url: "", kind: "url" as "url" | "command" });
  const load = () => api?.list().then(setData);
  useEffect(() => { void load(); }, []);
  useEffect(() => api?.onEvent(async (ev) => {
    if (ev.type === "browser") setBusy((b) => ({ ...b, [ev.id]: { step: "browser", url: ev.url } }));
    else if (ev.type === "error") { setBusy((b) => ({ ...b, [ev.id]: undefined })); if (ev.message !== "Cancelled") s.toast({ title: "Couldn't connect", body: ev.message, tone: "error" }); }
    else if (ev.type === "done") {
      setBusy((b) => ({ ...b, [ev.id]: { step: "testing" } }));
      await load();
      const r = await api!.test(ev.id).catch(() => null);
      setBusy((b) => ({ ...b, [ev.id]: undefined }));
      const name = data?.servers.find((x) => x.id === ev.id)?.name ?? "Connector";
      if (r?.ok) { setTools((t) => ({ ...t, [ev.id]: r.tools })); sound("done"); s.toast({ title: `${name} connected`, body: `${r.tools.length} tools ready for every agent.`, tone: "ok" }); }
      else s.toast({ title: `${name} connected`, body: "Signed in. Tools load on the next run.", tone: "ok" });
    }
  }), [data, s]);

  const servers = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.servers ?? []).filter((x) => (!t || `${x.name} ${x.d} ${x.cat}`.toLowerCase().includes(t)) && (cat === "All" || (cat === "Connected" ? x.connected : x.cat === cat)))
      .sort((a, b) => Number(b.connected) - Number(a.connected));
  }, [data, q, cat]);
  const drives = (data?.drives ?? []).filter((d) => (cat === "All" || cat === "Files" || (cat === "Connected" && d.on)) && (!q || d.name.toLowerCase().includes(q.toLowerCase())));
  const connectedCount = (data?.servers.filter((x) => x.connected).length ?? 0) + (data?.drives.filter((d) => d.on).length ?? 0);

  const connect = async (x: Server) => { setBusy((b) => ({ ...b, [x.id]: { step: "browser" } })); await api?.connect(x.id); };
  const test = async (x: Server) => {
    setBusy((b) => ({ ...b, [x.id]: { step: "testing" } }));
    try { const r = await api!.test(x.id); setTools((t) => ({ ...t, [x.id]: r.tools })); s.toast({ title: `${x.name} is working`, body: `${r.tools.length} tools: ${r.tools.slice(0, 4).join(", ")}${r.tools.length > 4 ? "…" : ""}`, tone: "ok" }); }
    catch (e) { s.toast({ title: `${x.name} needs attention`, body: String(e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ""), tone: "error" }); }
    setBusy((b) => ({ ...b, [x.id]: undefined }));
  };
  const menu = (e: React.MouseEvent, x: Server) => openContextMenu(e, [
    { label: "Check connection", icon: Tick02Icon, onClick: () => void test(x) },
    ...(x.auth !== "none" ? [{ label: "Sign in again", icon: ArrowUpRight01Icon, onClick: () => void connect(x) }] : []),
    { label: x.custom ? "Remove" : "Disconnect", icon: Cancel01Icon, danger: true, onClick: async () => { if (x.custom) await api?.removeCustom(x.id); else await api?.disconnect(x.id); void load(); } },
  ]);

  if (!api) return <div className="cx-note">Connectors run in the Zero desktop app.</div>;
  if (!data) return <div className="cx-grid">{Array.from({ length: 6 }, (_, i) => <div key={i} className="cx-tile skel" />)}</div>;
  return (
    <div className="cx">
      <div className="cx-bar">
        <div className="cx-search"><Icon i={Search01Icon} size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${data.servers.length + data.drives.length} integrations`} /></div>
        <button className="btn sm" onClick={() => setAdding((a) => !a)}><Icon i={Add01Icon} size={12} /> Custom server</button>
      </div>
      <div className="cx-cats">
        {CATS.map((c) => (
          <button key={c} className={cat === c ? "on" : ""} onClick={() => setCat(c)}>
            {cat === c && <motion.span layoutId="cx-cat" className="bg" transition={spring} />}
            {c}{c === "Connected" && connectedCount > 0 && <span className="n">{connectedCount}</span>}
          </button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {adding && (
          <motion.form className="cx-add" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            onSubmit={async (e) => { e.preventDefault(); try { const local = custom.kind === "command"; const id = await api.addCustom(local ? { name: custom.name, command: custom.url } : { name: custom.name, url: custom.url }); setCustom({ name: "", url: "", kind: custom.kind }); setAdding(false); await load(); if (local) { s.toast({ title: "Local server added", body: "It starts with each agent run.", tone: "ok" }); return; } const x = (await api.list()).servers.find((y) => y.id === id); if (x) void connect(x); } catch (err) { s.toast({ title: "That URL didn't work", body: String(err), tone: "error" }); } }}>
            <div className="cx-kind">{(["url", "command"] as const).map((k) => <button type="button" key={k} className={custom.kind === k ? "on" : ""} onClick={() => setCustom({ ...custom, kind: k })}>{k === "url" ? "Remote URL" : "Local command"}</button>)}</div>
            <input className="input" placeholder="Name" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
            <input className="input mono" placeholder={custom.kind === "url" ? "https://example.com/mcp" : "npx -y @modelcontextprotocol/server-postgres postgres://localhost/db"} value={custom.url} onChange={(e) => setCustom({ ...custom, url: e.target.value })} required />
            <button className="btn ink" disabled={custom.kind === "url" ? !/^https:\/\//.test(custom.url) : !custom.url.trim()}>{custom.kind === "url" ? "Add and sign in" : "Add server"}</button>
          </motion.form>
        )}
      </AnimatePresence>

      <motion.div className="cx-grid" layout>
        <AnimatePresence initial={false}>
          {servers.map((x) => {
            const b = busy[x.id];
            return (
              <motion.div key={x.id} layout className={`cx-tile ${x.connected ? "on" : ""}`} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={spring}
                onContextMenu={(e) => x.connected && menu(e, x)}>
                <div className="cx-top">
                  <Logo id={x.id} site={x.site} />
                  <div className="cx-name"><b>{x.name}</b><span>{x.cat}{x.auth === "none" ? " · no sign-in" : ""}</span></div>
                  {x.connected && !b && <Switch on={x.on} onChange={async (v) => { await api.setOn(x.id, v); void load(); }} />}
                </div>
                <p className="cx-d">{x.d}</p>
                <div className="cx-foot">
                  {b?.step === "browser" ? (
                    <><span className="cx-wait"><span className="spinner" /> Finish in your browser</span><span className="grow" /><button className="lnk" onClick={() => { void api.cancel(x.id); setBusy((y) => ({ ...y, [x.id]: undefined })); }}>Cancel</button></>
                  ) : b?.step === "testing" ? (
                    <span className="cx-wait"><Icon i={Loading03Icon} size={12} className="spin" /> Checking tools…</span>
                  ) : x.connected ? (
                    <><span className="cx-ok"><Icon i={Tick02Icon} size={12} stroke={2.4} /> {tools[x.id] ? `${tools[x.id].length} tools` : "Connected"}</span><span className="grow" /><button className="ib sm" title="More" onClick={(e) => menu(e, x)}><Icon i={MoreHorizontalIcon} size={14} /></button></>
                  ) : (
                    <button className="btn sm cx-connect" onClick={() => void connect(x)}>{x.auth === "none" ? "Turn on" : "Connect"}</button>
                  )}
                </div>
              </motion.div>
            );
          })}
          {drives.map((d) => (
            <motion.div key={d.id} layout className={`cx-tile ${d.on ? "on" : ""} ${d.path ? "" : "off"}`} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={spring}>
              <div className="cx-top">
                <Logo id={d.id} site={d.site} />
                <div className="cx-name"><b>{d.name}</b><span>Synced folder</span></div>
                {d.path && <Switch on={d.on} onChange={async (v) => { await api.setOn(d.id, v); void load(); }} />}
              </div>
              <p className="cx-d">{d.path ? <span className="mono trunc" title={d.path}>{d.path}</span> : `Install ${d.name} for desktop and sign in; Zero finds the folder automatically.`}</p>
              <div className="cx-foot">
                {d.path ? <><span className={d.on ? "cx-ok" : "cx-mute"}>{d.on ? <><Icon i={Tick02Icon} size={12} stroke={2.4} /> Agents can use it</> : "Off"}</span><span className="grow" /><button className="ib sm" title="Open folder" onClick={() => void fileOps.reveal(d.path!)}><Icon i={FolderOpenIcon} size={13} /></button></>
                  : <span className="cx-mute"><Icon i={AlertCircleIcon} size={12} /> Not found on this PC</span>}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
      {!servers.length && !drives.length && <div className="cx-note"><Icon i={PlugSocketIcon} size={18} /> Nothing matches. Add any MCP server with “Custom server”.</div>}
    </div>
  );
}
