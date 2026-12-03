---
name: artifacts
description: Making artifacts in Zero (artifact_create and artifact_update): apps, widgets, dashboards, charts, games, calculators, cards, diagrams and documents the user sees beside the chat. Load it with the design skill before making one, so it runs first time and looks finished.
---

# Artifacts in Zero

An artifact is a single self-contained thing the user can look at and use right away. It opens in a panel beside the chat and is saved to their Artifacts library with every version.

## Widget or app?

A widget artifact (artifact_create) is one file with no saved data. When the request needs any of these, make an **app** with app_create instead:
- data that must be saved between sessions (lists, records, history, settings)
- an API or server-side logic, calls that need secrets, or a database
- several screens or real navigation
- something the user will keep using, like a tracker, CRM, inventory or internal tool

App abilities (Zero SDK): `import { zero } from "./zero"` in the frontend or `import { zero } from "./zero.js"` in server/. `zero.notify(title, body)` shows a desktop notification, `zero.storage.get/set` saves small values, `zero.ai(prompt)` asks a model on the user's subscription. Add each one you use to "capabilities" in zero.json (notifications, storage, ai); the user approves it once. Use the SQLite database for real data, storage for settings.

App workflow: app_create (kind full for anything with data) → edit src/App.tsx, add components in src/, add API routes in server/index.js (SQLite through node:sqlite) → app_run → app_check → fix every console error, failed request and audit issue, and look at both screenshots → app_commit with a clear message → tell the user what it does. Never report an app as done before app_check is clean.

## Pick the kind

- **react**: anything interactive with state (apps, tools, games, dashboards, forms). One file. `export default function App()`. Style with Tailwind classes.
- **html**: a full page with inline CSS and JS when you want full control or no React. CDN scripts are allowed.
- **svg**: a static illustration, icon set or diagram you draw by hand.
- **mermaid**: flowcharts, sequence diagrams, timelines, ER diagrams.
- **markdown**: a polished document meant for reading (a brief, a plan, notes).

## What is available (react)

- Imports that work: `react` (hooks), `framer-motion` (animation: `motion`, `AnimatePresence`), `recharts` (charts) and `lucide-react`. Nothing else is installed; importing anything else fails with a clear error.
- Icons: prefer Hugeicons through the Iconify web component, which is already loaded: `<iconify-icon icon="hugeicons:sun-03" width="18"></iconify-icon>` (Phosphor: `ph:sun`). The design skill lists common names. Use `lucide-react` only if the user asks for it.
- Any import style works (multi-line, `export const App`, `export default App`), but keep it simple: one file, one `export default function App()`.
- Tailwind CSS is loaded, including arbitrary values. Use its default palette and scale.
- It runs in a sandboxed frame with internet access: `fetch` to public APIs works (for example open-meteo.com for weather, no key needed). APIs that need a key will not work unless the user gives one.
- `localStorage`, `sessionStorage`, cookies and IndexedDB are NOT available (the frame has no origin) and will throw. Keep state in React. If something should persist, say so and offer to save it as a file instead.
- No access to the user's files or to Zero itself.

## Make it work first time

- Complete, runnable code in one go. No `...`, no "rest of the code here", no TODOs.
- Realistic default content so it is useful immediately (real city for weather, sensible sample data with real-looking values, a real list of items). Never lorem ipsum.
- Handle loading and error states for anything fetched; show a friendly message and a retry, not a blank screen.
- Guard against undefined data before mapping or indexing it.
- Keyboard works: buttons are `button`, inputs have labels, Enter submits.

## Make it look finished

Follow the agent-ui and design skills. For html artifacts, build on the Agent UI foundation instead of hand-rolled CSS: `<link rel="stylesheet" href="zero-ui://foundation/core.css">` with its tokens and component classes, Duet icons (`<script src="zero-ui://packages/icons/dist/duet.global.js"></script>`, then `<duet-icon name="…">`), and a direction block for this product. Plain hand-written HTML/CSS without the foundation is the main cause of generic-looking artifacts. For artifacts in particular:

- The panel is usually 400 to 900px wide, and full screen is possible. Design for both: centre a component with a sensible max width, or fill the space for an app or dashboard. Never overflow sideways.
- House style (see the design skill): calm white or near-black canvas, ink-coloured pill primary buttons (`rounded-full bg-neutral-950 text-white h-9 px-4 text-sm font-medium active:scale-[.97] transition`), hairline borders (`border border-black/[.08]`), one accent used rarely. No gradients, glows or glass.
- Clear hierarchy: one focal element, consistent spacing from the scale (`p-4`, `gap-3`, `space-y-6`), consistent radius (`rounded-xl` for cards, `rounded-lg` for controls).
- Icons from Hugeicons via `<iconify-icon>` at width 16 or 18, never emoji as icons.
- Numbers that change (timers, prices, counters) use `tabular-nums`.
- Subtle motion: Tailwind `transition` on hover and press, and `framer-motion` for entering lists and layout changes (spring, 150 to 300ms). Nothing that loops forever for decoration. For the single most important action you may add the rainbow emphasis ring from the design skill.

## Test it before you say it is done

- Re-read the code once before sending it: every import is available, every variable is defined, data is guarded before `.map`, the component is exported.
- Zero renders the artifact right after artifact_create or artifact_update and returns `rendered: ok` or a `renderError`. If there is an error, fix the cause and update immediately; do not tell the user it is ready until the render is clean.
- Make it work at phone width too (the user may open it full screen on a small window): use bottom sheets and stacked layouts there, not squeezed desktop layouts.

## Revising

- Use `artifact_update` with the artifact's id and the complete new code, and a short `note` saying what changed. Do not create a new artifact for a revision.
- If the user reports an error, read the message, fix the cause, and update.

## After creating

Tell the user in one or two sentences what it does and one thing they could ask for next. Do not paste the code into the chat; it is in the panel.
