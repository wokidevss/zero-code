---
name: design
description: Visual and interaction design for any interface, from a page or app screen to a component, dashboard, artifact, theme or mod. Load it before designing or restyling UI so the result looks crafted and intentional, in Zero's house style (clean, Mobbin-like, no gradients), not generic.
---

# Design

**For building any UI, load the `agent-ui` skill too and follow its method: it has finished designs, a foundation, components and a taste spec to work from.** This skill adds Zero's house preferences on top: Mobbin-like calm, ink pill buttons, no gradients or glass, Hugeicons/Duet icons, and the copywriting rules below.

Good UI comes from a few deliberate decisions applied with discipline, not from decoration. Work in this order and do not skip the review at the end.

If the user gave a brand, a screenshot or an existing design system, that wins over everything below. Read it first and extend it; never fight it.

## 1. House style: like Mobbin

Unless told otherwise, design like Mobbin (mobbin.com) and the best apps it catalogues (Linear, Notion, Stripe, Airbnb, Apple, Arc). That means:

- **Calm canvas.** White or near-white (`#ffffff`, `#fafafa`) in light mode; deep neutral (`#0a0a0a` to `#141414`) in dark mode. Content is the colour; chrome is quiet.
- **Ink, not colour.** Primary text is near-black (`#0a0a0a`) or near-white. Hierarchy comes from size, weight and three text greys, not from tinting things.
- **Crisp structure.** 1px hairline borders (`rgba(0,0,0,.08)` light, `rgba(255,255,255,.08)` dark), soft large radii, real whitespace.
- **One accent, used rarely.** Black is the primary action colour. A single accent (blue `#2563eb` is a good default) appears for links, focus and selection only.
- **No gradients.** No gradient backgrounds, gradient buttons, gradient text, mesh blobs or glows. The only exception is the rainbow emphasis ring below, which moves and appears on one element at most.
- **No glassmorphism.** No frosted blur panels. Surfaces are solid.
- **Real content.** Real-looking screenshots, data, names and copy. Never placeholder.

## 2. Decide before you draw

Write three lines for yourself before any code:

1. **Who and what:** who uses this, and the one thing they must do or understand at a glance.
2. **Feel:** two or three words (for example "calm, precise, editorial"). Every later choice must serve them.
3. **The one memorable thing:** a strong type moment, a confident layout, or one delightful interaction. Only one.

## 3. Tokens first

Define a small system as CSS variables (or a Tailwind theme) and use only those values.

**Type** (px): 12, 13, 14, 16, 18, 20, 24, 30, 36, 48, 60. App body 14 to 15; marketing body 16 to 18.
- Fonts: a crisp grotesk for everything (Inter, Geist, SF Pro via `system-ui`). For an expressive page, one display face for headlines only (Instrument Serif, Fraunces or a tight grotesk). Never more than two families. Mono for code only.
- Weights: 400 body, 500 UI labels and buttons, 600 headings. Large headings get negative tracking (-0.02em at 24px+, -0.035em at 40px+).
- Line height: 1.5 body, 1.15 to 1.25 headings.
- `font-variant-numeric: tabular-nums` for anything numeric that changes or aligns.

**Spacing:** 4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96. Related items 4 to 8 apart, groups 24 to 48 apart.

**Radius:** 8 for inputs and small controls, 12 to 16 for cards, 20 to 24 for sheets and modals, full (pill) for primary buttons, chips and avatars. Nested radius = outer minus padding.

**Colour:** a neutral ramp (50 to 950) plus the one accent. Semantic colours (green, amber, red) only for status, muted. Text contrast at least 4.5:1. Dark mode is its own palette: lift surfaces with lighter greys, never pure `#000` or pure `#fff` text.

**Depth:** hairline borders for structure. Shadows only on things that float (menus, popovers, modals): soft and layered, e.g. `0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(0,0,0,.08)`. Never heavy borders and heavy shadows together.

## 4. Buttons (get these exactly right)

Buttons are where quality shows first. Mobbin-style buttons:

| Variant | Look | Use |
|---|---|---|
| Primary | Solid near-black (`#0a0a0a`) pill, white text, weight 500. Dark mode: near-white pill, black text. | The one main action per view. |
| Secondary | White (or surface) pill with a 1px hairline border, ink text. | Other actions beside the primary. |
| Ghost | No fill, no border, ink-2 text; surface fill on hover. | Toolbars, tertiary actions, icon buttons. |
| Destructive | Ghost or secondary with red text; solid red only inside a confirm dialog. | Delete, remove. |

- **Sizes:** 32px (compact UI), 36px (default app), 40 to 44px (marketing and touch). Horizontal padding about 0.45 × height (14 to 20px). Icon buttons are square with the same height.
- **Icon + label:** 16px icon, 6 to 8px gap, icon on the left (arrow on the right for "next"/"continue").
- **Hover:** primary lightens or darkens by one step (`#0a0a0a` to `#262626`); secondary gets a faint surface fill and a slightly darker border. 120 to 150ms.
- **Press:** `transform: scale(.97)` with a quick spring back. This one detail makes buttons feel physical.
- **Focus-visible:** 2px accent ring with 2px offset. Never remove focus styles.
- **Disabled:** 40 to 50% opacity, no hover, `cursor: not-allowed`.
- **Loading:** keep the width, swap the label for a small spinner (or spinner + "Saving…"); never jump layout.
- Labels are verbs in sentence case: "Create project", "Save changes", "Continue". Never "Submit" or "OK" when something specific fits.

## 5. Signature effects (use with restraint)

**Rainbow emphasis ring.** For the single most important call to action on a screen (a hero CTA, "Upgrade", an AI action), a thin rainbow ring slowly circles the button. Never on more than one element at a time, never on body content.

```css
@property --a { syntax: "<angle>"; initial-value: 0deg; inherits: false; }
.ring { position: relative; isolation: isolate; border-radius: 999px; }
.ring::before { content: ""; position: absolute; inset: -2px; border-radius: inherit; z-index: -1; padding: 2px;
  background: conic-gradient(from var(--a), #ff5f6d, #ffc371, #47e891, #3ec5ff, #8b5cf6, #ff5f6d);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
  animation: ring-spin 3s linear infinite; }
@keyframes ring-spin { to { --a: 360deg; } }
@media (prefers-reduced-motion: reduce) { .ring::before { animation: none; } }
```

**Shimmer text** for "working" states (a status label while something loads), instead of a spinner where text already is:

```css
.shimmer { background: linear-gradient(90deg, currentColor 40%, rgba(255,255,255,.9) 50%, currentColor 60%) 0 0 / 300% 100%; -webkit-background-clip: text; color: transparent; animation: sh 1.8s linear infinite; }
@keyframes sh { to { background-position: -150% 0; } }
```

**Other good effects:** press-scale on buttons and cards, a 1 to 2px lift with a soft shadow on card hover, staggered fade-up for lists (20 to 40ms per item), count-up on key numbers, skeletons shaped like the content, a sliding pill indicator for tabs and segmented controls, a dot that pulses beside "live" states.

**Never:** gradient fills, glows, neon, glass, parallax for its own sake, things that loop forever without meaning, bouncing icons.

## 6. Layout and hierarchy

- One focal point per view; size, weight and position create the order.
- Align everything to a grid; left edges and baselines line up. Most "something is off" problems are alignment.
- Reading text 60 to 75 characters wide.
- Group with space before boxes; use cards only for separate objects.
- Density fits the job: tools can be dense (13 to 14px, 36px rows), landing pages breathe.
- Design at 360px and 1280px from the start. No horizontal scroll, tap targets at least 40px.

## 7. Mobile, tablet and desktop

Design each size for how it is really held and used, not as a squeezed desktop.

- **Phone (under 640px):** one column. Sidebars become a **bottom tab bar** (3 to 5 destinations, icon + short label, 56 to 64px tall, safe-area padding) or a top bar with a menu button. Secondary panels, filters and menus open as **bottom sheets** (rounded 20 to 24px top corners, a grab handle, drag to dismiss, max 85% height, content scrolls inside). Primary actions sit in the thumb zone: a full-width button at the bottom, or a floating action button for the one main action. Tap targets at least 44px. No hover-only features. Tables become stacked cards or a list with the key value on the right. Modals become full-height sheets.
- **Tablet (640 to 1024px):** two columns where it helps (list + detail); navigation as a slim rail of icons; sheets can become side panels.
- **Desktop (1024px+):** sidebar navigation, multi-column layouts, hover states, keyboard shortcuts, denser tables.
- Type does not shrink below 15px for body on phones; inputs use 16px so iOS does not zoom.
- Respect safe areas (`env(safe-area-inset-bottom)`) and the on-screen keyboard: keep the focused input visible.
- Think about what actually works: a 7-column table on a phone is broken no matter how it is styled. Change the layout, not just the size.

## 8. Components and states

Every interactive element needs: default, hover, pressed, focus-visible, disabled, loading, and where relevant selected and error.

- **Inputs:** 36 to 40px tall, 8 to 10px radius, hairline border that darkens on hover and turns accent on focus (plus a soft 3px accent ring). Label above in 13px weight 500.
- **Segmented controls and tabs:** a sliding white pill on a light grey track (dark: lighter grey pill on dark track).
- **Lists and tables:** row hover fill, 40 to 44px rows, right-aligned numbers, truncation with tooltips.
- **Empty states:** a short sentence of what goes here and the one action to start.
- **Loading:** skeletons for content; shimmer text for status.
- **Errors:** what happened and what to do next, in plain words.

## 9. Icons

- Use a crafted set: **Hugeicons** (first choice), **Phosphor** or **Fluent**. Do not default to Lucide; it reads as the generic AI-template look.
- One set per product, one stroke weight, sizes 16 (UI), 20 (navigation), 24 (feature). Optically centre icons with text.
- In plain HTML or React without a package, use Iconify's web component (it loads any set): `<iconify-icon icon="hugeicons:home-01" width="18"></iconify-icon>`. Useful Hugeicons names: home-01, search-01, settings-02, add-01, cancel-01, tick-02, arrow-right-01, user, notification-01, calendar-03, clock-01, mail-01, star, favourite, delete-02, edit-02, copy-01, share-08, link-01, download-04, upload-04, refresh, play, pause, eye, lock, filter, menu-01, more-horizontal, sparkles, flash, chart-line-data-02, credit-card, shopping-bag-01, location-01, sun-03, moon-02, cloud, rain, droplet, fast-wind. Phosphor uses the `ph:` prefix (ph:house, ph:magnifying-glass, ph:gear-six).
- In a project that already has an icon library, use that one.
- Never emoji as icons.

## 10. Motion

- Motion explains change. 120 to 180ms for small state changes, 200 to 300ms for panels; ease-out entering, ease-in leaving, springs for layout and drag.
- Animate only `opacity`, `transform` (and `filter` sparingly).
- Respect `prefers-reduced-motion`.

## 11. Content and copywriting

Words are design. Most generated UI fails on copy before it fails on pixels.
- Write for the user's task, not about the product. "Add your first habit", not "Unlock your potential".
- No slogans, no hype words (seamless, effortless, unleash, elevate, revolutionise, supercharge, next-level, cutting-edge), no "Welcome to X", no exclamation marks.
- Headlines say what it is or what it does, in under 8 words. Subheads add one concrete detail.
- Buttons are specific verbs. Empty states say what goes here and how to start. Errors say what happened and what to do.
- Numbers are real and specific (3 min ago, 12 habits, $1,240), never round placeholders.
- Cut every sentence that would be true of any product.
- Agents: no chatty narration in the UI, no "Here's your…" text inside the app.

- Specific, realistic copy; never lorem ipsum, "Feature 1" or "John Doe".
- Sentence case. Short words. Front-load meaning.
- Human number formats: 12.4k, 3 min ago, $1,240.

## 12. Test it, then review it

Never hand over something you have not seen working. Re-read your code once for mistakes (undefined data, missing states, broken imports), then look at the result: for a site, open it with the browser tool and use the `device` action to screenshot mobile, tablet and desktop; for an artifact, check the render result Zero returns (fix any `renderError` with artifact_update). Then check:

- [ ] Squint test: the most important thing is the most visible.
- [ ] No gradients, glows or glass (the rainbow ring on one CTA is the only allowed exception).
- [ ] Buttons match section 4: pill primary in ink, hairline secondary, press-scale, focus ring.
- [ ] Spacing only uses the scale; edges align; nothing touches a border.
- [ ] Contrast passes on every surface, in both themes if both exist.
- [ ] Every interactive element has hover, pressed, focus-visible and disabled states.
- [ ] Works at 360px wide with mobile patterns (bottom bar or sheet, not a crushed sidebar), no sideways scroll.
- [ ] Icons are from one crafted set (Hugeicons, Phosphor or Fluent), no emoji.
- [ ] Real content, no console errors.

Fix what fails, then look again.
