---
name: agent-ui
description: Use for ANY task that creates or changes user interface in any framework (HTML, React, Next, Vue, Svelte, SwiftUI, React Native, Flutter…): landing pages, apps, dashboards, forms, settings, tables, chat/agent UIs, mobile screens, single components. Teaches how to decide a visual direction for the product, compose screens from well-specified components, add one memorable signature, and check the result on phone, tablet and desktop in light and dark. Load before writing any UI code.
---

# Agent UI

## In Zero (read this first)
- **Files**: skill_read returns this skill's `folder`. That folder is `AUI`; read any file in it with your normal Read tool (it is always readable).
- **Artifacts** (artifact_create, kind html): load the foundation straight from Zero with `<link rel="stylesheet" href="zero-ui://foundation/core.css">`, `<script src="zero-ui://foundation/core.js"></script>`, icons with `<script src="zero-ui://packages/icons/dist/duet.global.js"></script>`, woki pieces with `zero-ui://library/woki/woki-ui.css` then `zero-ui://foundation/woki-bridge.css`. React artifacts can use the same URLs and classes.
- **Apps and projects**: copy what you use from `AUI/foundation` (and `AUI/packages/icons/dist`) into the project (for Vite apps: `src/ui/` and import `core.css`; scripts in `public/`). Never link to the skill folder from a project.
- **Checking** (instead of the CLI checker): for a page, the browser tool's `audit` plus `screenshot {full: true}` at the `device` sizes mobile, tablet and desktop; for an app, `app_check`. Compare your screenshots with the design you studied.
- Study the closest design in `AUI/designs/` before writing markup (open the HTML, read its structure and tokens). Your result must be clearly yours, with this product's real content.

Good UI is a chain of decisions made for one product: who uses it, what they do most, what it should feel like. This skill gives you those decisions in order, a foundation that turns them into tokens, a spec for every common component, and finished designs to study. **The designs are evidence of craft, not templates.** If your result could be mistaken for one of them with the logo swapped, you've failed.

Paths are relative to this file (`AUI`).

| What | Where | Use it for |
|---|---|---|
| Method | this file | the order of decisions |
| Direction | `AUI/skill/direction.md` | choosing type, colour, shape, density, depth, motion and a signature for this product |
| Components | `AUI/skill/components.md` | anatomy, sizes, states, behaviour and accessibility of ~45 components |
| Screens | `AUI/skill/screens.md` | how app screens are composed: shells, lists, detail, forms, onboarding, auth, empty, error, chat, mobile |
| Taste | `AUI/skill/taste.md` | the numbers that separate crafted UI from generated UI, and what to reject |
| Foundation | `AUI/foundation/core.css` + `core.js` | tokens and components; every token is a knob |
| Directions | `AUI/foundation/directions.css` | six complete token sets (product, editorial, soft, terminal, vivid, atelier) to learn from |
| Motion | `AUI/foundation/motion.css` + `motion.js` | reveals, split headlines, rolling digits, marquee, spotlight, magnetic, tilt, typing, shaders, photo treatments |
| Icons | `AUI/packages/icons/dist/duet.global.js` | `<duet-icon name="…">` (names in `dist/meta.json`) |
| Component gallery | `AUI/designs/components.html` | every component in every state, switchable across directions |
| Studied designs | `AUI/designs/index.html` | apps, landings, pricing, portfolio, mobile; read for craft |
| Landing references | `AUI/library/kit/recipes/` + `AUI/vault/references/landing-2026/` | 24 measured first screens |
| Interactive pieces | `AUI/library/woki/CATALOG.md` + `AUI/foundation/woki-bridge.css` | 131 components from the woki site; load the bridge after `woki-ui.css` and they follow your direction |
| Image prompts | `AUI/designs/assets/PROMPTS.md` + `apply.mjs` | how to write prompts for images you can't make, and swap them in by slot name |
| Checker | Zero: browser `audit` + full-page screenshots at each device size; `app_check` for apps | hard rules, contrast, tap targets, overflow |

## The method

### 1. Brief (write it down, 5 lines)
- **Who and when**: who opens this, on what device, how often, in what mood. ("A shop owner on a phone between customers, 20 times a day.")
- **The main job**: the one thing this screen must make fast. Everything else is secondary.
- **Content inventory**: every object, field, state and number the screen holds. Real names and values.
- **Constraints**: stack, existing design system (if the project has one, it wins; use this skill for craft inside it), accessibility, brand assets.
- **Feeling**: three adjectives a user would say after using it, and one they must never say.

### 2. Direction (write it down; `direction.md`)
Decide, for this product: type pairing · neutral temperature · accent and what it's for · shape (radius scale) · density · depth (hairlines, paper steps or shadows) · motion personality · art (photo, shader, illustration, none) · **one signature**: the detail people will remember. Set these as tokens in a `:root[data-direction="<product>"]` block. Start from the closest block in `directions.css` if it helps, then change every line on purpose. Two products should never end up with the same block.

### 3. Structure (`screens.md`)
Sketch the screen as regions before styling anything: navigation, the main job, supporting info, actions. Choose the pattern from `screens.md` that fits the job (list + detail, board, form, feed, canvas, conversation, dashboard). Decide what happens at 375, 768 and 1440 now, not later.

### 4. Content
Write every word and every number the screen shows: labels, data rows, empty states, errors, confirmations, toasts. Rules in `taste.md` §5. Content decides layout: a 40-character project name and a 4-character status need different columns.

### 5. Compose (`components.md`)
Build from components in the spec. For each one, use the anatomy, sizes and states given there, styled by your tokens. When the spec doesn't cover something, design it with the same rules: token values only, every state, keyboard path, 44px touch targets. Study the matching design in `designs/` for how a detail is done well, then do it your way for this product.

### 6. Art, signature and motion
Give every image a slot name (`<img data-asset="product-hero">`), build with a placeholder, and write a generation prompt for each slot in the format of `designs/assets/PROMPTS.md` (subject, composition and clear zone, light, palette tied to your tokens, size, what must not appear). Hand the prompts to the user.

Add the signature from step 2, and motion where it explains something: state changes, cause and effect, arrival of new data. Every landing gets a live product moment. Every app gets feedback on every action (pressed, saving, saved, failed, undo).

### 7. Check
Run Zero's checks (browser `audit`, or `app_check` for apps) in light and dark: zero hard fails. Open screenshots at 375 / 768 / 1440. Then ask:
- Does the main job win the eye in under two seconds?
- Is every state designed: empty, loading, error, long content, one item, a thousand items, no permission?
- Would someone recognise this product from a cropped screenshot? (If it looks like the reference design it came from, push the direction further.)
- Go through `taste.md` §9; any hit is a fail.

### 8. Port and learn
For non-HTML stacks follow `skill/porting.md`. Record feedback with `skill/learn.md`. A screen the user loves goes into `designs/`.

**Finish with:** the brief, the direction (and the signature), what you built, checker results light/dark, and the screenshots you looked at.

## Hard rules
- Decide the direction before writing markup; express it as tokens, never as one-off values.
- Real content only. No lorem, no "Feature 1", no slogans, no invented logos, testimonials or stats.
- Every interactive element has hover, focus-visible, pressed, disabled and (where it applies) loading states, and a keyboard path.
- Every screen works at 375 / 768 / 1440 in light and dark; navigation is always reachable; tap targets ≥ 44px.
- Duet icons only, and only where they carry meaning. Never emoji, hand-drawn SVG paths or other companies' drawn logos.
- Text over art always has a clear zone. Entrance animations never start from opacity 0.
