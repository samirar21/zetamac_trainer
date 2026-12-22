# Visual & UX audit (Phase 0)

Branch `redesign`, from `main` at `6e9cecc`. Nothing in `src/` was changed for this audit.

**Method**
- Ran the dev server and seeded it through the app's own JSON import with a dev-only dataset generated outside the repo by the existing synthetic player (`src/testing/simulate.ts`):
  - 40 desktop Classic runs trending 56 → 87 (PB 92)
  - 6 phone runs
  - 5 drill/focus sessions
  - 3,672 problems in total
- No production data was touched.
- Screenshotted every route at 1440×900 and 390×844 (touch emulation), 2× scale:
  - start (first visit and returning)
  - Custom, Drill and Focus tabs
  - a run in progress
  - the finished-run result
  - the early-exit result
  - dashboard (empty, first paint, settled, full page)
  - data (empty and populated)
- Measured animation counts, time-to-visible, contrast and computed styles in the browser.
- The Playwright MCP server was registered earlier in this session, but its tools only load in a new session, so I drove the same Playwright install directly.

---

## Headline findings

1. **Two products glued together.** Play, Run and Result use `system-ui`, `#0e0f11`, flat `#17191c` boxes and a stock `#338ced` button. Dashboard and Data use a separate "console" kit with its own font stack, colours (`--d-*`), radii and motion. Moving between Play and Dashboard changes typeface, background colour (`#0e0f11` → `#07090d`), button style and corner radius.
2. **The console kit is a checklist of generated-UI tells:**
   - gradient H1 text
   - tracked mono-caps eyebrows with a glowing, pinging status dot
   - numbered section markers `01`–`09`
   - glass cards with luminous top edges
   - a grid-paper background plus blue/purple radial glows
   - a glowing gradient button
   - blur-up entrances on everything
3. **The dashboard performs instead of informing.** It starts 633 animations at first paint, and the KPI row isn't fully legible until about 1.0 s. Everything below the first chart is `opacity: 0` until an IntersectionObserver fires, so a full-page screenshot or print of the dashboard is blank below the trend chart.
4. **The result screen, the moment that matters most, is a heading and two buttons:** "Score: 14", "Best: 92 · Avg (last 10): 74.1 · Classic runs on desktop: 41". This run's per-problem log already exists in memory (`result.attempts`) and is not used.
5. **No first impression.** A new visitor lands on a "Classic" tab, a boxed paragraph of rules, a raw `Device: desktop (auto-detected) · [auto ▾]` select, and a pill-shaped "sign in to save runs" button.
6. **Good/bad is green vs red everywhere:**
   - KPI delta chips
   - `vs median` column
   - weak-spot scores
   - status text
   - goal line

   This is unreadable for the ~8% of men with red-green colour blindness.
7. **Contrast failures:**
   - White on the primary blue: **3.43:1**. It fails AA for the 17px button label.
   - `--d-text-3` (#5d6778) on cards: **3.17–3.49:1**. Used for every card note, table header and hint.
   - The run hint at 60% opacity: **3.23:1**.
8. **Twelve distinct corner radii** on one page: 2, 5, 7, 8, 9, 10, 14, 18, 999 and 50%, plus two half-pill variants.

---

## 1. Cross-cutting (system level)

| Problem | Where | Why it reads as generated |
|---|---|---|
| Two token sets: `--bg/--surface/--accent/--good/--bad` and `--d-bg/--d-panel/--d-blue/--d-cyan/--d-good/--d-bad`, plus hard-coded colours in TSX (`sparkColor="#e76624"`, `"#3ccf55"`) | `src/ui/styles.css:1-18`, `src/ui/console/console.css:20-36`, `DashboardPage.tsx:173,193` | Each surface was styled in isolation. Nothing is derived from a shared system. |
| Brand face is `system-ui` on Play; **Inter** for UI on Dashboard and Data; **JetBrains Mono** for labels and numbers | `styles.css:17`, `console.css:2-17,35-36,71` | Inter + JetBrains Mono is the default pairing of AI-generated dashboards. Here, mono signals "technical", not alignment. |
| Fonts load only with the dashboard chunk, so Play never gets them | `console.css:1` | The same number (a score) is set in three different faces across the app. |
| Gradient text on the H1 ("Performance", "Data & sync", "No runs recorded yet") | `console.css:82-86` | A textbook tell. It lowers contrast and adds nothing. |
| Eyebrows: 11px JetBrains Mono, `letter-spacing: .18em`, uppercase, with a glowing dot that pings forever ("TRAINING TELEMETRY · ALL DEVICES", "STORAGE · CLOUD SYNC AVAILABLE", "AWAITING DATA") | `console.css:74-81`, `kit.tsx` `Header`, `console.css:296-301` | Decorative "live system" theatre. Nothing is live: the dot is green whenever data exists. |
| Middle-dot meta strings: "2,000 problems analysed · 46 Classic runs · updated 12:15 AM". With small data it reads "1 problems analysed · 0 Classic runs" (no pluralisation) | `DashboardPage.tsx:124`, `DrillSetup`, the Drill summary on the end screen | Filler metadata. "updated 12:15 AM" is the page-load time, not a data time. |
| Numbered section markers `01`–`09` on dashboard cards and `01`–`03` on Data | `DashboardPage.tsx:114-115,197-353`, `DataPage.tsx:95-155`, `.card-idx` `console.css:143` | The sections aren't a sequence. Numbering implies an order that isn't there. |
| Card soup: 13 cards on the dashboard, 14 elements with `backdrop-filter: blur()`, 18px radius, gradient fill, 24px drop shadow, and a "luminous" top edge. Cards nest further inside (hint cards, action tiles, the controls bar) | `console.css:127-140,90-96,257-259,359-370` | Every section gets the same container, so nothing has priority. Glassmorphism over a flat background blurs nothing. |
| Grid-paper background and three radial glows (blue, purple, cyan) | `console.css:46-66` | A stock "dev tool landing page" backdrop. |
| Glowing gradient primary button `.btn-glow`, glowing sliding pill in segmented controls, glowing inline bars, glow filter on the trend line and gauge | `console.css:106-123,197-198,213`, `Gauge.tsx:21-29`, `TrendChart.tsx:63` | Glow as default emphasis. When everything glows, nothing is emphasised. |
| Arrows on buttons and links: "Start Classic →", "FOCUS →", "update ↻", "→" in delta chips | `DashboardPage.tsx:81,417`, `App.tsx`, `kit.tsx` `Delta` | A filler affordance. |
| Motion: `rise` (blur 4px + translateY + fade) on every block, staggered with per-row delays; table rows fade up; heatmap cells pop in diagonally; bars grow; charts "scan" in; KPI numbers count up from 0 | `console.css:283-372`, `kit.tsx` `useCountUp`, `Card` | 633 animations at first paint. Count-up means the hero numbers are wrong for most of the first second. Content isn't readable on first paint, which the brief rules out. |
| Scroll reveal pauses all animations inside cards until they're in view | `kit.tsx` `useReveal`, `console.css:288` | Below-the-fold content is invisible until scrolled. Full-page captures, print and find-in-page see an empty page. |
| Twelve corner radii | computed on `/dashboard` | No shared shape language. |
| Colour pair for good/bad is green `#3ccf55` / `#0aac23` vs red `#eb6263` | `styles.css:11-14`, `console.css:31-32,167-168,193-194` | Fails for deuteranopia and protanopia. Meaning depends on hue alone (no sign or shape). |
| Contrast: `--d-text-3` notes and table headers 3.2–3.5:1; white on `#338ced` 3.43:1 | `console.css` `.card-note`, `.dtable th`, `.hint-meta`; `styles.css:60` | Low-contrast "subtle" text is a generated default. It fails WCAG AA. |
| `transition` lists on every button, card and row; hover border changes on every card | `console.css:357-371` | "Every element reacts" without purpose. |

---

## 2. Surface by surface

### 2.1 Start screen (`/`)
Screenshots: `d-01-start-first-visit`, `d-02-start-returning`, `d-02b-tab-*`, `m-01…`

- **First visit and returning visit are identical.** There is no wordmark moment, no sentence explaining what this is, and no hint of the analytics that make it different from zetamac.com. `PlayPage.tsx:115-175`.
- **Mode tabs look like tabs and buttons at once.** They're bordered, the active one is filled, and they're followed by a bordered panel that repeats the tab name as an H2 ("Classic", "Focus", "Adaptive drill"). `styles.css:84-88`, `PlayPage.tsx:117-123,127`.
- **The Classic rules paragraph is 2 lines at 1440 and 4 at 390.** This is the most-repeated screen in the app, and it re-explains Zetamac every time. `PlayPage.tsx:129`.
- **Primary button problems:** "Start Classic" is a stock blue (`#338ced`) with white text at 3.43:1. The keyboard hint is a bordered `<kbd>` inside the button, and it also shows on phones, where there's no Enter key. `styles.css:59,67`.
- **The device selector is raw, permanent chrome.** It's a `<select>` under every tab: "Device: **desktop** (auto-detected) · [auto ▾]". `PlayPage.tsx:162-175`.
- **Drill and Focus panels are dense forms of pill chips.** The pills are 999px-radius, so they're a different shape from the panel and inputs. There are inline selects, and a 3-line methodology paragraph ("70% of problems target … then next session.") that belongs in an info tooltip. `DrillSetup.tsx`.
- **The nav wraps on phones.** "Data & sync" and the sign-in pill drop to a second row (`m-01`). That's 88px of chrome above the content on every page. `styles.css:72-77`.
- **The sign-in control looks like a status badge.** It's a bordered pill on the far right ("sign in to save runs"). `SyncBadge.tsx`, `styles.css:80`.

### 2.2 The run
Screenshots: `d-03-run`, `m-03-run`

This surface is already close to right: zero animations during a run (measured), direct DOM writes, and no network.

- The problem is set in `system-ui` at weight 500, with `tabular-nums`. It is fine but anonymous, and it's the most-seen piece of type in the app.
- **The row re-centres on every new problem.** Problem text, "=" and answer box sit in one centred flex row, so when "7 + 8" changes to "100 + 99", the "=" and the answer field jump sideways. `styles.css:116-125`.
- **Top-bar labels are full sentences.** "Seconds left: 109" and "Score: 9" are set in 18px `--text-2` (the same information Zetamac shows, which is fine). The "CLASSIC" mode label is tracked caps, and there's a full-width rule under the bar. `GameScreen.tsx:61,67,174-178`, `styles.css:107-113`.
- **The bottom hint is hard to read and never goes away.** "Type the answer — it advances automatically. Esc to quit." is set at 60% opacity (3.23:1) and stays for the whole run.
- **Phone numpad:**
  - Keys are about 68×68px at 390 wide, which is OK.
  - The press state `#2c3138` is very close to the resting `#1f2226`. It's instant, which is good, but nearly invisible.
  - `C` and `⌫` are muted glyphs.
  - Safe-area padding exists.

### 2.3 Result (debrief) and early exit
Screenshots: `d-04-debrief`, `d-05-early-exit`, `m-04…`, `m-05…`

- **The layout is centred text, a stat line and two buttons.** "Score: 14" is 64px system-ui. The stats line is plain text with no hierarchy, and nothing indicates whether the run was good. `EndScreen.tsx:71-98`.
- **A personal best is just a green word.** It shows as "New personal best!" in `--good-text`, a green-only state. `EndScreen.tsx:78`.
- **Most of the space is unused.** On desktop, 70% of the viewport below the buttons is empty, although the full per-problem log of this run is in `result.attempts`. That's enough for a rhythm strip, per-op lines, the slowest problems and a verdict, with no new analytics.
- **Early exit is the same screen with a grey sentence** ("Run ended early (Esc) — not counted in score trends."). The score is shown at the same size as a counted run.
- **The phone layout repeats the desktop problems.** The stat line wraps onto two lines (`m-04`), and the "Enter" / "Esc" keycaps show on a phone.
- The drill summary block (drill/focus only) is a bordered panel with an uppercase `h4` and bullet lists.

### 2.4 Dashboard (`/dashboard`)
Screenshots: `d-06a` (first paint), `d-06b` (700 ms), `d-06c` (settled), `d-07` (empty), `d-08` (full), `m-06…`, `m-08…`

**Information architecture**
- **The hero is four equal KPI cards.** Projected score (a gauge), PB, 10-run average and median solve. The trend chart, which answers "am I improving?", is second. `DashboardPage.tsx:147-195`.
- **The gauge and sparklines are decoration.**
  - The gauge duplicates the projected number.
  - The "10-run average" sparkline actually plots raw run scores.
  - The "median solve" sparkline plots *inverted* block medians, so up means faster. That's correct but unlabelled. `DashboardPage.tsx:181-193,384-393`.
- **"Points left on the table", the most actionable section, is fourth.** It sits below two half-width cards (operation breakdown and hesitation vs execution).
- **Several sections overlap:**
  - "Weak spots & techniques" (9 cards) restates "Points left on the table", using a different metric (weakness ×) and a different colour (red stripe).
  - The slowest-25 table restates both at fact level.
- **The device filter defaults to "All".** That mixes phone and keyboard runs: the low dots under the trend in `d-08` are the phone runs, and the chart's own note warns that they "aren't comparable".
- **"Export report" doesn't export.** It copies a text report to the clipboard, and confirms in a monospace green toast.

**Visual**
- All the system-level tells above apply here: gradient title, eyebrow, glass cards, glows, the `01`–`09` markers and mono-caps table headers.
- Operation symbols sit in tinted rounded squares, "chips as icons" (`.op-sym`, `.split-label`).
- **"Points" show false precision**, two decimals: "+1.06", "+0.21".
- **The hesitation vs execution labels are a squeezed mono string** ("0.71s + 0.43s · 62% hes.").
- **Heatmaps:**
  - The scale is blue ↔ grey ↔ red. That's colour-blind-safer than green/red, but it's interpolated in sRGB, so it isn't perceptually even: the blue end reads lighter than the red end.
  - The neutral midpoint `#30353f` is almost the same as an empty cell, so "at your median" and "no data" look alike.
  - The legend is a 180px gradient bar with a glow.
  - Tooltips are native `title` attributes: no keyboard access, and a delay on hover.
  - The 2–12 × 2–20 fact grids are mostly empty with realistic data (every fact needs a sample), so half of each grid is ghost cells.
- **Empty state (`d-07`):**
  - The heading block is offset to the left of the centred button, because `.dash-head` is a space-between flex row inside a `text-align: center` wrapper.
  - The copy promises nothing specific.
  - The button is a glow button with an arrow.
- **On a phone (`m-06…`):**
  - The filter bar becomes a glass card of three wrapped rows.
  - The KPI cards stack as four 172px-tall boxes.
  - The trend chart has `min-width: 600px` and scrolls sideways inside its card.

### 2.5 Data & sync (`/data`)
Screenshots: `d-09-data-empty`, `d-10-data-populated`, `m-09/10…`

- **Four KPI cards for status:**
  - Three hold counts ("51", "3,672", "3,723"), each followed by a sentence explaining it.
  - "Pending upload" (3,723) is larger than "Problems logged" (3,672) because it adds sessions to problems, which is confusing.
  - The "Cloud status" card puts the words "Signed out" in the 22px mono KPI style.
- **The rest is three numbered cards** (01–03), action tiles with mono `JSON`/`CSV` badges, a dashed drop zone, and a red-tinted danger card with a red luminous edge.
- **The eyebrow "STORAGE · CLOUD SYNC AVAILABLE" uses an amber dot, which reads as a warning.** The amber is only signalling "signed out".
- **The import toast is green monospace text** ("✓ Imported 51 sessions and 3,672 problems").

### 2.6 Chrome, metadata
- `index.html` has one `<title>` ("Zetamac Trainer") for every route, a generic meta description and `theme-color` `#0e0f11`, which doesn't match the dashboard's `#07090d`.
- There's no Open Graph or Twitter image.
- The brand is "**zetamac**trainer" in bold system-ui with a muted second word and no mark. The favicon is a separate blue square, unrelated to the UI.
- The nav uses filled hover pills; `.sync-badge` is a bordered pill; the "update ↻" text button uses an arrow glyph.

---

## 3. Device auto-detect

`src/core/device.ts` already uses media queries, not touch-point counts. It picks mobile when `(pointer: coarse)` matches and `(any-pointer: fine)` doesn't. I probed three configurations:

| Browser config | `pointer: coarse` | `any-pointer: fine` | `any-hover: hover` | Result |
|---|---|---|---|---|
| 1440×900, mouse | false | true | true | desktop ✓ |
| 1440×900 with touch emulation | **true** | **false** | **false** | **mobile** |
| 390×844 phone | true | false | false | mobile ✓ |

I could only reproduce "desktop shows the numpad" when the browser reports **no fine pointer and no hover at all**. Automated or emulated browsers do this (a 1440px window with touch emulation on). A real laptop, including a touchscreen one, reports `any-pointer: fine` and `any-hover: hover`, and is already classified as desktop. In that failing configuration every signal the brief suggests is also false, so switching to `(pointer: fine)` / `(any-hover: hover)` would not change the outcome by itself. See the conflicts below for what I'd do instead.

---

## 4. Worth keeping
- The run's architecture: direct DOM writes, `tabular-nums` and zero animations, all measured.
- The `!important` animation kill-switch on run and menu surfaces (`styles.css:23`). It becomes a rule in DESIGN.md.
- The analytics and their copy-able technique hints (`hints.ts`), which are genuinely useful content.
- Focus links into a preset Focus mode. These become the "Drill this" actions.
- Lazy dashboard and data chunks. The Play bundle doesn't pay for charts.

## 5. Baseline numbers, before and after (Phase 4)
| Metric | Before | After the redesign |
|---|---|---|
| Play bundle (`index-*.js`) | 363 kB / 115 kB gzip | 384 kB / 121 kB gzip (result screen, dial, settings) |
| Progress chunk JS + CSS | 29.4 kB + 19.1 kB | 24.3 kB + 7.1 kB |
| Animations on Progress at first paint | 633 | 0 at launch; 10 after the requested motion layer (opacity, transform, clip-path; all done by 660 ms) |
| Content fully visible on Progress | ~1.0 s after data loads | on first paint after data loads |
| Animations during a run / network requests during a run | 0 / 0 | 0 / 0 |
| Keypress → screen latency during a run (median, p95) | 1.5 ms, 3.5 ms (live site) | 1.6 ms, 3.7 ms |
| Result screen orchestration | none | 300 ms total (420 ms on a personal best); 150 ms opacity-only fade with reduced motion; Enter restarts mid-reveal |
| Distinct radii | 12 | 1 (4px), plus 2px for nested segments |
| Elements with `backdrop-filter` | 14 | 0 |
| Lowest text contrast in use | 3.17:1 | 5.2:1 (heatmap values: large text, ≥3:1, tested) |
| Font families in use | 3 (system-ui, Inter, JetBrains Mono) | 2 (Archivo, Atkinson Hyperlegible Next) |

## 6. Where the brief and the product pull in different directions
I'm flagging these instead of silently picking one.

1. **Device detect.** The suggested media queries don't change the failing case (see §3).
   - **Proposal:**
     - Keep the media-query check.
     - Add a second signal: the first time a physical digit key is pressed while the numpad layout is showing, remember "keyboard" for *future* runs.
     - Never switch the current run, because that would be a layout shift mid-run.
     - Keep the manual override.
   - This touches when a preference is saved, not game mechanics, but I want your OK.
2. **"Timer and score show the same information Zetamac shows."** Zetamac shows "Seconds left: 109" and "Score: 9". I'll keep the information but set it as label + number ("109" with a small "sec" label) rather than a sentence. If you want the literal Zetamac wording, say so.
3. **The verdict line ("÷7 and ×8 (13–20) are costing you about 4 points").** The existing projection gives per-category points for the *whole history*, not for one run. One run (about 60 problems) is too few to rank categories reliably. **Proposal:** the verdict on the result screen comes from your recent history (the same projection the dashboard uses), and only cites this run where this run's data agrees. It is never computed from one run alone.
4. **"Filters: device".** The default should be the device you're on, not "All", because phone and keyboard scores aren't comparable. That changes a default, not the analytics.
5. **The full 2–12 × 2–20 fact grids** are mostly empty for months of real use. **Proposal:** keep them, behind an "every fact" toggle, with the bucketed map as the default view, so the default view is mostly real data.
