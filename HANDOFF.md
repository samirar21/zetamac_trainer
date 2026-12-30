# Handoff

State of the project on December 30, 2026, for whoever picks it up next (a person or an AI session).

- **Name:** twelvetens, always lowercase and one word. It used to be called Zetamac trainer; the GitHub repo and the Vercel project still are.
- **Live:** https://twelvetens.com, deployed from `main`. The domain is at GoDaddy and points to Vercel. The old address, https://zetamac-trainer-five.vercel.app, stays working and must not redirect: rounds of people who aren't signed in are stored there (see "Changing the address" in `README.md`).
- **Leaderboard:** live since December 30, 2026. `supabase/leaderboard.sql` has been run in Supabase; run it again after changing it. The owner has signed in, joined and seen their score there.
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

1. **Renamed to twelvetens:** wordmark, icon ("12" over "10"), titles, link preview, installed app name, legal pages.
2. **Leaderboard:** its page, joining with a username, and the database functions behind it.
3. **Updates reach open tabs**, without ever reloading during a round, a result or an import (`src/updates.ts`).
4. **Bugs:** "Faster than before" after a drill now compares two plain medians. The browser's Back button during a round no longer leaves a page without navigation.
5. **Cleanup:** unused code and stale docs.

## Decisions worth knowing

- **"Slowest" has one definition**, in `src/analytics/slowest.ts`: plain median time, at least 3 correct answers, slower than the player's overall median. The scoreboard, drills and the copied report use it. "Where you lose points" uses the same types, ordered by points. "Slowest problems" lists single problems and needs only 2 answers, because single problems rarely repeat.
- **Best on the scoreboard compares like with like:** the same Custom settings, or the same kind and length of drill. Otherwise it shows a dash.
- **Drill's target time** now only decides which answers are slow enough to repeat. It no longer changes which types come up.
- **Orange means "act here" or "this is you".** One solid orange button per screen. On the result screen that is "Drill these".
- **Gradients are allowed only between section bands.** The owner asked for this after first ruling gradients out.
- **The leaderboard is opt-in.** One row per player, their best Classic round, this week (the last 7 days) and all time, with separate lists for keyboard and phone. Only the username, score, date and device type are public. The owner chose all of this.
- **The database decides what counts.** `post_rounds` checks a round's stored problems before its score is listed, and must never reject an honest round. It can't stop someone who fakes a whole believable round; the owner can hide a player (the end of `leaderboard.sql` shows how).
- **Rounds imported into a second account become its own copy.** Ids are unique across all accounts, so `push` in `src/sync/sync.ts` gives such rows a new id (`ownId`) and never touches the other account's.
- **Usernames are filtered in the database** (`username_blocked` and the `name_words` table in `supabase/leaderboard.sql`), because a check on the page can be bypassed. The filter prefers to let innocent words and real names through ("class", "Dickson", "Harshit"). It was tested on a 272,000-word dictionary and 8,000 first names.
- **Names that must not change:** the IndexedDB database `zetamac-trainer`, the `zt.` storage keys and the backup's `app` field. Renaming them would lose people's data.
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
| Leaderboard | `src/ui/pages/LeaderboardPage.tsx`, `src/sync/leaderboard.ts`, `supabase/leaderboard.sql` |
| When an open tab updates | `src/updates.ts` |
| Site address | `VITE_SITE_URL` |
| Contact address | `src/ui/contact.ts` (the site's own mailbox, never the owner's personal one) |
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

- **The "your best" marker counts up as it slides**, so it briefly shows a number that isn't the best. Left alone because only the "23" marker was reported.
- **The score chart shows Classic rounds only.**
- **A sync can start inside a round** when someone restarts within 1.5 seconds of finishing one (`requestSync('run')` in `src/sync/scheduler.ts`).
- **Possibly unused code:** `reviewCount`, `sameProblem` and `isWrongPrefix` are not used by the app.
