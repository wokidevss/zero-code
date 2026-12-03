# Components

The spec for every common component: what it's for, anatomy, sizes, states, behaviour, accessibility, and the dials a direction may turn. Sizes use tokens (`--control`, `--row`, `--r-*`) so they follow your direction. Classes refer to `foundation/core.css`; see them all live in `designs/components.html`, next to the 131 interactive woki components (`library/woki`, loaded with `foundation/woki-bridge.css` so they follow your direction). Before building something richer than the spec below (a hold-to-delete, a slide-to-confirm, a date range, a kanban, an agent run), take the woki version and rewrite its words.

**Every interactive component has:** rest · hover (≥4% overlay, visible in dark) · focus-visible (2px accent ring, 2px offset) · pressed (`scale(.98)` or darker step) · disabled (45% opacity, `not-allowed`, still readable) · loading where it triggers work. Touch targets ≥ 44px on coarse pointers, even when the visible control is smaller (pad the hit area).

---

## Actions

### Button `.btn`
- **For**: doing something. Links go places; buttons do things.
- **Anatomy**: [icon 16] label [trailing icon/kbd]. Gap 6px. Label is a verb + object: "Send invites", "Save changes", never "Submit" or "OK".
- **Sizes**: 24 xs · 28 sm · `--control` default · 40 lg · 48 xl. Horizontal padding ≈ height × 0.375.
- **Hierarchy per view**: one primary (`--primary` inverted, or `--accent` where the action is the point), any number of secondary (default/outline), ghost for toolbars. Never two primaries side by side.
- **Variants in core**: `--primary` (inverted, lit top edge), `--accent`, `--soft` (tinted), default (surface + hairline), `--outline`, `--ghost`, `--link`, `--danger` (tinted), `--danger-solid`.
- **Loading**: set `aria-busy="true"`. The label hides but keeps its width and a spinner takes its place; give it an `aria-label`. Success: add `.is-done` with a tick and "Saved" for ~1.5s, then return.
- **Destructive**: `--danger`, label names what goes ("Delete 4 projects"). Confirm in a dialog unless there's undo.
- **Dials**: radius (pill for consumer), weight (500–600), case (sentence; uppercase+mono only in terminal), icon side.

### Icon button `.btn--icon`
- Square, same heights as buttons. Always `aria-label` and a tooltip (`data-tip`), plus `data-kbd` if it has a shortcut.
- Use for repeated, well-known actions (close, more, filter, settings). If people need to read it, use a labelled button.

### Split button / button group `.btn-group`
- Main action + chevron for alternatives ("Merge" ▾ Squash, Rebase). Hairline divider between parts. Group related toggles (Bold/Italic) as a group with `aria-pressed`.

### Link
- Inline links: underline offset 3px, `--accent-text` or `--fg` with underline; visited not styled in apps. Standalone links: text + arrow that moves 2px on hover.

### FAB / floating action (mobile)
- 56px circle, bottom-right, 16px from edges above the tab bar; one per screen; the screen's main creation action.

---

## Inputs

### Text field `.field` + `.input`
- **Anatomy**: label (12.5px, 500) above · input (`--control`) · help text or error below (12px). Label is always visible; placeholder is an example, never the label.
- **States**: focus = accent hairline + 3px soft ring; invalid = red hairline + message that says how to fix ("Use 8+ characters, you have 5"); disabled = `--bg-3` surface; read-only = no border, selectable text.
- **Adornments**: leading icon (search, currency), trailing unit or kbd, clear button on non-empty search.
- **Validation**: on blur, then live once an error is shown. Never block typing.
- **Dials**: filled vs outlined, radius, height.

### Textarea
- Min 84px, grows with content to a max, then scrolls. Show a count only near a limit ("212/280").

### Select `.select` / Combobox
- Native select for ≤ 7 simple options. Combobox (input + filtered menu) for long lists, search, or creating new values ("Create label 'urgent'"). Keyboard: ↑↓ move, ↵ pick, Esc close, type to filter.

### Checkbox `.check`, Radio, Switch `.switch`
- Checkbox: independent yes/no in a form, saved with the form. Supports indeterminate (parent of a partly-selected list).
- Radio: one of 2–5 visible options. More than 5 → select.
- Switch: takes effect immediately (settings). Never inside a form that needs Save.
- Whole row is the hit target; label on the right (checkbox/radio) or left with switch at the far right (settings rows).

### Segmented control `.seg`
- 2–5 mutually exclusive views or modes ("Monthly | Yearly", "List | Board"). Sliding thumb (core.js). Not for navigation between pages (use tabs).

### Slider / range
- Value shown live next to it, min/max labels, step snapping, keyboard arrows ±step and PageUp/Down ±10%. Use for "roughly" values; for exact values pair with an input.

### Date picker
- Input that accepts typing ("Mar 14", "next fri") + a calendar popover. Calendar: 7 columns, 32px cells (44 on touch), today outlined, selected filled accent, range shows a band between ends. Presets for common ranges ("Last 7 days").

### File upload / dropzone
- Dashed 1px area with icon, "Drop files or browse", accepted types and size limit. On drop: list rows with name, size, progress bar, cancel; then a thumbnail or file icon and remove. Errors per file ("logo.svg is 12 MB, the limit is 5 MB").

### Search
- Leading search icon, placeholder that says what's searchable ("Search 1,204 orders"), ⌘K or / shortcut shown as kbd. Results grouped by type, matched text highlighted, recent searches when empty.

### OTP / code input
- 6 boxes, 48px square, auto-advance, paste fills all, numeric keyboard on mobile (`inputmode="numeric" autocomplete="one-time-code"`).

---

## Navigation

### Top nav (marketing) `.site-nav`
- Logo left, 3–6 links, one primary CTA right (+ log in ghost). 56–72px tall. Sticky with a hairline appearing after scroll. Under 900px: links collapse into a sheet; the CTA stays if it fits.

### Sidebar (app) `.sidebar`
- 220–260px, `--bg-1`. Workspace switcher top, search/⌘K, primary sections (icons 16px + label), then user-defined items (teams, projects), footer with help and account. Active item: `--active` fill + `--fg`. Collapsible groups. Under 900px: drawer with scrim, opened from a menu button.

### Tabs `.tabs`
- Switch views of the same object. 28–32px, underline or filled-pill indicator that slides. Counts in `--fg-4`. Overflow scrolls horizontally with fade edges on phones.

### Breadcrumbs `.crumbs`
- Only for hierarchies ≥ 3 deep. Last item is the page title (not a link). Collapse middle items into "…" menu on phones.

### Pagination / load more
- Tables: "1–50 of 1,204" + prev/next + page size. Feeds: infinite scroll with a visible "Loading more" row and a stop at the end ("That's everything from March").

### Bottom tab bar (mobile) `.ios-tabbar`
- 3–5 destinations, icon 24 + label 10–11px, 49pt + safe area. Active tint = accent. Never put actions here.

### Stepper (multi-step flows)
- Numbered steps with labels, current bold, completed with a check and clickable to go back. Show "Step 2 of 4" on phones instead of the full row.

---

## Overlays

### Menu `.menu` (`data-menu`)
- Opens from a button, 200–280px, items 30px (36 on touch) with icon, label, kbd. Groups with labels and separators. Keyboard: ↑↓, ↵, Esc, type-ahead. Destructive items last, red text. Submenus open on hover/→ with a safe triangle.

### Popover
- Rich content anchored to a trigger (a filter builder, a mini profile). 8px from trigger, flips at edges, closes on outside click/Esc, focus moves into it.

### Tooltip `.tip` (`data-tip`)
- Short label for icon-only controls or truncated text. 400ms delay, instant once one is open. Never put interactive content or essential information only in a tooltip.

### Dialog `dialog.dialog`
- For a decision that blocks: confirm, short form. 400–560px. Title says the decision ("Delete 'Q3 plan'?"), body says the consequence, buttons say the outcomes ("Keep", "Delete plan"). Esc and scrim close it (except mid-save). Focus trapped, returns to the trigger.

### Sheet / drawer
- Side sheet (420–560px) for detail or editing alongside the list; bottom sheet on mobile with a grabber, 3 heights (peek, half, full). Keep the context visible behind.

### Command palette `dialog.cmdk` (`data-cmdk`)
- ⌘K. Input 52px, results grouped (Actions, Go to, Recent), each with icon, label, kbd. Fuzzy match, ↑↓ ↵. Empty query shows recent + suggested. It's the expert's main navigation; keep it in every app.

### Toast `toast()`
- Confirms something that happened outside the user's focus, or offers undo. Bottom-right (bottom-center on phones), 4–6s, pauses on hover, max 3 stacked. Include the object ("Invoice INV-204 sent") and one action ("Undo"). Errors that need action are not toasts; show them inline.

---

## Feedback and status

### Inline alert / banner
- Full-width strip at the top of a region. Info (neutral), warning (yellow), error (red), success (green). Icon + one sentence + action ("Payment failed on Mar 3. Update card"). Dismissible unless it blocks.

### Badge `.badge` / status
- Small fact about an object: state, count, category. Dot + text, 20px. Status colours mean status only (green done, yellow in progress, red failed, orange urgent, grey inactive). Category colours come from a separate, softer palette.

### Progress
- Bar (`.meter`) for known progress with a number ("3 of 8 imported"); spinner only for < 3s unknown waits; skeletons for loading layouts. Long jobs: show steps and let people leave the page.

### Skeleton `.skeleton`
- Same shapes and sizes as the content it replaces. Shimmer subtle (≤ 1.4s loop). Show after 300ms, never for cached data.

### Empty state `.empty`
- Explains what goes here, why it's empty, and the next step. Icon 28px, title, one line, one primary action, optional secondary ("Import CSV"). Different copy for first-use, no-results ("No orders match 'refund' in March. Clear filters") and cleared-out ("Inbox zero").

### Error state
- Says what happened in plain words, what still works, and what to do. Keep the user's input. Offer retry, and a way to report with an ID.

---

## Data display

### List row `.list-row`
- `--row` tall, hairline between rows, no zebra. Leading: status/avatar/icon (16–24). Title (500) + meta in `--fg-3`. Trailing: right-aligned meta (date, assignee, amount `tabular-nums`). Hover reveals row actions; the whole row opens the item. Selection: checkbox appears on hover, `--accent-soft` fill when selected, j/k to move.

### Table `.table`
- Header 32px, 12px `--fg-3`, sticky. Text left, numbers right with tabular figures, dates in one short format. Column widths from content. Sort indicator on the sorted column only. Row height = `--row`. Selection column 36px. Bulk actions appear in a bar when ≥ 1 row is selected ("3 selected · Assign · Archive"). On phones: collapse to cards showing the 2–3 most important fields, or scroll horizontally with the first column sticky.

### Card `.card`
- A container for one object or one group. Header (title + action), body, optional footer. Don't put cards in cards; don't use cards when a list row would do. Photo cards: image on top or full-bleed with a scrim for text (≥ 4.5:1 on the darkest text area).

### Stat / KPI
- Label (12px `--fg-3`) · value (24–32px display, tabular) · delta with direction and comparison ("+12% vs last week"). Sparkline optional. Values count up on first view (`data-count`). Never show a delta without the period.

### Chart
- One question per chart. Axis labels in `--fg-3` 11–12px, gridlines `--line`, series from a validated palette, direct labels instead of legends where possible, tooltip with exact values, crosshair on hover. Empty and loading states drawn as the chart's frame.

### Avatar `.avatar`
- Image or initials on a colour derived from the name (stable). Sizes 16/20/24/32/56. Stacks overlap −5px with a ring in the background colour, "+3" at the end. Presence dot bottom-right.

### Timeline / activity
- Vertical line, 8px dots or 16px icons per event, actor + verb + object + time ("Maya moved INV-204 to Paid · 2m"). Group by day. Collapse long runs ("12 more updates").

### Kanban board
- Columns 272–320px with header (status dot, name, count, add). Cards show title, 1–2 meta, avatars. Drag with a lifted shadow and a drop placeholder; keyboard move with space + arrows. Horizontal scroll with snap on phones.

### Calendar
- Month: 7 columns, events as 20px chips (+N more). Week/day: hour grid 48px/hour, events as blocks sized by duration, now-line in accent, drag to create and resize.

### Key-value / description list
- Two columns (label 120–160px in `--fg-3`, value), 32px rows. Values copyable on hover where useful (IDs, emails).

### Code / mono
- Geist Mono 12.5px, `--bg-1` block, copy button top-right, line numbers optional, wrap off with horizontal scroll.

---

## Conversation and AI

### Message thread
- User messages right-aligned in `--bg-3` bubbles (max 75%), assistant messages full-width plain text. Timestamps on hover. Streaming text with a caret; never fake "typing…" for more than 1s without output.

### Composer
- Auto-growing textarea (1–8 lines), attach, model/mode selector, send (↵) and newline (⇧↵). Disabled send until there's content. Stop button replaces send while generating.

### Agent steps and approvals
- Show each step the agent took (icon, verb, object, status), collapsible. Before anything irreversible or external, an approval card that lists exactly what will happen with Approve / Edit / Cancel. After acting, an undo for a while.

### Suggestions
- 3–4 chips under an empty composer with real tasks ("Draft the March invoice reminders"), not generic prompts.

---

## Marketing pieces

### Hero
- Headline (what it is, ≤ 8 words), lead (who it's for and the outcome, ≤ 2 lines), one CTA pair, and the product or a real artifact as the image. See `screens.md` → Landing.

### Logo strip
- Only real customers. Muted, one height (20–28px), even spacing, optional marquee. "Trusted by" line that says who ("Used by 4,000 climbing gyms").

### Feature block
- Title + one paragraph + a real product fragment that shows the feature working. Alternate sides. Avoid grids of identical icon cards; if you need a grid, vary the cells by content.

### Pricing table
- 2–4 plans, the recommended one marked by structure (beam, border), not just colour. Monthly/yearly toggle with rolling digits and the saving stated. What's included as a short list; full comparison below. Price in display face, tabular.

### Testimonial
- Only real quotes with name, role, company and photo. One strong quote beats a carousel.

### FAQ
- Accordion rows, question 15px 500, answer `--fg-3` max 64ch, + rotates to ×. Real objections, not softballs.

### Footer
- Columns of links (4–5), small legal line, theme toggle, status link. Calm, `--bg-1` or a hairline above.
