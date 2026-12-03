# Screens

How screens are composed. Pick the pattern that fits the **main job** from the brief, then fill it with components from `components.md`, styled by your direction. Each pattern lists the regions, what each must answer, the responsive plan, and the states you must design. Studied examples sit in `designs/`; read them for craft, never copy their page.

## App shells
| Shell | When | Regions | Under 900px |
|---|---|---|---|
| **Sidebar + inset panel** | tools with many sections (issues, CRM, admin) | sidebar 220–260 · topbar 48 (crumbs, tabs, actions) · toolbar 44 (filter, display) · content | sidebar → drawer; toolbar wraps to icons |
| **Top bar + tabs** | few sections, wide content (analytics, docs) | bar 56 with logo, tabs, search, account · content | tabs scroll; search → icon |
| **Rail + panel** | creative tools, editors | 56px icon rail · contextual panel 280 · canvas · inspector 280 | panels → bottom sheets; canvas full |
| **Bottom tabs** | phone-first apps | large title · content · tab bar | — (phone native); on tablet becomes a sidebar |
| **Single column** | settings, personal sites, focused flows | 560–680 column, sticky header | same, 16px gutters |

## Patterns

### List + detail (inbox, issues, orders, people)
- List grouped by the field people decide on (status, date, assignee). Row = status · title · key meta · date.
- Detail opens in a right panel (desktop) or pushes a page (phone). Keep list position and selection.
- Bulk select → action bar. Filters as chips above the list, saved views as tabs.
- States: empty (first use, no results, all done), loading skeleton rows, 10k rows (virtualise), item deleted while open.

### Board (pipelines, kanban, hiring)
- Columns by stage with counts and totals ("Won · 4 · $18,400"). Card = who, what, value, age, owner.
- Drag between columns; on drop, the follow-up (stage field, notification) happens visibly.
- States: empty column with a hint, WIP limit exceeded, card blocked.

### Dashboard (overview)
- Answers "is everything OK and what needs me?" First row: 3–5 KPIs with deltas and periods. Then the one chart that explains the KPIs. Then a list of things needing action. Never 12 equal widgets.
- Period selector applies to everything. Each widget links to its full view.

### Detail page (a record)
- Header: title, status, primary action, more menu. Main: the content people read/edit. Side (280–320): properties as key-value, related items, activity.
- Inline editing on click; save on blur with a quiet "Saved".

### Form / create flow
- One column, 480–640px. Group fields under short headings. Smart defaults, optional fields marked "(optional)" instead of asterisks on required.
- Long forms: steps with a stepper and a summary at the end. Autosave drafts.
- Submit button says the result ("Create invoice"); shows loading; on error scrolls to and focuses the first problem.

### Settings
- Sections in a sidebar or tabs. Each row: label + one-line description left, control right. Switches apply immediately with a toast; text fields gather into a save bar that appears only when something changed. Danger zone last, red hairline.

### Onboarding
- 3–5 steps max, each one doing real setup (connect, import, invite) rather than tour slides. Progress visible, skip allowed, finish lands on the populated main screen with a checklist that remembers what's left.

### Auth (sign in / sign up)
- One column 360–400px, logo, title ("Sign in to Halyard"), SSO buttons first if available, then email. Password with show toggle, "Forgot?" link beside the label. Errors don't reveal which field was wrong for security, but say what to do. Optional art panel on desktop (split 50/50) using the product's direction.

### Search results
- Query stays in the input, count and scope ("38 results in Orders"), filters left (desktop) or in a sheet (phone), results with highlighted matches, empty state with suggestions.

### Conversation / agent
- Thread list (optional) · conversation · context panel (files, steps, tools). Composer pinned to the bottom. Agent actions visible as steps; approvals before effects; results as real artifacts (a table, a draft, a diff) the user can open.

### Checkout / payment
- Two columns: form left, order summary right (sticky); on phones summary collapses to a top bar with total. Few fields, address autocomplete, card field with brand icon, totals with tax spelled out, one button with the amount ("Pay $48.00").

### Calendar / scheduling
- Week view default, day on phones. Now-line, drag to create, time zones shown when people are in different ones. Side panel for the selected event.

### Error and system pages
- 404: say what's missing, search, links to the 3 most useful places. 500/offline: what happened, retry, status page. Maintenance: when it ends, in the user's time zone.

### Landing page
- Hero (headline, lead, CTA pair, the product or a real artifact), proof (real logos or numbers), 3–5 feature sections each with a live fragment, one signature moment, pricing or CTA band, FAQ, footer. The references in `library/kit/` and `vault/references/landing-2026/` show 24 first-screen compositions; take one idea from one of them at most.

## Mobile specifics (iOS / Android / phone web)
- Large title (34pt) that collapses on scroll; inset grouped lists on the secondary background; rows 44pt+; primary action as a 50pt button in a bottom area or sheet; swipe actions on rows with a visible alternative; pull to refresh where data changes.
- Keyboard: inputs scroll into view, the right keyboard type, "Next" moves between fields, the submit button stays above the keyboard.
- Respect safe areas, dynamic type up to XXL, and dark mode.

## Responsive plan (write it for every screen)
| Region | 1440 | 768 | 375 |
|---|---|---|---|
| e.g. sidebar | visible 244 | collapsible rail | drawer |
| e.g. table | all columns | hide 2 meta columns | card rows |
| e.g. detail | right panel | right panel overlay | full page |
