# Landing kit (art-led landings only)

> The recipes are first-screen rebuilds of the 19 references and now use real photos (Unsplash) via `foundation/motion.js` (`data-treat="halftone|pixel"`). Swap in the user's own art when they have it. Never ship the old generated canvas scenes. For full pages, start from a design in `designs/web/`.

Constructions measured from the 19 reference landing pages (plus the woki personal site) in `vault/references/landing-2026/` (screenshots stored there).

```html
<html data-kit="lala">  <!-- preset: lala moss baked mosso gamma fluxa sync pluto aevra dune acme mist goop ailix juma lansen flowstack keyline vale woki -->
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Inter+Tight:wght@300;400;500;600&family=Instrument+Serif:ital@0;1&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Geist+Mono:wght@400;500&family=Silkscreen&family=Nunito:wght@800&display=swap">
<link rel="stylesheet" href="library/kit/kit.css">
<script src="packages/icons/dist/duet.global.js"></script>   <!-- <duet-icon name="arrow-right"> -->
<script src="library/kit/kit.js" defer></script>
<body class="k-page">
```

Mix freely: preset (palette + type) × nav (`.k-nav--*`) × button (`.k-btn` + shape + material) × hero layout (`.k-hero--*`) × background (`.k-bg--*` or `<canvas data-k-bg="scene">`) × logo strip (`.k-logos--*`). Keep shape families consistent: pill nav → pill buttons; square/mono nav → square buttons.

## Files
- `kit.css` — §2 presets (20) · §5 CSS logo marks · §6 buttons · §7 announcements · §8 navs + mobile sheet · §9 hero layouts · §10 backgrounds · §11 logo strips · §12 product fragments (chat, prompts, app window, screenshot frame, credential cards, icon tiles, stats) · §14 minimal personal site.
- `kit.js` — mobile sheet, sliding nav pill, tabs, typing prompt, canvas backgrounds: `scene` (palettes cliffs cove dusk canyon peaks lake meadow hills × render paint/pixel/halftone), `pixel`, `ascii`, `bars`, `waves`, `dotmatrix`.
- `recipes/` — 20 complete first screens. Edit `recipes/_gen.py` (not the .html) and run `python library/kit/recipes/_gen.py`; `lala.html` is hand-written.
- `index.html` — every reference next to its live recipe.

Recipes are the **first screen only**. Sections below the hero follow `designs/web/landing.html` (statement title, one paragraph, a product fragment, three feature lines). The painted art in the references is not reproduced; the generated scenes stand in — use the user's own art in an `<img>` with the same framing and fade when they have it.

Components from the woki portfolio live in `library/woki/` — see `library/woki/CATALOG.md` (131 components, `<div data-woki="id">`).
