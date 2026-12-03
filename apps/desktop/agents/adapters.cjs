// Adapters that drive the user's own installed agent CLIs and normalise their output.
// Zero never touches credentials: each CLI uses the login the user made with it.
//
// Normalised events sent to the UI:
//   { type: "session", sessionId }
//   { type: "text", delta }                      streamed assistant text
//   { type: "thinking", delta }
//   { type: "tool", id, name, input }            a tool call started
//   { type: "tool_result", id, ok, output }      a tool call finished
//   { type: "done", ok, usage, durationMs, costUsd }
//   { type: "error", message }

const { spawn, execFile, execFileSync } = require("node:child_process");
const readline = require("node:readline");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSystemPrompt } = require("./prompt.cjs");

const IS_WIN = process.platform === "win32";

// Apps launched from a shortcut may not inherit the user's PATH; add the places agent CLIs install to.
(function widenPath() {
  const home = os.homedir();
  const extra = IS_WIN
    ? [path.join(home, ".local", "bin"), path.join(process.env.APPDATA || path.join(home, "AppData", "Roaming"), "npm"), path.join(process.env.LOCALAPPDATA || path.join(home, "AppData", "Local"), "Programs", "Ollama"), path.join(home, ".bun", "bin")]
    : [path.join(home, ".local", "bin"), "/usr/local/bin", "/opt/homebrew/bin", path.join(home, ".npm-global", "bin"), path.join(home, ".bun", "bin")];
  const sep = IS_WIN ? ";" : ":";
  const cur = (process.env.PATH || "").split(sep);
  for (const d of extra) if (fs.existsSync(d) && !cur.some((c) => c.toLowerCase() === d.toLowerCase())) cur.push(d);
  process.env.PATH = cur.join(sep);
})();

const AGENTS = {
  claude: { bin: "claude", name: "Claude Code" },
  codex: { bin: "codex", name: "Codex" },
  gemini: { bin: "gemini", name: "Gemini CLI" },
  opencode: { bin: "opencode", name: "OpenCode" },
  ollama: { bin: "ollama", name: "Ollama" },
};

// Resolve the real executable. A .exe takes arguments directly; npm installs .cmd
// shims that need cmd.exe and careful quoting, so long text always goes via stdin.
const { resolveBin, needsShell, clearCache } = require("./bins.cjs");
const quoteCmd = (a) => (/^[\w.:/\\=-]+$/.test(a) ? a : `"${String(a).replace(/"/g, '""')}"`);

function spawnBin(bin, args, opts) {
  const file = resolveBin(bin);
  if (needsShell(file)) return spawn(`"${file}"`, args.map(quoteCmd), { ...opts, shell: true });
  return spawn(file, args, opts);
}

function tempPromptFile(text) {
  const f = path.join(os.tmpdir(), `zero-system-prompt-${process.pid}.md`);
  fs.writeFileSync(f, text);
  return f;
}
function tempMcpConfig(mcp, runId, extra = {}) {
  const f = path.join(os.tmpdir(), `zero-mcp-${runId}.json`);
  // Written with owner-only access: it carries connector tokens for this run.
  fs.writeFileSync(f, JSON.stringify({ mcpServers: { zero: { type: "stdio", ...mcp }, ...extra } }), { mode: 0o600 });
  setTimeout(() => fs.rm(f, { force: true }, () => {}), 10 * 60 * 1000);
  return f;
}
// Synced cloud folders the user turned on: tell the agent where they are.
const withDirs = (o) => (o.addDirs?.length ? [...(o.rules || []), `Connected folders you can read and write: ${o.addDirs.map((d) => `${d.name} at ${d.path}`).join("; ")}.`] : o.rules);

function version(bin) {
  return new Promise((resolve) => {
    const file = resolveBin(bin);
    const shell = needsShell(file);
    execFile(shell ? `"${file}"` : file, ["--version"], { shell, timeout: 15000, windowsHide: true }, (err, stdout) => {
      if (err) return resolve(null);
      resolve(String(stdout).trim().split("\n")[0]);
    });
  });
}

// Codex caches the models this account may use; ordered by priority, hidden ones dropped.
function codexModels(home = process.env.CODEX_HOME || path.join(os.homedir(), ".codex")) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(home, "models_cache.json"), "utf8"));
    return (j.models || []).filter((m) => m.visibility !== "hide").sort((x, y) => (x.priority ?? 99) - (y.priority ?? 99)).map((m) => ({ slug: m.slug, name: m.display_name || m.slug, note: m.description || "" }));
  } catch { return []; }
}

async function detect() {
  clearCache(); // pick up CLIs installed since the last check
  return Promise.all(
    Object.entries(AGENTS).map(async ([id, a]) => {
      const v = await version(a.bin);
      return { id, name: a.name, installed: Boolean(v), version: v, path: v ? resolveBin(a.bin) : null, ...(id === "codex" ? { models: codexModels() } : {}) };
    }),
  );
}

// ---------- argument builders ----------

const CLAUDE_EFFORT = { Low: "low", Medium: "medium", High: "high", Max: "max" };
const CODEX_EFFORT = { Low: "low", Medium: "medium", High: "high", Max: "high" };

// Read-only and interactive tools never need the user's OK.
const SAFE_TOOLS = ["Read", "Glob", "Grep", "LS", "NotebookRead", "TodoWrite", "Task", "Agent", "WebSearch", "WebFetch", "ToolSearch", "Skill", "BashOutput", "ListMcpResourcesTool", "ReadMcpResourceTool", "ExitPlanMode"];

function claudeArgs(o) {
  const args = ["-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
    "--permission-mode", o.mode === "plan" ? "plan" : o.perm === "all" ? "bypassPermissions" : o.perm === "ask" ? "default" : "acceptEdits",
    "--append-system-prompt-file", tempPromptFile(buildSystemPrompt(withDirs(o), Boolean(o.mcp)))];
  for (const d of o.addDirs || []) args.push("--add-dir", d.path);
  if (o.model) args.push("--model", o.model);
  if (o.effort && CLAUDE_EFFORT[o.effort]) args.push("--effort", CLAUDE_EFFORT[o.effort]);
  if (o.sessionId) args.push("--resume", o.sessionId);
  if (o.mcp) {
    // Anything not pre-approved asks the user through Zero instead of being silently refused.
    const extra = o.extraMcp || {};
    args.push("--mcp-config", tempMcpConfig(o.mcp, o.runId, extra), "--allowedTools", ["mcp__zero", ...SAFE_TOOLS, ...Object.keys(extra).map((k) => `mcp__${k}`), ...(o.allow || [])].join(","));
    // Claude Code's own question tool can't show UI in headless runs; agents use Zero's ask_user card.
    // Zero has its own questions and artifacts; Claude Code's built-in versions would bypass them.
    args.push("--disallowedTools", ["AskUserQuestion", "Artifact", "ArtifactComments", "ArtifactData", ...(o.disallow || [])].join(","));
    if (o.perm !== "all") args.push("--permission-prompt-tool", "mcp__zero__approve");
  } else if (o.allow?.length) args.push("--allowedTools", o.allow.join(","));
  return args;
}

// CLIs without a system-prompt flag get Zero's rules ahead of the task.
const withRules = (o) => `${buildSystemPrompt(withDirs(o), Boolean(o.mcp))}\n\n# Task\n${o.prompt}`;

function codexArgs(o) {
  const args = ["exec", "--json", "--skip-git-repo-check", ...(o.perm === "all" ? ["--dangerously-bypass-approvals-and-sandbox"] : ["--sandbox", "workspace-write", "-c", "sandbox_workspace_write.network_access=true"]), "-C", o.cwd];
  if (o.model) args.push("--model", o.model);
  if (o.effort) args.push("-c", `model_reasoning_effort=${CODEX_EFFORT[o.effort] || "medium"}`);
  // Without this, codex exec sends no reasoning at all, so the thread has nothing to show while it thinks.
  args.push("-c", 'model_reasoning_summary="detailed"');
  if (o.mcp) {
    const env = Object.entries(o.mcp.env || {}).map(([k, v]) => `${k}=${JSON.stringify(String(v))}`).join(",");
    // The Codex app's own computer/browser plugins would bypass Zero (no live view, raw JS in the transcript).
    // In Zero runs the agent uses Zero's computer and browser tools instead.
    for (const p of ["computer-use@openai-bundled", "unified-computer-use@openai-bundled", "chrome@openai-bundled", "browser@openai-bundled"]) args.push("-c", `plugins."${p}".enabled=false`);
    args.push("-c", "mcp_servers.node_repl.enabled=false");
    args.push("-c", `mcp_servers.zero.command=${JSON.stringify(o.mcp.command)}`, "-c", `mcp_servers.zero.args=${JSON.stringify(o.mcp.args || [])}`, "-c", `mcp_servers.zero.env={${env}}`, "-c", "mcp_servers.zero.startup_timeout_sec=20", "-c", 'mcp_servers.zero.default_tools_approval_mode="approve"');
  }
  // Connected services as Codex MCP servers; tokens travel in env vars, never on the command line.
  for (const [id, s] of Object.entries(o.extraMcp || {})) {
    const key = id.replace(/[^a-z0-9]/gi, "_");
    if (s.type === "stdio") { args.push("-c", `mcp_servers.${key}.command=${JSON.stringify(s.command)}`, "-c", `mcp_servers.${key}.args=${JSON.stringify(s.args || [])}`); continue; }
    if (s.type !== "http") continue;
    args.push("-c", `mcp_servers.${key}.url="${s.url}"`);
    if (s.headers?.Authorization) args.push("-c", `mcp_servers.${key}.bearer_token_env_var="ZERO_MCP_${key.toUpperCase()}"`);
  }
  for (const d of o.addDirs || []) args.push("--add-dir", d.path);
  if (o.sessionId) return codexResume(args, o);
  args.push("-"); // read the prompt from stdin
  return args;
}
/** Continue a Codex session: `codex exec resume <id> -`. Resume has no --sandbox/-C/--add-dir, so those become config. */
function codexResume(args, o) {
  const out = ["exec", "resume"];
  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (a === "--sandbox") { out.push("-c", `sandbox_mode="${args[++i]}"`); continue; }
    if (a === "-C") { i++; continue; } // the process already runs in the workspace
    if (a === "--add-dir") { i++; continue; } // gathered below
    out.push(a);
  }
  const roots = (o.addDirs || []).map((d) => d.path);
  if (roots.length && o.perm !== "all") out.push("-c", `sandbox_workspace_write.writable_roots=${JSON.stringify(roots)}`);
  out.push(String(o.sessionId), "-");
  return out;
}

function geminiArgs(o) {
  const args = ["--output-format", "stream-json", "--approval-mode", o.perm === "all" ? "yolo" : "auto_edit"];
  if (o.model) args.push("-m", o.model);
  return args;
}

function opencodeArgs(o) {
  const args = ["run", "--format", "json"];
  if (o.model) args.push("--model", o.model);
  args.push(withRules(o));
  return args;
}

// ---------- parsers: one JSON object per line -> normalised events ----------

// Tool inputs stream in as JSON fragments. Pull out the string fields written so far, so the UI can show
// an artifact or file being written live instead of nothing until the call is complete.
const LIVE_KEYS = ["title", "kind", "code", "file_path", "content", "command", "description", "path", "name"];
function partialInput(json) {
  try { return JSON.parse(json); } catch { /* still streaming */ }
  const out = {};
  for (const k of LIVE_KEYS) {
    const m = new RegExp(`"${k}"\\s*:\\s*"`).exec(json);
    if (!m) continue;
    let i = m.index + m[0].length, raw = "";
    while (i < json.length) { const c = json[i]; if (c === "\\") { raw += json.slice(i, i + 2); i += 2; continue; } if (c === '"') break; raw += c; i++; }
    raw = raw.replace(/\\u[0-9a-fA-F]{0,3}$|\\$/, ""); // drop an escape cut off mid-way
    try { out[k] = JSON.parse(`"${raw}"`); } catch { out[k] = raw; }
  }
  return out;
}

function claudeParser(emit) {
  let sawText = false;
  const live = new Map(); // content block index -> tool being written
  return (ev) => {
    if (ev.type === "system" && ev.subtype === "init") emit({ type: "session", sessionId: ev.session_id, model: ev.model });
    else if (ev.type === "stream_event" && !ev.parent_tool_use_id && (ev.event?.type === "content_block_start" && ev.event.content_block?.type === "tool_use" || ev.event?.delta?.type === "input_json_delta")) {
      const e = ev.event;
      if (e.type === "content_block_start") {
        const b = { id: e.content_block.id, name: e.content_block.name, json: "", at: 0 };
        live.set(e.index, b);
        emit({ type: "tool", id: b.id, name: b.name, input: {} });
      } else {
        const b = live.get(e.index);
        if (!b) return;
        b.json += e.delta.partial_json || "";
        // Big inputs (artifacts, new files) update a few times a second; small ones are not worth it.
        if (Date.now() - b.at > 140 && b.json.length > 60) { b.at = Date.now(); emit({ type: "tool", id: b.id, name: b.name, input: partialInput(b.json) }); }
      }
    }
    else if (ev.type === "stream_event") {
      // A new text section (after a tool or a thinking pass) starts a new paragraph.
      if (ev.event?.type === "content_block_start" && ev.event.content_block?.type === "text" && sawText) emit({ type: "text", delta: "\n\n" });
      const d = ev.event?.delta;
      if (d?.type === "text_delta") sawText = true;
      if (d?.type === "text_delta") emit({ type: "text", delta: d.text });
      else if (d?.type === "thinking_delta") emit({ type: "thinking", delta: d.thinking });
    } else if (ev.type === "assistant") {
      if (ev.error || ev.is_api_error_message) {
        const text = (ev.message?.content || []).map((c) => c.text || "").join(" ").trim();
        const hint = ev.error === "authentication_failed" ? " Run `claude` in a terminal and use /login, then try again." : "";
        emit({ type: "error", message: (text || "Claude Code returned an error.") + hint, code: ev.error });
        return;
      }
      // Subagent activity arrives tagged with its parent Task call; surface it as progress on that card.
      if (ev.parent_tool_use_id) {
        for (const c of ev.message?.content || []) {
          if (c.type !== "tool_use") continue;
          const arg = c.input?.file_path || c.input?.pattern || c.input?.command || c.input?.query || "";
          emit({ type: "tool_progress", id: ev.parent_tool_use_id, text: `${c.name} ${String(arg).split(/[\\/]/).pop()}`.trim() });
        }
        return;
      }
      for (const c of ev.message?.content || []) if (c.type === "tool_use") emit({ type: "tool", id: c.id, name: c.name, input: c.input });
    } else if (ev.type === "user") {
      if (ev.parent_tool_use_id) return;
      for (const c of ev.message?.content || []) {
        if (c.type !== "tool_result") continue;
        const output = Array.isArray(c.content) ? c.content.map((x) => x.text || "").join("") : String(c.content ?? "");
        emit({ type: "tool_result", id: c.tool_use_id, ok: !c.is_error, output: output.slice(0, 4000) });
      }
    } else if (ev.type === "result") {
      emit({ type: "done", ok: ev.subtype === "success" && !ev.is_error, usage: ev.usage, durationMs: ev.duration_ms, costUsd: ev.total_cost_usd });
    }
  };
}

function codexParser(emit) {
  const said = { text: false, thinking: false };
  return (ev) => {
    const it = ev.item;
    if (ev.type === "thread.started") emit({ type: "session", sessionId: ev.thread_id });
    else if (ev.type === "item.started" && it?.type === "command_execution") emit({ type: "tool", id: it.id, name: "Bash", input: { command: it.command } });
    else if (ev.type === "item.started" && it?.type === "web_search") emit({ type: "tool", id: it.id, name: "WebSearch", input: { query: (it.query || it.action?.query || (it.action?.queries || []).join(", ") || "") } });
    else if ((ev.type === "item.started" || ev.type === "item.completed") && /^mcp_?tool_?call$/i.test(it?.type || "")) {
      // Zero's own tools (artifacts, browser, docs, mods...) show as steps, same as with Claude.
      const id = it.id; const name = `mcp__${it.server || "zero"}__${it.tool || it.name || "tool"}`;
      emit({ type: "tool", id, name, input: it.arguments && typeof it.arguments === "object" ? it.arguments : {} });
      if (ev.type === "item.completed") {
        const r = it.result || {}; const content = Array.isArray(r.content) ? r.content.map((x) => x.text || "").join("") : typeof r === "string" ? r : JSON.stringify(r.structured_content ?? r);
        emit({ type: "tool_result", id, ok: it.status !== "failed" && !it.error && !r.is_error, output: String(it.error?.message || content || "").slice(0, 4000) });
      }
    }
    else if (ev.type === "item.completed" && it) {
      // Separate consecutive messages and reasoning summaries instead of running them together.
      if (it.type === "agent_message") { emit({ type: "text", delta: (said.text ? "\n\n" : "") + it.text }); said.text = true; }
      else if (it.type === "reasoning") { emit({ type: "thinking", delta: (said.thinking ? "\n\n" : "") + (it.text || it.summary || "") }); said.thinking = true; }
      else if (it.type === "web_search") { const qq = (it.query || it.action?.query || (it.action?.queries || []).join(", ") || ""); emit({ type: "tool", id: it.id, name: "WebSearch", input: { query: qq } }); emit({ type: "tool_result", id: it.id, ok: true, output: `Web search results for query: "${qq}"` }); }
      else if (it.type === "command_execution") emit({ type: "tool_result", id: it.id, ok: it.exit_code === 0, output: String(it.aggregated_output || "").slice(0, 4000) });
      else if (it.type === "file_change") {
        for (const ch of it.changes || []) {
          const id = `${it.id}:${ch.path}`;
          // Codex only says which file changed; work out what changed so Zero can show a real diff.
          emit({ type: "tool", id, name: "Edit", input: { file_path: ch.path, kind: ch.kind, diff: fileDiff(ch.path, ch.kind) } });
          emit({ type: "tool_result", id, ok: true, output: ch.kind || "" });
        }
      }
    } else if (ev.type === "turn.completed") emit({ type: "done", ok: true, usage: ev.usage });
    else if (ev.type === "turn.failed" || ev.type === "error") emit({ type: "error", message: ev.error?.message || ev.message || "Codex failed" });
  };
}

/** A unified diff for one file an agent just changed: git when the file is tracked, else the whole file as added. */
function fileDiff(file, kind) {
  try {
    const p = path.resolve(String(file));
    const dir = path.dirname(p);
    if (kind !== "add") {
      try {
        const out = execFileSync("git", ["diff", "--no-color", "--unified=3", "--", p], { cwd: dir, encoding: "utf8", timeout: 4000, windowsHide: true, maxBuffer: 2e6 });
        if (out.trim()) return out.slice(0, 60000);
      } catch { /* not a repo, or git missing */ }
    }
    if (kind === "delete") return "";
    const text = fs.readFileSync(p, "utf8");
    if (text.length > 120000) return "";
    const lines = text.split(/\r?\n/);
    return `@@ -0,0 +1,${lines.length} @@\n` + lines.map((l) => "+" + l).join("\n");
  } catch { return ""; }
}

function genericParser(emit) {
  // Gemini CLI stream-json and OpenCode json share a loose shape; take what we recognise.
  return (ev) => {
    const part = ev.part || ev;
    if (ev.type === "init" && ev.session_id) emit({ type: "session", sessionId: ev.session_id });
    else if ((ev.type === "message" && ev.role === "assistant") || ev.type === "text") emit({ type: "text", delta: part.content ?? part.text ?? "" });
    else if (ev.type === "tool_use") emit({ type: "tool", id: part.tool_id || part.id || part.callID, name: part.tool_name || part.tool || "Tool", input: part.parameters || part.state?.input || {} });
    else if (ev.type === "tool_result") emit({ type: "tool_result", id: part.tool_id || part.id || part.callID, ok: part.status !== "error", output: String(part.output ?? "").slice(0, 4000) });
    else if (ev.type === "result" || ev.type === "step_finish") emit({ type: "done", ok: ev.status !== "error", usage: ev.stats || part.tokens });
    else if (ev.type === "error") emit({ type: "error", message: part.message || "Agent error" });
  };
}

const RUNNERS = {
  claude: { args: claudeArgs, parse: claudeParser, stdin: (o) => o.prompt },
  codex: { args: codexArgs, parse: codexParser, stdin: withRules },
  gemini: { args: geminiArgs, parse: genericParser, stdin: withRules },
  opencode: { args: opencodeArgs, parse: genericParser, stdin: () => "" },
};

/**
 * Start a run. Returns { stop }. `emit` receives normalised events.
 * opts: { agent, prompt, cwd, model?, effort?, mode?, sessionId?, rules? }
 */
function run(opts, emit) {
  const runner = RUNNERS[opts.agent];
  if (!runner) { emit({ type: "error", message: `${opts.agent} can't run tasks yet` }); return { stop() {} }; }

  const started = Date.now();
  let finished = false;
  const finish = (ev) => { if (!finished) { finished = true; emit(ev); } };

  // Remote device: run the same CLI over SSH in the remote folder; the prompt (with Zero's rules) goes on stdin.
  const remote = opts.ssh && (opts.agent === "claude" || opts.agent === "codex");
  const remoteCmd = remote && (opts.agent === "claude"
    ? `cd '${opts.ssh.path}' && claude -p --output-format stream-json --verbose --include-partial-messages --permission-mode acceptEdits${opts.model ? " --model " + opts.model : ""}`
    : `cd '${opts.ssh.path}' && codex exec --json --skip-git-repo-check --sandbox workspace-write -`);
  const [sshHost, sshPort] = remote ? opts.ssh.host.split(":") : [];
  const child = remote
    ? spawn("ssh", ["-o", "BatchMode=yes", ...(sshPort ? ["-p", sshPort] : []), sshHost, remoteCmd], { windowsHide: true })
    : spawnBin(AGENTS[opts.agent].bin, runner.args(opts), {
    cwd: opts.cwd,
    windowsHide: true,
    env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1", ...(opts.agent === "claude" ? { ENABLE_TOOL_SEARCH: "false" } : {}), ...(opts.env || {}), ...Object.fromEntries(Object.entries(opts.extraMcp || {}).filter(([, s]) => s.headers?.Authorization).map(([id, s]) => [`ZERO_MCP_${id.replace(/[^a-z0-9]/gi, "_").toUpperCase()}`, s.headers.Authorization.replace(/^Bearer /, "")])) },
  });
  child.stdin.on("error", () => {});
  child.stdin.end(remote ? withRules(opts) : runner.stdin(opts));

  const parse = runner.parse((ev) => {
    if (ev.type === "done") finish({ durationMs: Date.now() - started, ...ev });
    else if (ev.type === "error") finish(ev);
    else emit(ev);
  });
  readline.createInterface({ input: child.stdout }).on("line", (line) => {
    const s = line.trim();
    if (!s.startsWith("{")) return;
    try { parse(JSON.parse(s)); } catch { /* partial or non-JSON line */ }
  });

  let stderr = "";
  child.stderr.on("data", (d) => { stderr = (stderr + d).slice(-4000); });
  child.on("error", (err) => finish({ type: "error", message: `Couldn't start ${AGENTS[opts.agent].name}: ${err.message}` }));
  child.on("close", (code) => {
    if (code === 0) finish({ type: "done", ok: true, durationMs: Date.now() - started });
    else finish({ type: "error", message: stderr.trim().split("\n").slice(-3).join("\n") || `Exited with code ${code}` });
  });

  return {
    stop() {
      if (finished) return;
      if (IS_WIN) spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
      else child.kill("SIGTERM");
      finish({ type: "error", message: "Stopped" });
    },
  };
}

/** One plain answer from Haiku on the user's own Claude subscription: no tools, no session in any project.
    Used for thread titles and entity pages. Empty string if unavailable. */
function quickText(prompt, env = {}, ms = 60000) {
  return new Promise((resolve) => {
    let out = "", done = false;
    const finish = (v) => { if (done) return; done = true; resolve(String(v || "").trim()); };
    const cwd = path.join(os.tmpdir(), "zero-quick");
    try { fs.mkdirSync(cwd, { recursive: true }); } catch { /* exists */ }
    let p;
    try { p = spawnBin("claude", ["-p", "--model", "haiku", "--output-format", "text", "--max-turns", "1", "--disallowedTools", "Bash,Edit,Write,Read,Glob,Grep,WebSearch,WebFetch,Task,TodoWrite,NotebookEdit"], { cwd, env: { ...process.env, ...env }, windowsHide: true }); } catch { finish(""); return; }
    p.stdout.on("data", (d) => { out += d; });
    p.on("error", () => finish(""));
    p.on("close", (code) => finish(code === 0 ? out : ""));
    p.stdin.end(prompt);
    setTimeout(() => { try { p.kill(); } catch { /* gone */ } finish(""); }, ms);
  });
}
async function quickTitle(text, env = {}) {
  const out = await quickText(`Write a title for a conversation that starts with the message below: 2 to 6 words, sentence case, specific, no quotes, no trailing punctuation, no emoji. Reply with the title only.

Message:
${String(text).slice(0, 1500)}`, env, 30000);
  return out.split("\n").map((l) => l.trim()).filter(Boolean)[0]?.replace(/^["'*#\s]+|["'*.\s]+$/g, "").slice(0, 80) || "";
}

module.exports = { detect, run, quickTitle, quickText, AGENTS };
