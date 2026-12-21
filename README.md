# Lipath

Lipath is a daily browser puzzle game where you trace 4-house orthogonal paths across a 3x3 neighborhood, changing one visual house feature per step. The app runs in the browser with React 19, TypeScript, and Vite, using deterministic daily seeds and local storage instead of a backend.

Play online at [lipath.bygab.dev](https://lipath.bygab.dev/).

## How the puzzle works

Each puzzle places 9 distinct houses from a 27-house catalog ([src/engine/catalog.ts](src/engine/catalog.ts)) onto a 3x3 grid numbered 1 to 9 in reading order. Every house combines one value from each of three features:

- Wall: Red, Blue, Gold
- Roof: Pitched, Flat, Dome
- Window: Round, Twin, Wide

A valid submission connects 4 distinct, cardinally adjacent houses (up, down, left, or right) where each step changes 1 feature. Across the 3 steps, Wall, Roof, and Window must each change once in any order. Reversing a found path matches its canonical direction in [src/engine/solver.ts](src/engine/solver.ts), so duplicates display `Already found` without adding a mistake.

## Daily modes and generation

Each calendar day in `Asia/Manila` (PHT, UTC+8) generates two blocks deterministically via FNV-1a and Mulberry32 ([src/engine/prng.ts](src/engine/prng.ts), [src/engine/generator.ts](src/engine/generator.ts)). While a tab stays open, [src/App.tsx](src/App.tsx) checks for the PHT midnight rollover every 30 seconds and on window focus.

| Mode | Valid paths | Path count | Completion rule | Dead-end trap |
| --- | --- | --- | --- | --- |
| Easy | 2-4 (max 2 per endpoint pair) | Shown (`found/total`) | Auto-clears on last path | Optional |
| Expert | 4-6 (max 2 per endpoint pair), or 0 (5% chance) | Hidden | Manual via `Clear` | Required unextendable 3-house chain |

> [!NOTE]
> Pressing `Clear` in Expert while valid paths remain records a mistake and displays `Paths remaining`. Daily progress saves under `lipath:daily:v3:<YYYY-MM-DD>` in `localStorage` ([src/state/storage.ts](src/state/storage.ts)). Completing both blocks unlocks a spoiler-free share summary ([src/state/share.ts](src/state/share.ts)) without path counts or timers.

## Controls

Easy checks each step as you play and marks the features already changed. Only submitting an invalid path counts as a mistake.

Tap or drag across 4 adjacent houses, then press `Check path`. Dragging backward onto the previous house unselects the last step, and tapping an earlier house trims the selection to that lot.

Desktop keyboard shortcuts work whenever no modal dialog is open ([src/App.tsx](src/App.tsx)):

| Key | Action |
| --- | --- |
| `1`-`9` | Select or toggle lots in reading order |
| `Enter` | Submit a 4-house selection |
| `Backspace` | Remove the last selected lot |
| `Escape` | Clear the active selection or path preview |

## Local development

Install dependencies with Node.js and npm, then start the development server:

```bash
npm install
npm run dev
```

Available scripts from [package.json](package.json):

| Command | Action |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check with `tsc -b` and build the production bundle |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the Vitest suite once (`vitest run`) |
| `npm run test:watch` | Run Vitest in watch mode |

## Project structure

The codebase splits puzzle rules, browser state, and UI components under `src/`:

| Path | Responsibility |
| --- | --- |
| `src/engine/` | House catalog, seeded PRNG and PHT date helpers, block generator, path solver, and Vitest specs |
| `src/state/` | `localStorage` persistence (`storage.ts`) and spoiler-free share formatter (`share.ts`) |
| `src/components/` | Interactive 3x3 board, SVG house illustrations, and dialogs for rules, found paths, and sharing |
| `src/styles/` | Design tokens and layout stylesheets |
| `src/App.tsx` | Daily rollover polling, input handling, keyboard shortcuts, and mode switching |
