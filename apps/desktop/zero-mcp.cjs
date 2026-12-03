#!/usr/bin/env node
// Zero's MCP server (stdio, newline-delimited JSON-RPC). Started by each agent CLI; it forwards
// tool calls to the Zero hub running inside the desktop app.
const readline = require("node:readline");

const HUB = process.env.ZERO_HUB_URL;
const TOKEN = process.env.ZERO_HUB_TOKEN;
const SESSION = process.env.ZERO_SESSION;

const TOOLS = [
  {
    name: "web_search",
    description: "Search the web with DuckDuckGo. Pass several queries at once to research in parallel; each returns titles, URLs, hosts and snippets. Cite what you use as Markdown links [n](url).",
    inputSchema: { type: "object", properties: { queries: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5 } }, required: ["queries"] },
  },
  {
    name: "web_fetch",
    description: "Fetch a web page and return its readable text (up to ~14k characters).",
    inputSchema: { type: "object", properties: { url: { type: "string" } }, required: ["url"] },
  },
  {
    name: "ask_user",
    description: "Ask the user a question and wait for the answer. Use only when a real decision is theirs. Offer 2-4 short options when you can.",
    inputSchema: { type: "object", properties: { question: { type: "string" }, options: { type: "array", items: { type: "string" } }, multi: { type: "boolean" } }, required: ["question"] },
  },
  {
    name: "memory_search",
    description: "Search long-term memory for facts about this user and project (preferences, decisions, conventions). Check it at the start of a task.",
    inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
  },
  {
    name: "memory_save",
    description: "Save one durable fact worth remembering across sessions (a preference, a decision and its reason, a convention). Never save secrets or one-off details.",
    inputSchema: { type: "object", properties: { text: { type: "string" }, scope: { type: "string", enum: ["project", "global"] } }, required: ["text"] },
  },
  {
    name: "sessions_list",
    description: "List other agent sessions running in this project and the files each has claimed.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "session_message",
    description: "Send a short message to another session in this project, e.g. to hand off work or agree who edits a file.",
    inputSchema: { type: "object", properties: { to: { type: "string" }, text: { type: "string" } }, required: ["to", "text"] },
  },
  {
    name: "inbox_read",
    description: "Read messages other sessions sent you.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "spawn_session",
    description: "Start a parallel agent session (a subagent) on a self-contained subtask. It runs in its own thread the user can watch. Returns its id; check it with session_status.",
    inputSchema: { type: "object", properties: { title: { type: "string" }, prompt: { type: "string" }, agent: { type: "string", enum: ["claude", "codex", "gemini", "opencode"] }, model: { type: "string" } }, required: ["title", "prompt"] },
  },
  {
    name: "session_status",
    description: "Get the status (running, needs input, done) and latest output of sessions in this project, or of one session by id.",
    inputSchema: { type: "object", properties: { id: { type: "string" } } },
  },
  {
    name: "wake_session",
    description: "Send a message to another session and wake it up if it is idle, so it continues with that message.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, message: { type: "string" } }, required: ["id", "message"] },
  },
  {
    name: "stop_session",
    description: "Stop a running session you started.",
    inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  },
  {
    name: "doc_create",
    description: "Create a document as a tab inside Zero (not a file on disk) and open it for the user. Write the whole document as Markdown. Returns its id.",
    inputSchema: { type: "object", properties: { title: { type: "string" }, markdown: { type: "string" } }, required: ["title", "markdown"] },
  },
  {
    name: "doc_update",
    description: "Replace or append to a Zero document you or the user created. Use doc_list to find ids.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, markdown: { type: "string" }, mode: { type: "string", enum: ["replace", "append"] }, title: { type: "string" } }, required: ["id", "markdown"] },
  },
  {
    name: "doc_list",
    description: "List Zero documents in this project with ids, titles and their current Markdown (truncated).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "sheet_create",
    description: "Create a spreadsheet (saved as a CSV in the project) and open it as a live sheet tab. Pass rows as arrays; the first row is the header. Formulas starting with = are kept.",
    inputSchema: { type: "object", properties: { title: { type: "string" }, rows: { type: "array", items: { type: "array", items: { type: ["string", "number", "boolean", "null"] } } } }, required: ["title", "rows"] },
  },
  {
    name: "sheet_update",
    description: "Overwrite a sheet you created (by path) with new rows, first row the header.",
    inputSchema: { type: "object", properties: { path: { type: "string" }, rows: { type: "array", items: { type: "array", items: { type: ["string", "number", "boolean", "null"] } } } }, required: ["path", "rows"] },
  },
  {
    name: "browser",
    description: "Drive the browser in Zero's side panel; the user watches a cursor move and click. Start with open, then read to get numbered refs (offscreen ones are marked) and the scroll position. Actions: open {url}; read; click/double_click/right_click {ref | text}; hover {ref}; type {ref, text, submit?, clear?}; press {keys like Enter, ctrl+a, PageDown}; select {ref, value}; scroll {direction, amount?} or {ref}; wait {seconds | text}; find {text}; extract (tables, links, meta, JSON-LD product data); back; forward; reload; screenshot {marks: true draws ref numbers}. If a result says captcha: true, never try to solve it: ask the user to complete it in the panel with ask_user, then read again. Prefer web_search/web_fetch for plain reading. device {device: mobile|tablet|desktop} switches to real device emulation (viewport, touch, user agent) and reports any horizontal overflow; use it to test responsiveness, with a screenshot per size. Look at your work for real: screenshot {full: true} captures the whole page and screenshot {ref} one element, as images you can see. audit checks the page like a designer and QA would (overflow, broken images, small tap targets, low contrast, missing labels, the fonts, sizes, colours and radii in use, gradients) and includes console errors and failed requests; console lists errors and failed requests; styles {ref} returns an element's computed styles. After building a page: audit it, screenshot it full page at desktop and mobile, fix what looks wrong, and check again.",
    inputSchema: { type: "object", properties: { action: { type: "string", enum: ["open", "read", "click", "double_click", "right_click", "hover", "type", "press", "select", "scroll", "wait", "find", "extract", "back", "forward", "reload", "screenshot", "device", "audit", "console", "styles"] }, url: { type: "string" }, device: { type: "string", enum: ["mobile", "tablet", "desktop"] }, full: { type: "boolean", description: "screenshot: capture the whole page, not just the visible part" }, ref: { type: "number" }, text: { type: "string" }, submit: { type: "boolean" }, clear: { type: "boolean" }, keys: { type: "string" }, value: { type: "string" }, direction: { type: "string", enum: ["up", "down"] }, amount: { type: "number" }, seconds: { type: "number" }, marks: { type: "boolean" } }, required: ["action"] },
  },
  {
    name: "computer",
    description: "Use apps on the user's computer in the background, one window at a time, without moving their mouse or typing on their keyboard. Workflow: launch {app} (any installed app incl. Store apps; or a browser in an exact profile at a URL) returns its window → window_screenshot {window} to see it (works even if covered) → ui {window} lists its controls → press {element} / fill {element, text} (best), or click/double_click/right_click {window, x, y} using x/y from that window's screenshot, type {text} into the field you last clicked, key {keys} for single keys (Enter, Tab, Escape, arrows), scroll {window, x, y, direction}. Never use Win+R, the Start menu or the taskbar. Check the window after each step. Earlier guidance: Think first: what exactly did the user ask for (which app, which account or profile, which page)? Then pick the most direct way. 1) apps lists installed apps and every browser profile (name and email); launch {app, profile?, url?} opens an app, or a browser in the exact profile at a URL (use this to open a site in a given Chrome profile; never guess which profile). 2) windows lists open windows; ui {window} reads a window's real controls as numbered elements; press {element} and fill {element, text} act through accessibility without moving the user's mouse; focus {window} brings one to the front; window_screenshot {window} captures one window even if hidden. 3) Only when a control has no accessible action, use screenshot plus click/type/key/scroll/drag/zoom with coordinates from the latest screenshot (this moves the real mouse). Always pass intent: a short present-tense phrase shown to the user, e.g. \"Opening Outlook in your Work Chrome profile\". After every step, check the result (ui or window_screenshot) before the next one; if something didn't happen, try another way instead of repeating it. For web pages inside Zero, prefer the browser tool.",
    inputSchema: { type: "object", properties: {
      action: { type: "string", enum: ["apps", "launch", "windows", "ui", "press", "fill", "focus", "window_screenshot", "screenshot", "zoom", "click", "double_click", "right_click", "middle_click", "move", "drag", "scroll", "type", "key", "cursor_position", "wait"] },
      intent: { type: "string", description: "What you are doing, shown to the user, e.g. Opening your Work profile in Chrome" },
      app: { type: "string" }, profile: { type: "string", description: "Browser profile name or email" }, url: { type: "string" },
      window: { type: "string", description: "Window title (part of it) or hwnd from windows" }, element: { type: "number" },
      x: { type: "number" }, y: { type: "number" }, to_x: { type: "number" }, to_y: { type: "number" }, width: { type: "number" }, height: { type: "number" },
      text: { type: "string" }, keys: { type: "string" }, direction: { type: "string", enum: ["up", "down", "left", "right"] }, amount: { type: "number" }, seconds: { type: "number" }, display: { type: "number" },
    }, required: ["action", "intent"] },
  },
  {
    name: "artifact_create",
    description: "Make an interactive artifact the user sees beside the chat and keeps in their Artifacts library: an app, widget, dashboard, chart, game, form, calculator, weather card, landing page, SVG illustration, Mermaid diagram or polished document. kind: react (a single file: import from 'react', 'framer-motion', 'recharts'; export default a component; style with Tailwind classes; icons via <iconify-icon icon=\"hugeicons:name\">), html (a full self-contained page; inline CSS/JS; CDN scripts allowed), svg, mermaid or markdown. Make it polished and complete: real content, sensible defaults, responsive, accessible, no placeholder text. It runs sandboxed with internet access, so it may fetch public APIs (e.g. open-meteo.com for weather) directly. Returns the id; use artifact_update to revise.",
    inputSchema: { type: "object", properties: { title: { type: "string" }, kind: { type: "string", enum: ["react", "html", "svg", "mermaid", "markdown"] }, code: { type: "string" } }, required: ["title", "kind", "code"] },
  },
  {
    name: "artifact_update",
    description: "Replace an artifact's code with a new version (the old version stays in its history). Send the complete new code, not a diff.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, code: { type: "string" }, title: { type: "string" }, note: { type: "string", description: "What changed, briefly" } }, required: ["id", "code"] },
  },
  { name: "artifact_list", description: "List recent artifacts (id, title, kind).", inputSchema: { type: "object", properties: {} } },
  { name: "artifact_get", description: "Read an artifact's current code by id.", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  {
    name: "mod_save",
    description: "Create or update a Zero mod and apply it. Call mod_guide first. Give a palette ({base: dark|light, bg, accent, optional ink/surface/side}); Zero derives every colour token from it. Optional: layers (hand-made SVG art, full HTML/CSS/JS pages, or three.js 3D scenes; see mod_guide), tokens (overrides), css, font, background {kind: grid|aurora|stars|waves|gradient|image, colors, speed, opacity}. Returns contrast problems to fix. Afterwards call mod_preview and iterate. Needs Developer mode; if the result says needsDevMode, tell the user and wait.",
    inputSchema: { type: "object", properties: { mod: { type: "object", properties: { id: { type: "string" }, name: { type: "string" }, description: { type: "string" }, palette: { type: "object", properties: { base: { type: "string", enum: ["dark", "light"] }, bg: { type: "string" }, accent: { type: "string" }, ink: { type: "string" }, surface: { type: "string" }, side: { type: "string" } }, required: ["base", "bg", "accent"] }, tokens: { type: "object" }, css: { type: "string" }, font: { type: "string" }, background: { type: "object" }, layers: { type: "array", description: "Real art: svg, html or three.js layers (see mod_guide)", items: { type: "object", properties: { kind: { type: "string", enum: ["svg", "html", "three"] }, code: { type: "string" }, placement: { type: "string", enum: ["background", "overlay"] }, opacity: { type: "number" }, blend: { type: "string" } }, required: ["kind", "code"] } } }, required: ["name"] } }, required: ["mod"] },
  },
  { name: "mod_guide", description: "Read this before making a Zero mod: the palette format, every theme token, useful selectors and the edge cases to check.", inputSchema: { type: "object", properties: {} } },
  { name: "mod_preview", description: "Take a screenshot of Zero with the current mods applied, on a given view, to check how a mod really looks. Use it after every mod_save and fix what looks off.", inputSchema: { type: "object", properties: { view: { type: "string", enum: ["home", "chat", "settings", "menu"] } } } },
  { name: "mod_list", description: "List Zero mods (built-in and custom) and which are on.", inputSchema: { type: "object", properties: {} } },
  { name: "mod_toggle", description: "Turn a Zero mod on or off by id.", inputSchema: { type: "object", properties: { id: { type: "string" }, on: { type: "boolean" } }, required: ["id"] } },
  { name: "mod_remove", description: "Delete a custom Zero mod by id.", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  { name: "bot_computer", description: "Your own computer: a Linux desktop (1280x800) with Chrome, separate from the user's machine. The user watches it live in Zero and can take over. Look first with screenshot (960 px wide; coordinates you pass are in that space), then click/double_click/right_click {x, y}, type {text}, key {keys like ctrl+l, Enter, ctrl+t}, scroll {direction, amount, x?, y?}, drag {x, y, to_x, to_y}, open {url} (opens a tab in your Chrome), wait {seconds}. Take a screenshot after each step to check it worked. Sites you sign in to stay signed in. If a page needs the user (sign-in, 2FA, captcha), ask them with ask_user to take over your screen in Zero, then continue. Always pass intent: a short present-tense phrase shown to the user.", inputSchema: { type: "object", properties: {
    action: { type: "string", enum: ["screenshot", "click", "double_click", "right_click", "middle_click", "move", "drag", "type", "key", "scroll", "open", "wait"] },
    intent: { type: "string" }, x: { type: "number" }, y: { type: "number" }, to_x: { type: "number" }, to_y: { type: "number" },
    text: { type: "string" }, keys: { type: "string" }, url: { type: "string" }, direction: { type: "string", enum: ["up", "down", "left", "right"] }, amount: { type: "number" }, seconds: { type: "number" },
  }, required: ["action", "intent"] } },
  { name: "bot_shell", description: "Run a bash command on your own Linux computer, in your home folder (your workspace; files you write there are yours). Use it for every shell task: installing tools (no sudo), running scripts, git, curl, python. Returns exit_code, stdout, stderr.", inputSchema: { type: "object", properties: { command: { type: "string" }, timeout_s: { type: "number" } }, required: ["command"] } },
  { name: "own_computer", description: "Zero's own computer: a separate Linux desktop with Chrome that runs in the background with its own real mouse; the user is never interrupted and can watch it live in Zero or take over. Use it for websites and web apps (search, sign-in flows, filling forms, testing a site) instead of the user's screen. Same actions as bot_computer: screenshot (960 px wide), click/double_click/right_click {x, y}, type {text}, key {keys}, scroll {direction}, drag, open {url}, wait. Sites stay signed in; if one needs the user (sign-in, 2FA), ask them to take over Zero's computer in the side panel. Always pass intent.", inputSchema: { type: "object", properties: { action: { type: "string", enum: ["screenshot", "click", "double_click", "right_click", "middle_click", "move", "drag", "type", "key", "scroll", "open", "wait"] }, intent: { type: "string" }, x: { type: "number" }, y: { type: "number" }, to_x: { type: "number" }, to_y: { type: "number" }, text: { type: "string" }, keys: { type: "string" }, url: { type: "string" }, direction: { type: "string", enum: ["up", "down", "left", "right"] }, amount: { type: "number" }, seconds: { type: "number" } }, required: ["action", "intent"] } },
  { name: "file_ops", description: "Delete, rename, move, copy or create files and folders in the workspace, many at once. Use it instead of shell commands for file management. Each op: {op: delete|rename|move|copy|mkdir, path, to?} or with glob (e.g. {op: \"delete\", path: \"logs\", glob: \"*.tmp\"}); paths are relative to the workspace. Deletes go to the Recycle Bin. Results list each item.", inputSchema: { type: "object", properties: { ops: { type: "array", items: { type: "object", properties: { op: { type: "string", enum: ["delete", "rename", "move", "copy", "mkdir"] }, path: { type: "string" }, to: { type: "string" }, glob: { type: "string" } }, required: ["op"] } }, reason: { type: "string" } }, required: ["ops"] } },
  { name: "share_screenshot", description: "Show the user your latest screenshot (from browser, computer or bot_computer) as an image in your reply, with a short caption. Use it when seeing the screen helps: a result, a finished page, a problem you hit, or proof that something worked.", inputSchema: { type: "object", properties: { caption: { type: "string" } } } },
  { name: "bot_list", description: "List the user's Zero bots (name, role, what each is doing).", inputSchema: { type: "object", properties: {} } },
  { name: "bot_message", description: "Send a message or hand work to another Zero bot by name. It runs in that bot's own space and memory. With wait: true, you get its reply back.", inputSchema: { type: "object", properties: { to: { type: "string" }, text: { type: "string" }, wait: { type: "boolean" } }, required: ["to", "text"] } },
  {
    name: "app_create",
    description: "Start a real app (not a one-file artifact) when the request needs saved data, an API, several screens or background work: a tracker, CRM, inventory, internal tool, dashboard with a database. Scaffolds a Vite + React + TypeScript + Tailwind project in the thread's folder, with kind full (default: + Hono API at /api and a SQLite database via node:sqlite; use it whenever anything must be saved), api (API, no database) or web (frontend only, for apps with nothing to save; never use localStorage as the app's database). Then edit its files with your normal tools, app_run, app_check, fix, app_commit.",
    inputSchema: { type: "object", properties: { name: { type: "string" }, kind: { type: "string", enum: ["web", "api", "full"] } }, required: ["name"] },
  },
  { name: "app_run", description: "Install (first time) and run an app: starts its API and frontend on free ports and returns the URL. Shows it in the user's app panel.", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  { name: "app_check", description: "Look at a running app like a person would: opens it in a hidden window, returns console errors, failed requests, a design and QA audit, and screenshots at desktop and phone size that you can see. Run it after every meaningful change and fix what it finds before reporting.", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  { name: "app_commit", description: "Save the app's current files as a version (git commit) with a short message saying what changed. Do it after each working change.", inputSchema: { type: "object", properties: { id: { type: "string" }, message: { type: "string" } }, required: ["id", "message"] } },
  { name: "app_logs", description: "Read an app's frontend and API output (build errors, server errors).", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  { name: "app_stop", description: "Stop a running app.", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  { name: "app_list", description: "List the user's apps with their status and URL.", inputSchema: { type: "object", properties: {} } },
  {
    name: "server_start",
    description: "Start a long-running dev server (npm run dev, vite, next dev, python -m http.server...) in the background. Never run servers in the foreground: a shell command waits for the process to exit and dev servers never do. Waits for the URL the server prints, returns it with the last log lines, and opens it in the user's Preview panel. Install dependencies first with a normal shell command.",
    inputSchema: { type: "object", properties: { command: { type: "string", description: "e.g. npm run dev" }, cwd: { type: "string", description: "Folder to run in; defaults to the project" } }, required: ["command"] },
  },
  { name: "server_list", description: "List dev servers Zero is running for you, with their URLs.", inputSchema: { type: "object", properties: {} } },
  { name: "server_logs", description: "Read a dev server's recent output (errors, rebuilds).", inputSchema: { type: "object", properties: { id: { type: "string" }, lines: { type: "number" } }, required: ["id"] } },
  { name: "server_stop", description: "Stop a dev server by id.", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  {
    name: "skill_list",
    description: "List the skills Zero has (built-in and installed), with whether each is on.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "skill_read",
    description: "Load a skill's full instructions by name. Do this before starting work a skill covers (the skill index is in your instructions), then follow it.",
    inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
  },
  {
    name: "skill_toggle",
    description: "Turn a skill on or off for every agent, when the user asks.",
    inputSchema: { type: "object", properties: { name: { type: "string" }, on: { type: "boolean" } }, required: ["name", "on"] },
  },
  {
    name: "skill_install",
    description: "Install a skill for every agent, so future sessions can use it. Either give url (a GitHub link to a skill folder containing SKILL.md) to install an existing skill, or write one with name, description and instructions. The user approves it first. Write focused, specific instructions; name is kebab-case.",
    inputSchema: { type: "object", properties: { url: { type: "string", description: "GitHub link to a skill folder (or its SKILL.md)" }, name: { type: "string" }, description: { type: "string", description: "When the skill should be used, in one or two sentences." }, instructions: { type: "string", description: "Markdown body of SKILL.md" }, files: { type: "array", items: { type: "object", properties: { path: { type: "string" }, content: { type: "string" } }, required: ["path", "content"] } } }, required: [] },
  },
  {
    name: "approve",
    description: "Internal: Zero's permission prompt. Not for direct use.",
    inputSchema: { type: "object", properties: { tool_name: { type: "string" }, input: { type: "object" }, tool_use_id: { type: "string" } }, required: ["tool_name", "input"] },
  },
  {
    name: "claim_files",
    description: "Claim files before editing them so parallel sessions don't overwrite each other. Returns conflicts held by other sessions.",
    inputSchema: { type: "object", properties: { paths: { type: "array", items: { type: "string" } } }, required: ["paths"] },
  },
];

const send = (msg) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...msg }) + "\n");

async function call(name, args) {
  const r = await fetch(`${HUB}/tool`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-zero-token": TOKEN },
    signal: AbortSignal.timeout(30 * 60 * 1000),
    body: JSON.stringify({ name, args, session: SESSION }),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error);
  return j.out;
}

readline.createInterface({ input: process.stdin }).on("line", async (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params } = msg;
  if (id === undefined) return; // notifications
  try {
    if (method === "initialize") {
      send({ id, result: { protocolVersion: params?.protocolVersion || "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "zero", version: "0.1.0" } } });
    } else if (method === "tools/list") {
      const bot = Boolean(process.env.ZERO_BOT);
      send({ id, result: { tools: TOOLS.filter((t) => (bot ? t.name !== "computer" && t.name !== "own_computer" : !t.name.startsWith("bot_computer") && t.name !== "bot_shell")) } });
    } else if (method === "tools/call") {
      const out = await call(params.name, params.arguments || {});
      if (out && typeof out === "object" && Array.isArray(out.images)) {
        const { images, ...rest } = out;
        send({ id, result: { content: [...images.flatMap((im) => [{ type: "text", text: im.label || "screenshot" }, { type: "image", data: im.data, mimeType: im.mime || "image/png" }]), { type: "text", text: JSON.stringify(rest, null, 2) }] } });
      } else if (out && typeof out === "object" && out.image) {
        // Screenshots come back as real images the model can see.
        const { image, mime, ...rest } = out;
        send({ id, result: { content: [{ type: "image", data: image, mimeType: mime || "image/png" }, { type: "text", text: JSON.stringify(rest) }] } });
      } else send({ id, result: { content: [{ type: "text", text: typeof out === "string" ? out : JSON.stringify(out, null, 2) }] } });
    } else if (method === "ping") {
      send({ id, result: {} });
    } else {
      send({ id, error: { code: -32601, message: `Unknown method ${method}` } });
    }
  } catch (e) {
    if (method === "tools/call") send({ id, result: { content: [{ type: "text", text: e.message }], isError: true } });
    else send({ id, error: { code: -32000, message: e.message } });
  }
});
