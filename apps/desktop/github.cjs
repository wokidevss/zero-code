// GitHub through the official gh CLI: sign-in (device code), account, repos, pull requests,
// checks and issues. Tokens stay in gh's own credential store.
const { spawn, execFile } = require("node:child_process");
const { shell } = require("electron");

const IS_WIN = process.platform === "win32";

function gh(args, cwd, input) {
  return new Promise((resolve, reject) => {
    const c = spawn("gh", args, { cwd, windowsHide: true, env: { ...process.env, GH_PROMPT_DISABLED: "1", NO_COLOR: "1", GH_NO_UPDATE_NOTIFIER: "1" } });
    let out = "", err = "";
    c.stdout.on("data", (d) => (out += d));
    c.stderr.on("data", (d) => (err += d));
    c.on("error", (e) => reject(e));
    c.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error((err || out).trim().split("\n").slice(-2).join(" ") || `gh exited ${code}`))));
    if (input) c.stdin.end(input); else c.stdin.end();
  });
}
const json = async (args, cwd) => JSON.parse((await gh(args, cwd)) || "null");
const q = (s) => String(s); // gh.exe takes argv directly, no shell quoting needed

async function installed() {
  return new Promise((r) => execFile("gh", ["--version"], { windowsHide: true }, (e, o) => r(e ? null : String(o).split("\n")[0])));
}

async function status() {
  const v = await installed();
  if (!v) return { installed: false };
  try {
    const u = await json(["api", "user", "--jq", "{login: .login, name: .name, avatar: .avatar_url, url: .html_url}"]);
    let scopes = "";
    try { scopes = (await gh(["auth", "status"]).catch((e) => e.message)).match(/Token scopes:\s*(.*)/i)?.[1] ?? ""; } catch { /* optional */ }
    return { installed: true, version: v, signedIn: true, user: u, scopes };
  } catch {
    return { installed: true, version: v, signedIn: false };
  }
}

// Device-code sign-in: emits the one-time code and URL, finishes when the user approves in the browser.
let loginProc = null;
function login(emit) {
  if (loginProc) { try { loginProc.kill(); } catch { /* gone */ } }
  const c = spawn("gh", ["auth", "login", "--hostname", "github.com", "--git-protocol", "https", "--web", "--skip-ssh-key", "--scopes", "repo,read:org,workflow"], { windowsHide: true, env: { ...process.env, NO_COLOR: "1" } });
  loginProc = c;
  let buf = "", sent = false;
  const onData = (d) => {
    buf += d;
    const code = buf.match(/code[^A-Z0-9]*([A-Z0-9]{4}-[A-Z0-9]{4})/i)?.[1];
    const url = buf.match(/https:\/\/github\.com\/login\/device\S*/)?.[0];
    if (code && url && !sent) { sent = true; emit({ type: "code", code, url }); shell.openExternal(url); c.stdin.write("\n"); }
  };
  c.stdout.on("data", onData);
  c.stderr.on("data", onData);
  c.on("close", (code) => { loginProc = null; emit(code === 0 ? { type: "done" } : { type: "error", message: buf.trim().split("\n").slice(-1)[0] || `gh exited ${code}` }); });
  return true;
}
function cancelLogin() { if (loginProc) { try { if (IS_WIN) spawn("taskkill", ["/pid", String(loginProc.pid), "/T", "/F"]); else loginProc.kill(); } catch { /* gone */ } loginProc = null; } }
const logout = () => gh(["auth", "logout", "--hostname", "github.com"], undefined, "Y\n");
const setupGit = () => gh(["auth", "setup-git"]);

const repos = (limit = 50) => json(["repo", "list", "--limit", String(limit), "--json", "name,nameWithOwner,description,isPrivate,updatedAt,url,primaryLanguage,stargazerCount"]);
const repoView = (cwd) => json(["repo", "view", "--json", "name,nameWithOwner,description,url,defaultBranchRef,isPrivate,stargazerCount,forkCount,openGraphImageUrl,owner"], cwd);
const prs = (cwd, state = "open") => json(["pr", "list", "--state", state, "--limit", "30", "--json", "number,title,state,isDraft,headRefName,baseRefName,author,url,updatedAt,reviewDecision,statusCheckRollup,additions,deletions"], cwd);
const prView = (cwd, n) => json(["pr", "view", String(n), "--json", "number,title,body,state,url,headRefName,baseRefName,mergeable,reviewDecision,statusCheckRollup,additions,deletions,files,comments"], cwd);
const issues = (cwd) => json(["issue", "list", "--limit", "30", "--json", "number,title,state,labels,author,url,updatedAt"], cwd);
const runs = (cwd) => json(["run", "list", "--limit", "10", "--json", "databaseId,displayTitle,status,conclusion,headBranch,event,url,createdAt,workflowName"], cwd);

async function prCreate(cwd, { title, body, base, head, draft }) {
  const args = ["pr", "create", "--title", title, "--body-file", "-", "--head", head];
  if (base) args.push("--base", base);
  if (draft) args.push("--draft");
  const out = await gh(args, cwd, body || " ");
  return out.trim().split("\n").pop();
}
const prMerge = (cwd, n, method = "squash") => gh(["pr", "merge", String(n), `--${method}`, "--delete-branch"], cwd);
const prCheckout = (cwd, n) => gh(["pr", "checkout", String(n)], cwd);
const clone = (repo, dir) => gh(["repo", "clone", repo, q(dir)]);
const createRepo = (cwd, name, priv) => gh(["repo", "create", q(name), priv ? "--private" : "--public", "--source", ".", "--remote", "origin", "--push"], cwd);

module.exports = { status, login, cancelLogin, logout, setupGit, repos, repoView, prs, prView, issues, runs, prCreate, prMerge, prCheckout, clone, createRepo, installed };
