<p align="center">
  <img src=".github/assets/logo.png" width="72" height="72" alt="Zero Code logo">
</p>

<h1 align="center">Zero Code</h1>

<p align="center">
  One desktop app for the coding agents you already pay for.<br>
  Claude Code, Codex, Gemini CLI, OpenCode and Ollama, side by side, on your own subscriptions.
</p>

<p align="center">
  <a href="https://github.com/wokidevss/zero-code/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/wokidevss/zero-code?label=download&color=1f6bff"></a>
  <img alt="Windows, macOS and Linux" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-0d0d0f">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-0d0d0f"></a>
</p>

<p align="center">
  <img src=".github/assets/screen-chat.png" alt="Zero Code: a new chat with the Auto model picker" width="860">
</p>

## Why

Most people who code with AI end up with three or four agents installed, each with its own terminal, its own history and its own usage limit. Zero Code puts them in one window. It doesn't resell a model or ask for a new subscription: it drives the CLIs you've already signed in to and gives every one of them the same tools.

## Download

Get the file for your system from the [latest release](https://github.com/wokidevss/zero-code/releases/latest):

| System | File |
| --- | --- |
| Windows 10 / 11 | `Zero-Code-Setup-<version>.exe` |
| macOS, Apple Silicon | `Zero-Code-<version>-mac-arm64.dmg` |
| macOS, Intel | `Zero-Code-<version>-mac-x64.dmg` |
| Linux | `Zero-Code-<version>-linux-x86_64.AppImage` or `-linux-amd64.deb` |

The builds aren't signed with a paid certificate yet, so your system will warn you the first time:

- **Windows:** SmartScreen may say it "protected your PC". Click **More info → Run anyway**. The installer is per-user and doesn't need admin rights.
- **macOS:** drag Zero Code to Applications, then right-click it and choose **Open** (once). If macOS says the app is damaged, run `xattr -cr "/Applications/Zero Code.app"` in Terminal.
- **Linux:** make the AppImage executable (`chmod +x Zero-Code-*.AppImage`) and run it, or install the .deb with `sudo apt install ./Zero-Code-*.deb`.

Zero needs at least one agent. The welcome screen detects what you have and can install the rest:

| Agent | Sign in with |
| --- | --- |
| [Claude Code](https://docs.anthropic.com/en/docs/claude-code) | Claude Pro / Max, or an API key |
| [Codex](https://github.com/openai/codex) | ChatGPT Plus / Pro, or an API key |
| [Gemini CLI](https://github.com/google-gemini/gemini-cli) | Google account, or an API key |
| [OpenCode](https://opencode.ai) | Any of its 75+ providers |
| [Ollama](https://ollama.com) | Nothing: models run on your machine |

## What it does

**Code mode.** Open a folder and agents work inside it, with a file tree, editor, terminal, git and a live preview in a dock beside the thread. Tool calls collapse to one line each, so a long run is easy to scan, and diffs show inline.

**Auto.** Pick *Auto* and every message is sorted by type and difficulty (a two-second call to the fastest model you have) and sent to the best model and plan with room left. Usage per plan is shown in Settings, so you can see a limit coming.

**Subagents across providers.** An agent can start other sessions on a different provider, message them and check on them, and you watch each one as a live card. Set a project to worktree mode and every thread gets its own git worktree, so parallel agents don't edit over each other.

**The same tools for every agent.** Zero runs a local MCP server that it hands to whichever CLI is running. Claude, Codex, Gemini and OpenCode all get:

- a real browser and web search
- docs and spreadsheets you can edit by hand
- artifacts and small apps that run in a sandbox
- dev servers with logs
- long-term memory
- skills
- a way to ask you a question mid-run

**Chat mode.** A simpler view for everything that isn't a repo: research, documents, spreadsheets, files. Each chat gets its own folder, and anything Zero writes lands there as a normal file.

**Computer use without taking your mouse.** On Windows, agents read and operate apps through UI Automation, the way a screen reader does, so you can keep working while they do. Real mouse and keyboard input is a separate setting, off by default.

**Bots** *(Labs)*. Long-running agents with their own computer (a WSL sandbox or an [E2B](https://e2b.dev) cloud desktop) that run routines on a schedule. You can reach them from your phone through your own Telegram bot.

**GitHub and deploys.** Pull requests, issues, Actions runs, branches and worktrees from the dock, plus sign-in for Cloudflare and Vercel deploys.

<p align="center">
  <img src=".github/assets/screen-connect.png" alt="Connecting agents: Zero detects which CLIs are installed and signed in" width="860">
</p>

## Privacy

- **Your sign-ins stay with each CLI.** Zero starts the agents you've signed in to. It never reads or stores your Claude, ChatGPT or Google subscription tokens.
- **API keys are encrypted.** Keys you choose to paste in are stored with your operating system's keychain, through Electron's `safeStorage`.
- **Everything is local.** Chats, memory, feedback and settings stay on your machine, under `~/.zero` and the app's data folder.
- **No telemetry.** Zero sends no analytics or tracking anywhere. The only network traffic is the agents' own, plus whatever you ask Zero to do, such as a web search or a deploy.
- **Risky actions need your approval.** That includes shell commands outside the project, browser and computer use, and deploys, depending on the permission level you pick.

## Build from source

You'll need [Node.js](https://nodejs.org) 22+ and [pnpm](https://pnpm.io) 10+.

```bash
git clone https://github.com/wokidevss/zero-code.git
cd zero-code
pnpm install
pnpm desktop        # Vite dev server + Electron with hot reload
```

To build an installer into `apps/desktop/release/` (each one builds on its own system):

```bash
pnpm dist         # Windows
pnpm dist:mac     # macOS
pnpm dist:linux   # Linux
```

Pushing a tag like `v0.2.0` builds all three on GitHub Actions and attaches them to a release.

### Layout

```
apps/
  desktop/          Electron main process
    main.cjs        windows, IPC, file access rules
    agents/         adapters for each CLI, sign-in, account switching
    classifier.cjs  Auto's message sorter
    zero-mcp.cjs    the MCP server every agent gets
    hub.cjs         routes tool calls from agents back to the app
    skills-builtin/ skills that ship with Zero
  web/              the interface (React 19, Vite, zustand)
    src/views/      threads, docs, sheets, files, settings
    src/components/ composer, dock, sidebar, terminal, git panel
```

## Status

Zero Code is early and changing quickly. Windows is where it's tested most. The macOS and Linux builds are new: everything except background computer use (built on Windows UI Automation) should work, and bug reports from those systems are especially welcome. Pull requests are welcome too.

## Credits

- Bot avatars: [Noto Animated Emoji](https://googlefonts.github.io/noto-emoji-animation/) by Google, CC BY 4.0
- Project icons: [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) by Microsoft, MIT
- Interface icons: [Hugeicons](https://hugeicons.com) (free set)
- Brand marks: [Lobe Icons](https://github.com/lobehub/lobe-icons) and [Simple Icons](https://simpleicons.org)
- File icons: [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme), MIT

## License

[MIT](LICENSE)
