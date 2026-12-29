# Handoff

State of the project on December 29, 2026, for whoever picks it up next (a person or an AI session).

- **Live:** https://zetamac-trainer-five.vercel.app, deployed from `main` at `35e0601`.
- **Open work:** none. No open pull requests. 108 tests pass.
- **Merging to `main` deploys to the live site.** Pushing any other branch gives a Vercel preview.

## Read first

| File | What it is |
|---|---|
| `CLAUDE.md` | Short project rules |
| `DESIGN.md` | Source of truth for anything visual. If a change contradicts a rule, rewrite the rule in the same commit |
| `README.md` | How to run it, Vercel and Supabase setup, how "slowest" and drills work |
| `AUDIT.md`, `DIRECTIONS.md` | History only. Don't follow them |

## Owner's rules

- Never delete, migrate or rewrite existing history, and don't change the saved record format.
- Don't change how points are scored or how Classic problems are generated.
- The About text in `src/ui/components/HomeBelow.tsx` is the owner's own words. A test fails if it changes.
- Test with generated data in a separate browser profile, never the owner's real history.
- Show the result and get an OK before deploying.
- Keep the word-by-word hook, the times table and score scale animations, the Progress animations, and the heatmap layout.

## What was just done

[PR 2](https://github.com/samirar21/zetamac_trainer/pull/2) and [PR 3](https://github.com/samirar21/zetamac_trainer/pull/3):

1. **Bugs:** Enter after choosing a mode, silent Custom errors, Input as its own control, `/#how`, a Stop button in every touch layout, stopped-round text, the "23" marker, sections that stayed blank.
2. **Look:** dark navy and orange, one button component, new heatmap colors, softly fading section bands.
3. **Play:** headline, four-part scoreboard, larger example table, segmented score bar, two-column About.
4. **Progress and Data:** large statement, interactive score chart, shared bar rows, large stats, loading layouts.

Storage, sync, import and export code did not change.

## Decisions worth knowing

- **"Slowest" has one definition**, in `src/analytics/slowest.ts`: plain median time, at least 3 correct answers, slower than the player's overall median. The scoreboard, drills and the copied report use it. "Where you lose points" uses the same types, ordered by points. "Slowest problems" lists single problems and needs only 2 answers, because single problems rarely repeat.
- **Best on the scoreboard compares like with like:** the same Custom settings, or the same kind and length of drill. Otherwise it shows a dash.
- **Drill's target time** now only decides which answers are slow enough to repeat. It no longer changes which types come up.
- **Orange means "act here" or "this is you".** One solid orange button per screen. On the result screen that is "Drill these".
- **Gradients are allowed only between section bands.** The owner asked for this after first ruling gradients out.
- **Custom never corrects settings silently.** Anything it can't play as shown gets a message and disables Start.

## Where things are

| To change | Look in |
|---|---|
| Colors, sizes, durations | `src/ui/styles/tokens.css` |
| Buttons, menus, tabs, bar rows | `src/ui/kit/` |
| First screen and scoreboard | `src/ui/components/Ready.tsx`, `Board.tsx`, `src/ui/standing.ts` |
| Homepage below the game | `src/ui/components/HomeBelow.tsx`, `ScoreScale.tsx` |
| Score chart | `src/ui/charts/Scores.tsx`, `TrendChart.tsx`, `trend.ts` |
| Score tiers | `src/ui/tiers.ts` |
| Custom validation | `settingsProblems` in `src/core/settings.ts` |
| What a drill asks | `src/drill/drillSource.ts`, `launch.ts` |
| Section fades | end of `src/ui/styles/shell.css` |
| Loading layouts | `src/ui/components/PageShell.tsx` |

## Testing

```bash
npm test
```

```bash
npm run build
```

Vercel runs both, so a failing test blocks the deploy.

- **Page tests** are in `src/ui/__tests__/`. When waiting for something, use the `until` helper in `play.test.tsx`: an assertion that throws inside React's `act()` discards the update you are waiting for.
- **Browser checks were done by hand** with Playwright and are not in the repo: 375 and 1440px, with 0, 1, 15 and 200 rounds, plus an axe accessibility check. `simulateSessions` in `src/testing/simulate.ts` makes the data. Write it to the `attempts` and `sessions` stores of the `zetamac-trainer` IndexedDB database, with `synced: 0` on each row.
- **To see the sign-in buttons locally**, build with any `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Signing in and syncing a real account were not tested during this work.
- Don't sign in on a preview deployment with a real account: it could sync real rounds.

## Known issues and loose ends

None of these is urgent.

- **Old version after a deploy.** The service worker shows the previous version for about 3 seconds on the first visit, and a tab left open doesn't update until it is reloaded. Having open tabs check for updates would fix the second part (`src/pwa.ts`).
- **"Faster than before" after a drill compares unlike numbers.** `src/drill/summary.ts` compares the drill's plain median with a blended estimate from `src/analytics/weakness.ts`. Comparing two plain medians would be consistent.
- **The "your best" marker counts up as it slides**, so it briefly shows a number that isn't the best. Left alone because only the "23" marker was reported.
- **The score chart shows Classic rounds only.**
- **The link preview image** (`public/og.png`) has the new colors but the older headline "Find the problems you're slow on".
- **Stale documentation.** In `README.md`: the "update ↻" link is now an "Update app" button, and the daily routine still mentions a "focus →" link, "Export report" and graduated categories. In `DESIGN.md`: the `--line` row still says it is used for band edges.
- **Unused code:** `buildVerdict`, `summarizeRun`, `isClassicSettings`, `poolOps` and `categoryOp` are not used by the app.
