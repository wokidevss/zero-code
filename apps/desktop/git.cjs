// Git for Zero: status, branches, diffs, commits and a worktree per thread.
const { execFile } = require("node:child_process");
const path = require("node:path");

const git = (cwd, args) => new Promise((resolve, reject) => {
  execFile("git", args, { cwd, windowsHide: true, maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
    if (err) reject(new Error((stderr || err.message).trim()));
    else resolve(stdout);
  });
});

async function isRepo(cwd) {
  try { return (await git(cwd, ["rev-parse", "--is-inside-work-tree"])).trim() === "true"; } catch { return false; }
}

async function status(cwd) {
  if (!(await isRepo(cwd))) return { repo: false };
  const out = await git(cwd, ["status", "--porcelain=v1", "-b", "-uall"]);
  const lines = out.split("\n").filter(Boolean);
  const head = lines.shift() || "";
  const m = head.match(/^## (?:No commits yet on )?([^.\s]+)(?:\.\.\.(\S+))?(?: \[(?:ahead (\d+))?,? ?(?:behind (\d+))?\])?/);
  const files = lines.map((l) => ({ x: l[0], y: l[1], path: l.slice(3).replace(/^.* -> /, "") }));
  let stats = {};
  try {
    const num = await git(cwd, ["diff", "--numstat", "HEAD"]);
    for (const l of num.split("\n").filter(Boolean)) { const [a, d, p] = l.split("\t"); stats[p] = { add: Number(a) || 0, del: Number(d) || 0 }; }
  } catch { /* no HEAD yet */ }
  return {
    repo: true, branch: m?.[1] || "HEAD", upstream: m?.[2] || null, ahead: Number(m?.[3] || 0), behind: Number(m?.[4] || 0),
    files: files.map((f) => ({ ...f, code: f.x === "?" ? "A" : f.x === "D" || f.y === "D" ? "D" : f.x === "A" ? "A" : "M", ...(stats[f.path] || { add: 0, del: 0 }) })),
  };
}

async function branches(cwd) {
  const out = await git(cwd, ["branch", "--format=%(refname:short)|%(HEAD)|%(committerdate:relative)"]);
  return out.split("\n").filter(Boolean).map((l) => { const [name, head, when] = l.split("|"); return { name, current: head === "*", when }; });
}

const diff = (cwd, file) => git(cwd, ["diff", "HEAD", "--", file]).catch(() => git(cwd, ["diff", "--", file]));
const log = async (cwd) => (await git(cwd, ["log", "-n", "20", "--format=%h|%s|%an|%cr"])).split("\n").filter(Boolean).map((l) => { const [hash, subject, author, when] = l.split("|"); return { hash, subject, author, when }; });

async function commit(cwd, message, files) {
  if (files?.length) await git(cwd, ["add", "--", ...files]);
  else await git(cwd, ["add", "-A"]);
  await git(cwd, ["commit", "-m", message]);
  return status(cwd);
}
const checkout = (cwd, branch, create) => git(cwd, create ? ["checkout", "-b", branch] : ["checkout", branch]).then(() => status(cwd));
const push = (cwd) => git(cwd, ["push", "-u", "origin", "HEAD"]);
const init = (cwd) => git(cwd, ["init"]).then(() => status(cwd));

// A worktree per thread keeps parallel agents from editing the same checkout.
async function worktree(cwd, branch) {
  const root = (await git(cwd, ["rev-parse", "--show-toplevel"])).trim();
  const dir = path.join(path.dirname(root), `${path.basename(root)}.worktrees`, branch.replace(/[^\w.-]/g, "-"));
  await git(root, ["worktree", "add", "-b", branch, dir]);
  return dir;
}

async function remote(cwd) {
  if (!(await isRepo(cwd))) return { repo: false };
  const url = (await git(cwd, ["remote", "get-url", "origin"]).catch(() => "")).trim();
  const branch = (await git(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]).catch(() => "")).trim();
  const web = url.replace(/^git@([^:]+):/, "https://$1/").replace(/\.git$/, "");
  return { repo: true, url: url || null, web: url ? web : null, branch };
}

module.exports = { remote, status, branches, diff, log, commit, checkout, push, init, worktree, isRepo };

// ---------- multi-session version control ----------
async function graph(cwd, n = 60) {
  const out = await git(cwd, ["log", "--all", "-n", String(n), "--date-order", "--format=%h|%p|%D|%s|%an|%cr"]).catch(() => "");
  return out.split("\n").filter(Boolean).map((l) => {
    const [hash, parents, refs, subject, author, when] = l.split("|");
    return { hash, parents: parents ? parents.split(" ") : [], refs: refs ? refs.split(", ").map((r) => r.replace(/^HEAD -> /, "")) : [], head: refs?.startsWith("HEAD"), subject, author, when };
  });
}
async function worktrees(cwd) {
  const out = await git(cwd, ["worktree", "list", "--porcelain"]).catch(() => "");
  return out.split("\n\n").filter(Boolean).map((b) => {
    const get = (k) => b.split("\n").find((l) => l.startsWith(k + " "))?.slice(k.length + 1);
    return { path: get("worktree"), head: get("HEAD"), branch: get("branch")?.replace("refs/heads/", ""), detached: b.includes("\ndetached") };
  });
}
async function compare(cwd, branch, base) {
  const counts = (await git(cwd, ["rev-list", "--left-right", "--count", `${base}...${branch}`]).catch(() => "0\t0")).trim().split(/\s+/);
  const stat = await git(cwd, ["diff", "--shortstat", `${base}...${branch}`]).catch(() => "");
  return { behind: Number(counts[0] || 0), ahead: Number(counts[1] || 0), stat: stat.trim() };
}
const merge = (cwd, branch) => git(cwd, ["merge", "--no-ff", "-m", `Merge ${branch}`, branch]);
const deleteBranch = (cwd, branch, force) => git(cwd, ["branch", force ? "-D" : "-d", branch]);
const removeWorktree = (cwd, dir) => git(cwd, ["worktree", "remove", "--force", dir]);
const fetch = (cwd) => git(cwd, ["fetch", "--all", "--prune"]);
const pull = (cwd) => git(cwd, ["pull", "--ff-only"]);
async function identity(cwd) {
  const get = (k) => git(cwd || process.cwd(), ["config", "--global", k]).then((x) => x.trim()).catch(() => "");
  return { name: await get("user.name"), email: await get("user.email") };
}
async function setIdentity(name, email) {
  if (name) await git(process.cwd(), ["config", "--global", "user.name", name]);
  if (email) await git(process.cwd(), ["config", "--global", "user.email", email]);
  return identity();
}
async function defaultBranch(cwd) {
  const r = await git(cwd, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]).catch(() => "");
  if (r.trim()) return r.trim().replace(/^origin\//, "");
  const b = await branches(cwd).catch(() => []);
  return b.find((x) => x.name === "main")?.name ?? b.find((x) => x.name === "master")?.name ?? b[0]?.name ?? "main";
}

Object.assign(module.exports, { graph, worktrees, compare, merge, deleteBranch, removeWorktree, fetch, pull, identity, setIdentity, defaultBranch });
