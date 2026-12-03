// Where bots' own computers run: on this PC in WSL (sandbox.cjs) or in the cloud with E2B (e2b.cjs).
// The user picks once in the Bots tab; everything else calls this module and doesn't care which.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const FILE = path.join(os.homedir(), ".zero", "computer.json");
const read = () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } };
const wsl = () => require("./sandbox.cjs");
const e2b = () => require("./e2b.cjs");

function provider() { return read().provider === "e2b" ? "e2b" : "wsl"; }
function setProvider(p) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ ...read(), provider: p === "e2b" ? "e2b" : "wsl", chosen: true }, null, 2));
}
const impl = () => (provider() === "e2b" ? e2b() : wsl());

/** Both options' state, so the setup screen can show the choice. */
async function status() {
  const [w, c] = await Promise.all([wsl().status().catch((e) => ({ wsl: false, ready: false, error: String(e.message) })), e2b().status()]);
  const p = provider();
  return { provider: p, chosen: !!read().chosen, ready: p === "e2b" ? c.ready : !!w.ready, wsl: w, e2b: c };
}

module.exports = {
  provider, setProvider, status,
  setup: (...a) => wsl().setup(...a),
  start: (id) => impl().start(id),
  stop: (id) => impl().stop(id),
  running: (id) => impl().running(id),
  shot: (id, w) => impl().shot(id, w),
  act: (id, a) => impl().act(id, a),
  exec: (id, c, t) => impl().exec(id, c, t),
  remove: (id) => impl().remove(id),
  // Bot files are browsable from Windows only for WSL computers.
  homeOf: (id) => (provider() === "wsl" ? wsl().homeOf(id) : null),
  dispose: () => { try { wsl().dispose(); } catch { /* none */ } return e2b().dispose().catch(() => {}); },
};
