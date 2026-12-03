# Porting a design to the real stack

The HTML design is the spec. The port must look and behave the same at 375 / 768 / 1440 in light and dark. Order: **tokens → primitives → screen → behaviour → verify.**

## 1. Tokens
`foundation/core.css` §1 is the whole token set. Copy it once into the stack's theme with the same names.

| Stack | Where tokens go |
|---|---|
| Tailwind v4 | Keep `core.css` §1 as a global stylesheet and map: `@theme inline { --color-bg: var(--bg); --color-bg-1: var(--bg-1); --color-fg: var(--fg); --color-fg-3: var(--fg-3); --color-line: var(--line); --color-accent: var(--accent); --radius-md: var(--r-sm); … }` |
| Tailwind v3 | `theme.extend.colors = { bg: 'var(--bg)', fg: 'var(--fg)', … }` |
| CSS Modules / Vue / Svelte / Angular | Import `core.css` globally; components use `var(--…)` and the core classes |
| React Native / Expo | `theme.ts` with the light and dark hex values from §1, `useColorScheme()`; type 13/17pt as in taste.md |
| SwiftUI | Asset-catalog colours per token (any/dark), `Font.system(size: 17)` body, `.listStyle(.insetGrouped)`; the mobile design is already HIG-shaped |
| Flutter | `ThemeData` + `ColorScheme` + a `ThemeExtension` for `bg1`, `fg3`, `line` |
| Jetpack Compose | `MaterialTheme` with a custom `ColorScheme` + `CompositionLocal` for the extra roles |

Dark mode: `:root[data-theme="dark"]` values. Keep the theme switch (`core-theme` in localStorage) or the framework's equivalent.

## 2. Primitives
Build each once, keep the exact sizes:

| core class | React (Radix / Base UI / shadcn) | Native |
|---|---|---|
| `.btn` + `--primary/--accent/--outline/--ghost`, `--xs/--sm/--lg/--xl` | `<Button variant size>` via cva | SwiftUI `ButtonStyle`; Compose `Button` with custom colours |
| `.menu` + `[data-menu]` | DropdownMenu | `Menu` (iOS), `DropdownMenu` (Compose) |
| `dialog.cmdk` | cmdk | Spotlight-style search sheet |
| `.tip` / `[data-tip]` | Tooltip (delay 350ms) | `.help()` / long-press |
| `.seg` | ToggleGroup with a `layoutId` thumb (Motion) | `Picker(.segmented)` |
| `.list-row`, `.status`, `.prio` | a Row component; status/priority as small components | `List` rows |
| `.toast` | Sonner, styled to tokens | native banner |
| `.sidebar` drawer | Sheet/Drawer under 900px | `NavigationSplitView` |
| `.ios-*` | — | the platform's own controls; match sizes |

## 3. Screen
Rebuild the design's layout with the primitives. Keep: container widths, row heights, gaps, type sizes (13px app / 17pt iOS), the inset main panel, hairlines.

## 4. Behaviour
Every `core.js` hook needs an equivalent: theme toggle, drawer, menus (arrows, Esc, click-outside), tooltips, segmented thumb, ⌘K, j/k lists, sheets, toasts. Respect `prefers-reduced-motion`.

## 5. Verify
Run the app, run the checker against the dev URL in light and dark, and compare its screenshots with the design's. Any drift is a bug.
