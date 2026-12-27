# Zetamac Trainer

A Zetamac clone with per-problem analytics and adaptive drills. **Classic** mode uses exactly Zetamac's default settings, so scores are comparable with zetamac.com. On top of that, every problem you answer is logged, your weak spots are found, and drills are generated to target them.

- Vite + React + TypeScript single-page app; static hosting on Vercel
- Offline-first: every attempt is written to IndexedDB (Dexie) first, and there are no network calls during a run
- Optional Supabase sync (magic link or Google sign-in, Postgres with row-level security)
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
The app auto-detects a touch-only device as `mobile` and shows the built-in keypad. You can override this under Input on the first screen, or switch to the phone's own keyboard there. Every log row carries the device, and the dashboard filters by it, because phone and keyboard scores aren't comparable.

---

## Progress

- **Score trend:** each Classic run, with a rolling 10-run average and your personal best. Can be filtered by device.
- **Operation breakdown:** median, p90, error rate, hesitation and execution time for +, −, ×, ÷.
- **Times table:** your average time for every multiplication (or division) from 2 to 12, printed in each cell, with larger numbers grouped as 13–20, 21–50 and 51–100. 7×8 and 8×7 count as the same problem; for ÷, rows are divisors and columns are answers. Darker red is slower, relative to your own median. Select a cell to drill that problem, its division forms and its neighbors for one minute.
- **Addition/subtraction categories:** carry vs no carry, double carry, borrow vs no borrow, both operands > 50, crosses 100, ones digits sum to 10, subtracting from a round number, 1-digit operand.
- **Slowest problems:** specific facts seen at least twice, ranked by average time.
- **Hesitation vs execution:** splits time to first key from typing time, per operation.
- **Projected score:** `120 s ÷ mean time per problem`, averaged over the four operations. It uses capped means rather than medians, because solve times are right-skewed and medians would overestimate your score.
- **Points left on the table:** for each category, how many Classic points you'd gain if its median dropped to your overall median, weighted by how often that category appears in Classic. Exact shares come from enumerating the whole Classic problem space.
- **Strategy hints:** a one-line technique for each weak category. Hints are shown only on the dashboard, never on the play screen.

Filters: device, problems from (all modes or Classic only), and window (last 500 / 2,000 problems or all time).

## How weakness scoring works (Drill)

For each category and each specific fact, the app looks at your last 3,000 attempts, weighted by exponential decay with a half-life of 500 attempts, so recent attempts count more. From these it computes:

- weighted median solve time
- weighted error rate (any wrong-prefix event or backspace)
- effective sample size (the sum of the weights)

Sparse keys are pulled toward their parent: fact → cell (e.g. ×7 with the other factor 13–20) → ×7 → all ×. This stops one slow attempt from dominating. The final score is:

```
weakness = (time estimate ÷ your overall median) × (1 + 2·error rate) ÷ (1 + 2·overall error rate)
```

1.00 means average. Sampling weight is `(weakness − 0.8)²`, so weak areas dominate the draw.

Your brief suggested about 500 attempts. I used a wider window with a 500-attempt half-life instead, because rare cells like ×7 with the other factor 13–20 are only about 0.2% of Classic problems and need more history.

**Graduation:** a category graduates once its estimated median is below your target. You choose the target in the Drill tab:
- your overall median (default)
- 90%, 80% or 70% of it
- a fixed number of milliseconds

Graduated categories are sampled at 15% of their normal weight.

**Spaced repetition:** a fact you miss, or answer slower than 1.5× the target, comes back after 3 problems. If you then get it right, it comes back after 10, then after 30. After that it carries over to your next drill session, and then 1, 3 and 7 days later before retiring. Facts still pending when a session ends are due at the start of the next one.

**Post-drill summary:** shows which categories got at least 5% faster than their pre-drill estimate, which ones are still above target, and which newly graduated.

## Export

- **Export report** (Dashboard) copies a plain-text summary of about 130 lines to the clipboard. It includes your score trend, operation stats, projected score with the categories worth the most points, worst categories, add/sub categories, bucketed heatmaps, the slowest 25 facts, and hesitation stats. Paste it into Claude and ask for a training plan.
- **Data & sync** page:
  - Full JSON backup, plus attempts and sessions as CSV.
  - Import of JSON or CSV. Imports merge by id and never duplicate or overwrite anything.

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
3. **Authentication → URL Configuration**:
   - **Site URL**: your own production address from Vercel → Overview → Domains, e.g. `https://<your-site>.vercel.app`
   - **Redirect URLs**: add `https://<your-site>.vercel.app/**` and `http://localhost:5173/**`. If you want sign-in to work on preview deployments, also add `https://*-<your-vercel-team>.vercel.app/**`.
   - Only list addresses you control: any site on this list can receive your users' sign-ins.
4. **Email magic link** is enabled by default (Authentication → Providers → Email). The built-in email sender is limited to a few emails per hour **for the whole project**, so on a public site with several users, sign-ins will start failing. Fix: Authentication → Emails → **SMTP Settings** → enable custom SMTP (e.g. a free Resend or Brevo account), and raise the limit under Authentication → Rate Limits.
5. **Google sign-in** (optional). The button is already in the app; until this is done it tells people to use the email link.
   1. [Google Auth Platform](https://console.cloud.google.com/auth/overview): create or pick a project, click **Get started**, enter an app name and support email, and choose **External**.
   2. [Audience](https://console.cloud.google.com/auth/audience): click **Publish app**. While it is in "Testing", only listed test users can sign in.
   3. [Clients](https://console.cloud.google.com/auth/clients) → **Create client** → **Web application**. Authorized JavaScript origin: `https://<your-site>.vercel.app`. Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`. Copy the client ID and secret before closing the dialog.
   4. Supabase → Authentication → Sign In / Providers → **Google**: enable it, paste the client ID and secret, save. No redeploy needed.
6. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
7. **Vercel → your project → Settings → Environment Variables**: add both of these for Production, Preview and Development:
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_ANON_KEY` = the anon public key
   - `VITE_CONTACT_EMAIL` = the contact address to show on the Privacy and Terms pages (public; optional)
8. Redeploy: Vercel → Deployments → ⋯ → Redeploy. Vite reads env vars at build time, so a redeploy is required.

The anon key is designed to be public; RLS is what protects your data. Never put the **service_role** key in the app or in any `VITE_` variable.

**How sync works:**
- It runs in the background on page load, about 1.5 s after each run, when the browser comes back online, and when you press **Sync now**.
- Local rows not yet uploaded are upserted (rows never change once written, so duplicates are ignored).
- New rows from other devices are pulled incrementally using an `inserted_at` cursor.
- Anything you recorded before signing in is uploaded the first time you sign in.

**Multiple users / shared devices:** every account's data is private (RLS). The browser cache belongs to one account at a time: signing out uploads what it can, then clears that account's runs from the browser. If a different account signs in on a browser that still holds someone else's runs, that cache is wiped first, so runs are never uploaded to, or shown under, the wrong account. Guest runs (played while signed out) are added to whichever account signs in next.

### 4. PWA
On a phone, open the site and choose **Share → Add to Home Screen** (iOS) or **Install app** (Android/Chrome). On desktop, use the install icon in the address bar.

The service worker caches the whole app, so it loads instantly and works offline. When a new version is deployed, an **update ↻** link appears in the nav bar. The nav is hidden during runs, so an update can never reload the page mid-run.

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
supabase/schema.sql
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

---

## Suggested daily routine (about 15 minutes)

1. **2 Classic runs:** your baseline for the day. Don't stop mid-run.
2. **5-minute Drill:** the adaptive mix and spaced reviews of yesterday's misses.
3. **Optional 2-minute Focus** on the top row of *Points left on the table* (use its **focus →** link).
4. **2 Classic runs** to finish. Compare them with the first two.

Weekly:
- Check the dashboard trend, filtered to your main device.
- Read the hints for the top three categories.
- Paste **Export report** into Claude for a fresh plan.

Once most categories have graduated, lower the graduation target (90% → 80% of median) to keep pushing toward leaderboard speed.
