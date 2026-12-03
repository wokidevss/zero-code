# Direction: making it this product's UI

A direction is a small set of decisions that, together, make a screen recognisable. You make them once per product, write them as tokens, and every component inherits them. The examples in `foundation/directions.css` are worked answers. Read them to see how the decisions fit together, then make your own.

## 0. Start from the brief, not from a style
Write the three adjectives from the brief and the one forbidden word. Each decision below must serve them. Examples:

| Product | Adjectives / never | What follows |
|---|---|---|
| Ops tool for a 40-person logistics team | fast, exact, unflashy / *cute* | product or terminal: 28–32px controls, mono IDs, hairlines, orange only for exceptions |
| Journaling app | quiet, warm, private / *corporate* | editorial: serif display, paper neutrals, no shadows, slow fades |
| Teen budgeting app | bright, encouraging, simple / *bank* | vivid: dark-first, pill buttons, category colours, springy counters |
| Architecture studio site | precise, material, confident / *template* | atelier: square, big serif, one rust accent, photography carries it |
| Travel planner | sunny, effortless, curious / *spreadsheet* | soft: rounded photo cards, glass chips over images, warm accents |

## 1. Type
Pick **one** pairing and stick to it.
- **UI face** (labels, rows, controls): a neutral grotesk. Inter, Geist, Inter Tight, system UI. 13px in dense apps, 14–15px in consumer apps, 17pt on iOS.
- **Display face** (headings, numbers that matter): same family for product tools; a serif (Newsreader, Instrument Serif, Fraunces) for calm, editorial or craft; a tight heavy grotesk for energetic consumer; mono only as an accent in developer products.
- **Weight and tracking**: `--weight-display` 400 for serifs, 500–510 for neutral product, 600–650 for loud consumer. `--track-display` gets tighter as size grows: −0.015em serif, −0.022em product, −0.04em loud.
- **One move of personality**: an italic word in the headline, mono numerals in a table, small caps on labels, a hand-set ligature in the logo. One, not four.
- Never more than two families on a screen (plus mono for code).

## 2. Neutrals (the most underrated decision)
Neutrals cover 90% of the pixels. Their temperature sets the mood before any colour appears.
- **Cool** (blue-grey, `#f8f8f9` / `#08090a`): technical, precise.
- **Warm** (paper, `#fbfaf6` / `#15130f`): calm, human, editorial.
- **Tinted** (a whisper of the accent hue, 2–4%): friendly, branded (soft).
- **Pure** (true greys, high contrast): stark, studio, developer.
Build 5 surface steps (`--bg`…`--bg-4`), 2 lines, 4 text steps. Text steps must pass AA on `--bg` and `--bg-1` (`--fg-3` included). `--fg-4` is for icons and placeholders only.

## 3. Accent
- One accent. Decide **what it means**: selection and focus (product), the primary action (consumer), the brand moment (marketing), alerts (ops tools, where calm is the default).
- Pick it from the product's world, not from the default palette: a gym's chalk-blue, a bakery's crust-orange, a bank's deep green. Avoid #6366f1-ish indigo unless you have a reason.
- Check `--accent-fg` contrast on the accent (white on yellow fails; use dark ink).
- Dark mode accents are lighter and slightly less saturated.

## 4. Shape
The radius scale is a personality dial. Set all five values (`--r-xs` → `--r-xl`) together:
- 0–2px: precise, technical, architectural.
- 4–8px: neutral product (default).
- 10–20px: friendly, consumer, touch-first.
- Pills: only for buttons and chips in consumer/marketing, never for inputs or cards.
Nested radii: inner = outer − padding. A 16px card with 8px padding holds 8px controls.

## 5. Density
`--control` and `--row` decide how much fits. Compact (28/34) for expert tools used all day; default (32/40) for most apps; comfortable (36/48) for consumer and touch; 44+ always on phones. Density changes spacing too: compact uses 8/12px gaps, comfortable 12/20px.

## 6. Depth
Choose one way to separate layers and keep it:
- **Hairlines** (product, terminal): 1px lines, tint steps, shadows only on things that float.
- **Paper steps** (editorial, atelier): surfaces differ by tone only; no shadows anywhere.
- **Soft elevation** (soft, vivid): two-layer shadows on cards (`0 1px 2px` + a wide, low-opacity one tinted with the neutral hue).
- **Glass** (art-led): translucent surfaces with blur, only over photos or shaders, never glass on glass.

## 7. Motion personality
- **Precise**: 120–160ms ease-out, no overshoot. Tools.
- **Calm**: 240–400ms fades and small rises. Editorial, wellness.
- **Springy**: overshoot on toggles, counters, cards (`--spring`). Consumer.
Pick one, set `--ease`, `--spring`, `--fast`, `--med`. Motion explains: something moved, arrived, changed, or saved. Respect reduced motion.

## 8. Art
Decide what fills the big rectangles: the product itself (best for tools), photography (travel, food, places, people), a shader or generated field (infra, AI), illustration (consumer, education), or nothing (editorial, portfolios). Then decide its treatment: plain, halftone, gradient-mapped to your palette, framed in a device, masked into the page. Art must leave a clear zone for text. When you need images, write prompts for them (see the end of this file).

## 9. Signature
One detail people remember, tied to what the product does. It appears once on a landing and recurs subtly in the app. Examples:
- A planner: dates roll like a split-flap board when you change the trip.
- A finance app: the health score ring fills and the number counts as the page loads.
- A CRM: a card can be dragged between pipeline columns right in the hero.
- A team tool: a "now" line sweeps across everyone's working hours.
- A writing app: the cursor in the hero writes the first line, then the page settles.
A signature is not decoration (gradient blobs, floating 3D shapes, sparkles). If it doesn't show the product working, it isn't one.

## 10. Write it down
```css
/* Tidewater — harbour booking for small marinas. calm, sure, outdoorsy / never: corporate */
:root[data-direction="tidewater"] {
  --font-display: "Newsreader", Georgia, serif; --weight-display: 400; --track-display: -0.015em;
  --bg: #f9faf8; --bg-1: #f1f4f1; /* … all surface, line and text steps … */
  --accent: #1f6f74;          /* selection + the primary action (Book a berth) */
  --r-xs: 4px; --r-sm: 6px; --r: 10px; --r-lg: 14px; --r-xl: 20px;
  --control: 34px; --row: 44px;
  --ease: cubic-bezier(.25, .8, .25, 1); --med: 260ms;
}
/* signature: tide chart along the top of the berth map; the "now" marker moves with the real tide */
```
Then write the dark block. Then build.

## Remixing, not copying
When a reference or design in this repo is close to what you want, take **one** idea from it (the glass chat over a photo, the beam on the picked plan, the dot-screened photo), never its whole page. Combine ideas from different sources and filter everything through your direction. Test: crop your screen to 400×300 at random. If the crop could belong to the source, change the direction further.

## Images you can't make
When a design needs photography or illustration you don't have, use a placeholder from Unsplash while building, and write a prompt for each image so the user can generate it. A good prompt names: subject, composition (where the clear zone for text is), light and time of day, palette tied to the tokens, lens or medium, aspect ratio, and what must not appear (text, logos, people's faces if not needed).
