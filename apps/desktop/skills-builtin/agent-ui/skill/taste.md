# Taste spec

What separates crafted UI from generated UI, as numbers and rules. The defaults are calibrated to Linear, Vercel and Raycast (measured in `vault/references/`), the woki site and the landing references. A direction (`direction.md`) may move any default on purpose, as long as it moves the whole system together and keeps the principles. Defaults are where you start; principles never move.

## 1. Type
- **One pairing.** A UI face and at most one display face (plus mono for IDs and code). Default: Inter for everything. The direction decides the display face.
- **App UI is small and even.** Default 13px / 20px for rows, buttons, menus, inputs; 14–15px in consumer apps; 17pt on iOS. Labels and meta one step smaller. Never 16px body in a dense desktop table.
- **Headings are tight and not shouty.** Default 510 at `-0.012em` (15px) → `-0.022em` (40–64px). Serifs at 400; loud consumer at 600–650 and −0.04em. Never 700+ bold headings in product UI.
- **Marketing display is 4–4.6vw** (`.d-lg`: 38–64px). Section titles 32–48px (`.d-md`). Hero lead 15–18px in `--fg-3`, max 46ch.
- **Hierarchy comes from colour first** (`--fg` → `--fg-2` → `--fg-3`), then weight (400 → 500), and only then size.
- Numbers that change or line up: `tabular-nums`.

## 2. Colour
- Near-black dark (`#08090a`), near-white light. Text never pure `#000`/`#fff` on its own surface.
- **One accent** (`--accent`), used for: the focused/selected thing, the single most important action in a view, progress. Not for decoration, not for headings.
- Primary buttons are **inverted** by default (`.btn--primary`). A direction may make the accent the primary (consumer), but then the accent is used for nothing else.
- Status colours mean status. Green done, yellow in progress, red failed/danger, orange urgent. Nothing else gets them.
- Surfaces separate by **1px hairlines** (`--line`) and a 2–4% tint step (`--bg` → `--bg-1`), not by shadows. Shadows are for things that float (menus, dialogs, toasts).

## 3. Space and size
- Controls: 24 / 28 / **`--control`** / 40 / 48px tall. Default 32 in apps (28 compact, 36 comfortable), 40–48 on marketing pages, 44+ touch.
- Radii: a five-step scale set by the direction. Default 4 · 6 · 8 · 12 · 16. Nested radius = outer − padding. Pills only for buttons and badges.
- Lists: 40px rows on desktop, 48px+ on phones, no zebra stripes, hairline between rows.
- App padding: 16–24px. Marketing: container 1240px, sections 80–160px apart, hero top 72–140px.

## 4. Layout
- **Apps**: sidebar 244px on `--bg-1`, main panel inset 8px with a 12px radius and hairline. Topbar 48px (breadcrumb + tabs), toolbar 44px (filter + display). Detail opens in a right panel, not a modal.
- **Marketing**: left-aligned hero (not centred), one CTA pair, the **real product** as the hero image (embed the app screen, don't draw a fake one). Every section: title left, one paragraph right, a big product fragment, then 3 small feature lines.
- **Settings**: one 640px column of cards; each row = label + one-line description left, control right; save bar appears only when something changed.
- **Personal**: one 640px column, one text size, rows with a 44px tile, a quiet section label with a hairline.
- **Mobile (iOS)**: 17pt body, 44pt rows, large title 34pt, inset grouped lists on `#f2f2f7`, tab bar with 4 items, primary action in a bottom sheet with a 50pt button.

## 5. Content
- Write the real thing: real names, times, counts, file names, error causes. "Waitlist spots aren't released when a booking is cancelled inside 2 hours", not "Fix bug".
- Headlines say what it is ("The front desk for climbing gyms"). No slogans, no mirrored pairs, no "Unlock/Supercharge/Seamless".
- Buttons say what happens ("Join waitlist", "Approve all", "Send invites"). Destructive actions name what goes ("4,812 bookings and 12 members go with it").
- Proof only if real. No invented customer logos, testimonials or marketing stats. (Numbers *inside product UI demos* are fine — they're the product's data.)

## 6. Interaction
- Every control has hover (≥ 4% overlay, visible in dark), focus-visible ring (2px accent), pressed `scale(.98)`, disabled.
- Icon-only buttons have `data-tip` (tooltip + accessible name), and a `data-kbd` when there's a shortcut.
- Keyboard: ⌘K palette, j/k in lists, Esc closes, ⌘↵ confirms.
- Motion 120–180ms ease-out for UI, springs only for toggles and arrows. **Entrances never start from opacity 0** — content must be readable if the animation never runs.
- Agents/AI: show the steps it took, show what it will do before it does anything irreversible, give an undo.

## 7. Phones
- Every app shell turns the sidebar into a drawer (`[data-nav-toggle]`). Every marketing nav turns into a sheet (`[data-sheet]`). Nothing disappears without a replacement.
- Secondary columns (meta, IDs, detail panel) hide on phones with `.hide-sm`; the title stays.
- Tap targets ≥ 44px (core.css enforces on coarse pointers and < 900px).

## 8. Expression (where the taste shows)
- **Pick a direction per product, not per page** (`direction.md`), and give it a signature. The designs and recipes show directions done well (product-led, art-led, glow, prompt-led, halftone, mono/framed, minimal); yours should be recognisably its own.
- **Display faces**: Inter 510 for product-led; Instrument Serif or Newsreader for art-led and calm brands (one serif, display only); tight Inter at −0.05em for glow; mono only for chrome in mono/framed.
- **Art is real**: photographs (Unsplash or the user's own), optionally rendered as halftone dots or pixels; or a WebGL shader (`mesh`, `ember`, `aurora`, `beams`) tuned to the accent. Art frames the text — keep a clear zone behind every headline and subhead (move the art down or mask it). Never CSS radial blobs, never purple-blue default gradients.
- **Motion budget per landing**: word-split headline · reveals on every section · one live product moment · rolling digits for anything numeric that changes (pricing toggles, stats) · shine or magnetic on the primary CTA · spotlight on cards · marquee only for logos/integrations. Durations 600–900ms for reveals, 120–180ms for UI. Everything respects reduced motion and never hides content (blur/rise, not opacity 0).
- **Details that separate good from great**: a glass window floating over art, a beam tracing the featured plan, hover previews that show the real thing, a typing prompt with real requests, a signature on personal sites, sections that alternate text/fragment sides.

## 9. Reject on sight
A screen that looks like the design it was copied from with the logo swapped · a direction nobody decided (default tokens on a consumer product) · a missing state (empty, loading, error, long text) · Centred hero with a CSS gradient blob · a landing with no motion · art behind the subhead · eyebrow label over every heading · six identical icon cards · gradient text · glass on glass · emoji icons · hand-drawn SVG icons · three CTAs · fake logos/testimonials/stats · 16px text in an app table · bold 700 headings in UI · shadows on every card · accent colour on everything · a landing page whose hero image isn't the product.
