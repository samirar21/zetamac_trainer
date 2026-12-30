# twelvetens

A timed arithmetic trainer based on Zetamac. The name is the round: twelve tens are 120 seconds. **Classic** mode uses exactly Zetamac's default settings, so scores are comparable with zetamac.com. On top of that, every problem you answer is logged, your weak spots are found, and drills are generated to target them.

- Vite + React + TypeScript single-page app; static hosting on Vercel
- Offline-first: every attempt is written to IndexedDB (Dexie) first, and there are no network calls during a run
- Optional Supabase sync (magic link or Google sign-in, Postgres with row-level security)
- Optional public leaderboard for signed-in players who join
- Installable as a PWA and works offline
- Keyboard and numpad on desktop; a large on-screen number pad on phones

---

## Run locally

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # Vitest unit tests
npm run build        # type-check + production build into dist/
npm run preview      # serve the production build (service worker active)
```

Sync is optional. To enable it locally, copy `.env.example` to `.env.local` and fill in your Supabase URL and anon key (see below). `.env.local` is git-ignored.

---

## Modes

| Mode | What it does |
|---|---|
| **Classic** | Zetamac defaults, locked: + with 2–100 + 2–100, − as addition in reverse, × with 2–12 × 2–100, ÷ as multiplication in reverse, 120 s. The operation is uniform at random, then the operands are uniform within their ranges, and the order of the two operands is randomized for + and ×. **Press Enter on the first screen to start.** |
| **Custom** | Your own ranges, operations and duration (30 / 60 / 120 s or a custom length). Logged as `custom` and kept out of the Classic score trend. |
| **Drill** | Adaptive. About 70% of problems are sampled by weakness weight (categories such as "×7 with the other factor 13–20" or "− with borrow", plus specific slow facts). The other 30% are normal Classic problems, so it doesn't turn into rote memorization. Default length is 5 min. |
| **Focus** | You pick one area and drill only that: e.g. ×7 and ×8 with the other factor 13–50; ÷ by chosen divisors; + or − with features such as carry, borrow, crossing 100, or both operands > 50; or your 25 slowest facts. Drill links on Progress and the result screen start a one-minute round like this straight away. |

**During a run:** type the answer and it advances automatically the moment it's correct (there's no Enter key). Backspace or Delete corrects a digit, R restarts, and Esc stops (a restarted or stopped run is kept out of the trends). The numpad works even with NumLock off.
**Result screen:** Enter drills the three slowest problems, R plays the same mode again, and Esc goes back to the start.

### What gets logged (per problem)
Session id, mode, device type, timestamp, operation, operands, answer, `timeToFirstKeyMs` (hesitation), `timeToCorrectMs`, keystrokes, backspaces, **wrong-prefix events**, and whether the problem was finished. A wrong-prefix event is counted each time your typed digits stop being a prefix of the answer, e.g. typing "5" when the answer is 63. The problem left unfinished when time runs out is logged too, with `finished = false`. Session summaries store the score, mode, settings, device and date.

Timing uses `performance.now()`. The play screen writes straight to the DOM; React doesn't re-render per keystroke. Attempts are buffered in memory and written to IndexedDB in batches when the browser is idle.

### Device type
The app auto-detects a touch-only device as `mobile` and shows the built-in keypad. You can override this under Input on the first screen, or switch to the phone's own keyboard there. Every log row carries the device, and Progress filters by it, because phone and keyboard scores aren't comparable.

---

## Progress

- **Summary:** your average over the last 10 Classic rounds and your best, in one sentence at the top.
- **Times table:** your average time for every multiplication (or division) from 2 to 12, printed in each cell, with larger numbers grouped as 13–20, 21–50 and 51–100. 7×8 and 8×7 count as the same problem; for ÷, rows are divisors and columns are answers. Orange is slower, relative to your own median. Select a cell to drill that problem, its reverse forms and its neighbors for one minute.
- **Scores:** each finished Classic round, with a 10-round average, your best so far and the score tiers. With more than 10 rounds you can show the last 10, the last 30 or all of them. Point at a round (or drag a finger, or use the arrow keys) to read it; select it to see its problems and drill the slowest three.
- **Projected score:** the sentence under the chart. It is 120 seconds divided by your average time per problem over the four operations, from your last 600 Classic problems. It uses capped means rather than medians, because solve times are right-skewed and medians would overestimate your score.
- **Where you lose points:** up to six types, with the Classic points you'd gain if each one's median dropped to your overall median, weighted by how often the type comes up in Classic. Exact shares come from enumerating the whole Classic problem space. Each row has a **Drill** button and, for most types, a one-line technique. These hints are shown only here, never on the play screen.
- **Slowest problems:** up to six single problems seen at least twice, by average time.
- **Operations:** median time for +, −, × and ÷, split into thinking (time to the first key) and typing, with the share of problems that had a mistake.
- **Addition and subtraction:** median time by type, against your overall median: with and without a carry, two carries, with and without borrowing, both numbers over 50, crossing 100, ones that make 10, one-digit numbers, and subtracting from a round number.

Filters: **Played with** (keyboard, phone or both), **Problems** (last 500, last 2,000 or all) and **Rounds** (all rounds or Classic only). **Copy report** is in the same row.

## What "slowest" means

One ranking (`src/analytics/slowest.ts`) decides what you're slowest on. The scoreboard, drills and the copied report all use it:

- plain median time to a correct answer, over your last 2,000 problems on this device (on all your devices until this one has enough to rank; the report uses the last 3,000)
- only types with at least 3 correct answers
- only types slower than your overall median

Mistakes have no extra penalty, because the time spent fixing them is already counted. **Where you lose points** on Progress uses the same types but orders them by points: how slow a type is times how often it comes up. **Slowest problems** lists single problems, such as 7 × 8, by average time once they have come up twice.

In a drill, 70% of problems are weak ones: mostly drawn from these types (the slower, the more often), and a quarter from single problems known to be slow. The rest are Classic. Until there is anything to rank, a drill is plain Classic.

**Target time:** your overall median by default, or 90%, 80% or 70% of it, or a fixed number of milliseconds. It decides which answers are slow enough to repeat, not which types come up.

**Spaced repetition:** a fact you miss, or answer slower than 1.5× the target (1.2 s at the least), comes back after 3 problems. If you then get it right, it comes back after 10, then after 30. After that it carries over to your next drill session, and then 1, 3 and 7 days later before retiring. Facts still pending when a session ends are due at the start of the next one.

**After a drill:** the result shows the drill's median time, the target, and up to two types that got faster. A type is named when its median in the drill is at least 5% below its median before the drill, with at least 3 correct answers on both sides.

## Export

- **Copy report** (Progress) copies a plain-text summary to the clipboard, for the device chosen under **Played with**. It includes your score trend, operation stats, projected score with the types worth the most points, slowest types, addition and subtraction types, times tables with grouped numbers, the 25 slowest problems, and thinking against typing time. Paste it into Claude and ask for a training plan.
- **Data** page:
  - Full backup as JSON, plus problems and rounds as CSV.
  - Import of a JSON or CSV file you downloaded here. Rounds and problems you already have are kept as they are and never duplicated.

---

## Deployment

### 1. GitHub
The repo is `samirar21/zetamac_trainer`. Vercel deploys production from `main`, and every push to `main` redeploys automatically.

### 2. Vercel
1. Go to <https://vercel.com/new>, choose **Import Git Repository**, and pick `zetamac_trainer`. Vercel needs access to that repo on GitHub.
2. The framework preset is detected as **Vite**. `vercel.json` already sets the build command (`npm test && npm run build`, so a failing test blocks the deploy), the output directory `dist`, SPA rewrites, and cache headers.
3. Click **Deploy**. The site works immediately in local-only mode.

### 3. Supabase (cloud sync, optional)
1. Create a project at <https://supabase.com/dashboard> (free tier). Pick a region near you and save the database password somewhere safe; the app doesn't need it.
2. **SQL Editor → New query**: paste all of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. It creates the `sessions` and `attempts` tables, the indexes, and row-level-security policies so each signed-in user can read and write only their own rows. Signed-out (anonymous) requests get nothing. It's safe to re-run.
3. **Leaderboard** (optional): once `schema.sql` has run, open another new query, paste all of [`supabase/leaderboard.sql`](supabase/leaderboard.sql) and click **Run**. It needs the tables from step 2, and sign-in has to work, because only signed-in players can join. It doesn't change any saved rounds, and it's safe to re-run. The end of the file has short commands for hiding a player or replacing a rude name.

   Usernames are checked against a word list, also when they are disguised (`sh1t`, `f_u_c_k`). The list is the `name_words` table in Supabase's Table Editor. To block a word, add it with the rule `anywhere` or `whole`; to stop blocking one, set its rule to `allow`. New joins follow the change at once. Running `leaderboard.sql` again also gives players who already have a blocked name a neutral one, and keeps your changes to the list.
4. **Authentication → URL Configuration**:
   - **Site URL**: your own production address from Vercel → Overview → Domains, e.g. `https://<your-site>.vercel.app`
   - **Redirect URLs**: add `https://<your-site>.vercel.app/**` and `http://localhost:5173/**`. If you want sign-in to work on preview deployments, also add `https://*-<your-vercel-team>.vercel.app/**`.
   - Only list addresses you control: any site on this list can receive your users' sign-ins.
5. **Email magic link** is enabled by default (Authentication → Providers → Email). The built-in email sender is limited to a few emails per hour **for the whole project**, so on a public site with several users, sign-ins will start failing. Fix: Authentication → Emails → **SMTP Settings** → enable custom SMTP (e.g. a free Resend or Brevo account), and raise the limit under Authentication → Rate Limits.
6. **Google sign-in** (optional). The button is already in the app; until this is done it tells people to use the email link.
   1. [Google Auth Platform](https://console.cloud.google.com/auth/overview): create or pick a project, click **Get started**, enter an app name and support email, and choose **External**.
   2. [Audience](https://console.cloud.google.com/auth/audience): click **Publish app**. While it is in "Testing", only listed test users can sign in.
   3. [Clients](https://console.cloud.google.com/auth/clients) → **Create client** → **Web application**. Authorized JavaScript origin: `https://<your-site>.vercel.app`. Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`. Copy the client ID and secret before closing the dialog.
   4. Supabase → Authentication → Sign In / Providers → **Google**: enable it, paste the client ID and secret, save. No redeploy needed.
7. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
8. **Vercel → your project → Settings → Environment Variables**: add these for Production, Preview and Development:
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_ANON_KEY` = the anon public key
   - `VITE_CONTACT_EMAIL` = the contact address to show on the Privacy and Terms pages (public; optional)
   - `VITE_SITE_URL` = the site's public address, used in link previews and for search engines (optional; the default is `https://twelvetens.com`)
9. Redeploy: Vercel → Deployments → ⋯ → Redeploy. Vite reads env vars at build time, so a redeploy is required.

The anon key is designed to be public; RLS is what protects your data. Never put the **service_role** key in the app or in any `VITE_` variable.

**How sync works:**
- It runs in the background on page load, about 1.5 s after each run, when the browser comes back online, and when you press **Sync now**.
- Local rows not yet uploaded are upserted (rows never change once written, so duplicates are ignored). If an imported round already belongs to another account, this account uploads its own copy under a new id.
- New rows from other devices are pulled incrementally using an `inserted_at` cursor.
- Anything you recorded before signing in is uploaded the first time you sign in.

**Multiple users / shared devices:** every account's data is private (RLS), apart from the username and scores of players who join the leaderboard. The browser cache belongs to one account at a time: signing out uploads what it can, then clears that account's runs from the browser. If a different account signs in on a browser that still holds someone else's runs, that cache is wiped first, so runs are never uploaded to, or shown under, the wrong account. Guest runs (played while signed out) are added to whichever account signs in next.

### 4. PWA
On a phone, open the site and choose **Share → Add to Home Screen** (iOS) or **Install app** (Android/Chrome). On desktop, use the install icon in the address bar.

The service worker caches the whole app, so it loads instantly and works offline.

An open tab looks for a new version when you come back to it, when the connection returns, and every hour, but at most once every 10 minutes and never during a round. A new version is applied:
- just after the page loads, if you haven't pressed anything yet
- when you move to another page
- while the tab is in the background, unless it shows a result or a form you have used
- when you press **Update app**, the button that appears in the navigation

It never reloads the page during a round or an import.

### 5. Changing the address
**Rounds don't move to a new address by themselves.** The browser stores them separately for each address, so anyone who isn't signed in starts from zero on the new one. Before switching, open the old address in each browser you play in and do one of these:
- Sign in, and wait until the navigation says "Synced" and the Data page shows nothing left to upload. Then sign in on the new address **with the same email**. This moves rounds, but not settings or the problems waiting to come back in a drill.
- Download the JSON backup on the Data page, then import it on the new address. This also moves the waiting problems. If you have an account, sign in with the same email there too.

Then:
1. Buy the domain.
2. **Vercel → your project → Settings → Domains**: add it, and set the DNS records Vercel shows you.
3. **Vercel → Settings → Environment Variables**: set `VITE_SITE_URL` to the new address, e.g. `https://example.com`. If Vercel redirects between `www` and the plain domain, use the one people end up on, here and in the next steps. Then redeploy.
4. **Supabase → Authentication → URL Configuration**: change **Site URL** to the new address and add `https://example.com/**` to **Redirect URLs**. Keep the old entry for now.
5. **Google sign-in**: add the new address to the client's **Authorized JavaScript origins**. The redirect URI stays the same.

**Don't redirect the old address.** A browser that has been there before keeps opening the saved copy of the app and can never update it again, and a new browser can't reach the old address at all. Leave it working, so people can still sign in or download their rounds. Apps installed from the old address also stay on it, so install again from the new one.

---

## Project structure

```
src/
  core/        Pure domain logic, no DOM: types, generator (Zetamac ranges), input tracking & wrong-prefix
               detection, GameEngine state machine, category tagging, device detection
  logging/     Dexie schema, batched AttemptLogger, queries
  analytics/   stats, weakness scoring, dashboard aggregations, Classic distribution enumeration,
               projection, text report, strategy hints
  drill/       spaced-repetition queue, weakness/focus problem sources, post-drill summary, review persistence
  sync/        Supabase client (lazy-loaded), row mapping, push/pull sync, scheduler + status
  io/          JSON/CSV export & import
  ui/          React pages/components; charts are hand-rolled SVG/HTML (no chart library)
  testing/     synthetic player used by tests
  pwa.ts       service worker registration
  updates.ts   when to look for a new version and when to reload into it
supabase/
  schema.sql       tables and row-level security for sync
  leaderboard.sql  the public leaderboard
```

Tests (`npm test`) cover:
- generator ranges, op uniformity and operand-order randomization
- reverse-operation correctness
- wrong-prefix detection
- the engine's timing and logging
- category tagging and fact keys
- weakness scoring (decay, shrinkage, error penalty, graduation)
- spaced repetition, drill targeting and focus pools
- dashboard math, including that the projection lands within 15% of the simulated player's actual scores
- CSV and Supabase row round-trips
- looking for a new version, and when the page may reload

---

## Suggested daily routine (about 15 minutes)

1. **2 Classic runs:** your baseline for the day. Don't stop mid-run.
2. **5-minute Drill:** the adaptive mix and spaced reviews of yesterday's misses.
3. **Optional 1-minute drill** of the top row under **Where you lose points** on Progress (use its **Drill** button).
4. **2 Classic runs** to finish. Compare them with the first two.

Weekly:
- Check your scores on Progress, filtered to your main device.
- Read the hints for the top three types under **Where you lose points**.
- Use **Copy report** and paste it into Claude for a fresh plan.

When drills start to feel easy, set a faster **Target time** under Drill (90%, then 80% of your median). More of your answers then count as slow and come back.
