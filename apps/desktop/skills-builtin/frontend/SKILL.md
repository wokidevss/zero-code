---
name: frontend
description: Building and changing web front ends (React, Next.js, Vue, Svelte, Vite, plain HTML/CSS/JS, Tailwind). Load it before writing UI code so it is correct, fast, accessible and easy to maintain. Pair it with the design skill for how things should look.
---

# Frontend engineering

For how it should look, load the `agent-ui` skill (method, designs, foundation, taste spec) and the `design` skill. This skill covers how to build it well.

## Before you write code

1. Read how the project already does things: framework and version, router, styling approach (CSS modules, Tailwind, CSS-in-JS, plain CSS), component folder, state library, data fetching, lint and format config. Follow those conventions even where you would choose differently.
2. Find the existing building blocks (buttons, inputs, modals, tokens, icons) and reuse them. Do not create a second Button.
3. Check `package.json` scripts and the lockfile so you use the right package manager and commands.

## Structure

- Small components with one job. Split when a component passes ~200 lines or mixes data loading with layout.
- Keep state as low as possible and derive everything you can. Do not mirror props into state; do not store what you can compute.
- Side effects belong in event handlers first, effects second. Every `useEffect` needs a reason, a cleanup if it subscribes, and correct dependencies.
- Co-locate styles, tests and helpers with the component that uses them.
- TypeScript: no `any` in new code; type props and API responses; prefer unions over booleans for modes (`status: "idle" | "loading" | "error"`).

## Styling

- Use design tokens (CSS variables or the Tailwind theme) for colour, spacing, radius, type and shadows. No magic numbers scattered through files.
- Tailwind: compose with the theme scale; avoid long chains of arbitrary values (`w-[437px]`); extract repeated class groups into a component, not into `@apply` soup.
- Layout with flexbox and grid. Add `min-width: 0` to flex children that hold text so they can shrink. Never let content cause horizontal page scroll.
- Respect light and dark mode if the project has both.

## Performance

- Ship less JavaScript: lazy-load routes and heavy widgets (editors, charts, maps) with dynamic `import()`.
- Avoid wasted renders: stable keys, memoise expensive derived data (`useMemo`) and components that render large lists (`memo`), and select narrow slices from global stores.
- Virtualise lists over a few hundred rows.
- Images: correct size, modern format, `loading="lazy"` below the fold, explicit width and height to prevent layout shift.
- Fonts: preload the one or two you use, `font-display: swap`, subset if possible.
- Debounce input-driven work (search, resize). Batch DOM reads and writes.
- Animate `transform` and `opacity` only.

## Data

- Every request has loading, empty, error and success states in the UI.
- Cancel or ignore stale requests (AbortController, or a request id) so fast typing never shows old results.
- Validate data at the boundary; never trust the shape of an API response.
- Keep secrets out of the client bundle. Anything in front-end code is public.

## Accessibility (not optional)

- Semantic HTML first: `button` for actions, `a` for navigation, `label` for every input, headings in order, `main`/`nav`/`header` landmarks.
- Everything works with the keyboard: visible focus ring, logical tab order, Escape closes overlays, focus returns to the trigger when a modal closes.
- Images have meaningful `alt` (or empty `alt` if decorative). Icon-only buttons have `aria-label`.
- Colour is never the only signal. Contrast at least 4.5:1 for text.
- Respect `prefers-reduced-motion`.

## Forms

- Labels, sensible input types (`email`, `tel`, `number`), autocomplete attributes.
- Validate on blur and on submit, show errors next to the field in plain words, keep what the user typed.
- Disable the submit button only while submitting, and show progress.

## Mobile

- Build mobile layouts on purpose: bottom tab bars or a menu button instead of sidebars, bottom sheets for secondary panels, full-width primary actions in the thumb zone, 44px tap targets, 16px inputs. See the design skill for the patterns.

## Verify, don't assume

Before you say it works:

1. Run the type check, linter and build (`tsc --noEmit`, `npm run lint`, `npm run build` or the project's equivalents). Fix every error you introduced.
2. Start the dev server in the background and open the page with the browser tool. Read the console for errors and warnings.
3. Check responsiveness with the browser tool's `device` action (mobile, tablet, desktop) and take a screenshot of each. Fix sideways overflow and cramped layouts.
4. Click through the main flow you changed, including an error case.
5. Report what you checked and anything you could not verify.
