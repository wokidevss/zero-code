# Learning loop

Every task should leave Agent UI a little better.

## 1. Feedback becomes a rule
When the user says something looks bad, good, sloppy or right, turn it into a concrete rule in `skill/taste.md` (in the section it belongs to, with a number if possible). Merge with existing rules; never keep two that contradict. If a rule could be checked automatically, add it to `packages/cli/src/rules.js` with a case in `packages/cli/test/fixtures/slop.html`.

## 2. Good screens become designs
If the user likes a screen you built, add it to `designs/<app|web|mobile>/`, built only on `foundation/`, with real content, and add a card to `designs/index.html` and the path to `packages/cli/test/run.js`. A new design must pass the checker in light and dark and look right at 375 / 768 / 1440.

## 3. Reference images
When the user gives a screenshot or URL to match: save it as `vault/references/<name>/reference.png` and write `reference.md` with measured values (font, size in px and vw, weight, tracking, colours, radii, control heights, layout). Sizes from a retina screenshot: CSS px ≈ image px ÷ 2 at the capture width. Rebuild it from foundation tokens, put both side by side, fix every visible difference. Reproduce 1:1 only what the user owns or licensed; otherwise take the measurements, not the assets.

## 4. Keep it honest
Run `node packages/cli/test/run.js` after changing the foundation or a design. If a design fails, fix the design or the foundation, not the test.
