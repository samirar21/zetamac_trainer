# Design system: Timetable

Every UI change in this repo follows this file. If a change needs a rule that isn't here, add it in the same commit; if it contradicts one, rewrite that rule.

## Idea
A departure board at night: dark navy, light figures, and orange for the thing to act on. Times tables are timetables, so the numbers are the design. The page is quiet and flat; the only loud thing is the times-table heatmap.

## Colour
Dark only (`color-scheme: dark`). Tokens live in `src/ui/styles/tokens.css`; never write a raw colour elsewhere.

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0F1E33` | page background, every other band, fields |
| `--panel` | `#182B47` | the bands in between, menus, dialogs, bordered panels |
| `--strong` | `#21395C` | raised controls: keypad keys, tab highlight, active menu row |
| `--text` | `#F2F5F9` | text, headings, problems, focus ring |
| `--text-2` | `#A9B8CC` | secondary text |
| `--border` | `#7C95B8` | the edge of anything you can operate |
| `--line` | `--border` at 38% | hairlines and panel edges, not bands. Never the only edge of a control |
| `--orange` | `#FF8A3D` | act here, or this is you |
| `--orange-hover` | `#FFA566` | a solid orange button under the pointer |
| `--on-orange` | `#0F1E33` | text on orange and on `--danger` |
| `--data`, `--data-deep` | `#7FB2E5` | other data in charts and bars |
| `--better` | `#6FCF9B` | improvement: a new best, a type that got faster |
| `--danger` | `#FF8080` | destructive actions |

**Orange means "act here" or "this is you"**: the main action, buttons and links under the pointer, the selected tab's underline, and the player's own score, best and average. In the heatmap and the slow lists it marks what to work on. Not icons, borders, errors or decoration. Errors are bold `--text` with words that say what to do. Clearing history is `--danger`, never orange.

Text is at least 4.5:1 and control borders at least 3:1 on every surface; `heatScale.test.ts` checks the tokens. No glows. The only gradient is the soft change between bands; never on buttons, text, panels or data.

## Type
One typeface, **Encode Sans** (variable, self-hosted). It has a width axis, so headings and problems use `font-stretch: 88%` at weight 700 or 500, and text uses normal width at 400. Tabular figures everywhere.

| Token | Desktop | Phone | Use |
|---|---|---|---|
| `--t-note` | 15 | 15 | labels, captions, table heads |
| `--t-body` | 16 | 16 | text, buttons, tables |
| `--t-lead` | 20 | 18 | the sentence under a page title |
| `--t-h3` | 28 | 24 | section headings on Progress and Data; time and score |
| `--t-h2` | 40 | 32 | section headings on the homepage; the headline; Times table |
| `--t-h1` | 56 | 36 | page titles |
| `--t-hook` | up to 116 | 12% of the width | the pinned hook only |
| `--t-statement` | 76 | 34 | the one sentence at the top of Progress |
| `--t-problem` | 112, larger on tall screens | fits the width | the problem |
| `--t-score` | 200 | 148 | the result |

- Nothing under 14px, except the 12px weight-600 column label inside a phone heatmap cell.
- Running text stays under 75 characters (`--measure`).
- Two fallback faces in `fonts.css` match the real font's width and height, so nothing moves while it loads. Re-measure them if the font changes.
- Sentence case. No all-caps, no letter-spaced labels, no italic or coloured word in a headline.

## Space and layout
Spacing: `--s1` 4, `--s2` 8, `--s3` 12, `--s4` 20, `--s5` 32, `--s6` 52, `--s7` 84, `--s8` 136 (phone: `--s7` 68, `--s8` 100). Every margin and gap uses one of these. Space between groups is at least two steps larger than space inside them.

- The game sits on the centre axis. Everything else starts on one left edge (`--gutter`), in a 1120px column.
- Sections are full-width bands, alternating `--bg` and `--panel`. The lighter bands fade in and out of the dark, with no line: over about a quarter of a screen on the homepage, and over 150px (at most a third of the band) on Progress, Leaderboard and Data. The first screen and the page heads of Progress, Leaderboard and Data are `--bg`. Content inside a band keeps the shared left edge. Privacy and Terms are plain text pages without bands.
- Hairlines separate rows of the same list. A panel (menu, dialog, bordered group) always has a 1px border, because the navy shades are close together. No panel inside a panel.
- Corners: cells 2px, controls 4px, dialog 12px. Inner is always smaller than outer. No shadows.
- Works from 320px wide with no sideways scrolling. Touch targets are at least 44 × 44px, except links inside a sentence.

## Name and navigation
- The name is **twelvetens**: one word, always lowercase, also in text. The wordmark sets "twelve" at 700 and "tens" at 400, both `--text`, and is marked `translate="no"`. Page titles are "Progress | twelvetens". Avoid starting a sentence with the name.
- Wide screens have one 64px row: wordmark, then Play, Progress, Leaderboard, Data, then the account. From 700px down it is two rows, 100px together: wordmark and account, then the four pages sharing the width. The full name and full labels fit from 320px, with room for "Update app" and "Sync paused". Don't shorten labels or swap the name for the icon.
- Below 360px the account link gives way while "Update app" is showing.

## The game
- First screen: navigation, the headline, the scoreboard, the operations that will come up, Start round, then one row with the round types and, set apart from them, the Input menu. It fills `100svh`, and everything down to Start fits without scrolling at 1440 × 900 and 375 × 667.
- **Headline:** "A 2-minute mental math test that finds what you’re slow on." at `--t-h2` with the Zetamac line under it on a first visit; one quiet line at `--t-lead` for returning players; gone during a round. It sits in the space kept free above the scoreboard, so on a wide screen a round starts without the scoreboard or the problem moving.
- **Scoreboard:** Seconds, Best, Slowest on, Score; 2 by 2 on phones. Best is orange and belongs to the round Start would play: Classic, these exact Custom settings, or a drill of the same kind and length. Slowest on is the top of the shared ranking and starts its one-minute drill. Either is an en dash when there is nothing to show. During a round only Seconds and Score remain.
- **"Slowest" has one definition** (`src/analytics/slowest.ts`): plain median time, at least 3 correct answers, slower than the player's overall median. Never rank types another way.
- During a round there are only four things: time, score, problem, answer. Phones add the keypad, with a Stop key. Every other layout has a Stop button under the problem wherever there is a touch screen, so a round can always be stopped by touch. Page scroll is locked, and everything returns when the round ends.
- The problem, "=", the answer line, time and score never move. Column widths come from the longest problem the round can produce (`src/ui/shape.ts`), and labels sit above their numbers so a digit more or less shifts nothing.
- Nothing in `.game` animates or reacts to hover. The hot path writes to the DOM directly, not through React.
- The answer is a real `<input inputmode="numeric" autocomplete="off">` that keeps focus. Phones use the built-in keypad by default, so nothing can cover the problem; the phone's own keyboard is an option under Input.
- The round type is always marked in its row. Settings that apply to every type, such as Input, are never tabs in that row.
- Custom plays exactly what its form shows. Anything it couldn't play gets a message under the field, a 3px field border, and a disabled Start until it's fixed (`settingsProblems` in `src/core/settings.ts`). Nothing is corrected silently.
- Keys: Enter starts from the page, from the selected round type, and from a Custom field when the settings are valid. Any other focused button or link keeps its own Enter, so going to Play moves the focus from the link to the page. On the result, Enter drills the slowest problems. R restarts at any point. Esc stops, then goes back to the start.
- Answers are never negative, so there is no minus key.

## The result
In order: score, change from best (after a stopped round: "Score not saved. Your answer times still count."), the three slowest problems, **Drill these**, Play again, Back to start. Add nothing.

## Times table (the signature)
- Average seconds printed in every cell, one decimal. Colour is a second reading of the same number, never the only one.
- Five steps from navy to orange, `--heat-1` `#21395C`, `--heat-2` `#5A4A55` and `--heat-3` `#96603F` with light text, then `--heat-4` `#D67A3A` and `--heat-5` `#FFA566` with navy text. Fast to slow. Steps are 0.8, 1.05, 1.4 and 1.9 times the player's own median for that operation, rounded to 0.1s so number, colour and key always agree.
- Cells with fewer than 3 answers have a dashed outline, and the key says so. Unplayed cells show an en dash inside a fainter one, and can still be selected.
- Every cell is a button that starts a drill. One tab stop; arrow keys move.
- Columns 13–20, 21–50 and 51–100 are grouped, because single problems that large rarely repeat.
- Below 900px each times table becomes its own strip, six cells to a row, so cells stay at least 44px.
- Computed from stored attempts (`src/analytics/timesTable.ts`). It never writes anything.

## Progress and Data
- Progress leads with its statement ("You average 68.0 over your last 10 Classic rounds…") at `--t-statement`, larger than the page title, with the player's numbers in orange.
- Data leads with two large stats, rounds and problems solved, both counted from what is stored.
- The import area is a dashed frame that turns orange while a file is over it.

## Leaderboard
- The page head has the title and one line saying what counts, and beside it a `.box` with the player's own part: sign in, join, or their username with Change username and Leave. On phones the box comes before the list.
- Next band: This week or All time, Keyboard or Phone, both `kit/Tabs`, kept in the address. It opens on This week and on the device in use. Each tab only ever shows its own answer.
- A `.tbl` straight on the band: rank, player, score, date. No medals, avatars or colours for the top places. The player's own row is orange and says "(you)". Below the top 100 it comes after a break that names the ranks left out, if any. Their rank is also in one line above the table, so nobody has to scroll for it.
- Joining says what becomes public before the button. Username errors appear in place of the rule under the field, with a 3px border.
- One quiet line under the list says how to report a username, when someone else is on it. A username the filter refuses gets the same message as a reserved one, and never says which word was found.
- Nothing about it appears on the homepage, during a round or on the result.

## The homepage below the game
- The example times table has a band to itself, at the full content width with large cells.
- **Score scale:** one thick bar in five steps of `--data`, dark to light, with the ranges under it at `--t-h3`. A marker is a pin through the bar. My first score, 23, is `--text`; orange is only the player's own best. Phones turn the bar upright.
- **About:** two columns, "About" and a very large 23 on the left, the owner's text at 24px (22px on phones) on the right, stacked on phones.

## Components
- **Buttons:** always `kit/Button.tsx`. Labels say what happens and stay on one line.
  - `primary`: solid orange, one per screen or section: Start round, Play, and the main step on a result or an error page. Hover shifts it to `--orange-hover`.
  - `secondary`: everything else, including Drill, Copy report, downloads, import, sign-in and the buttons of menus. A `--border` outline; on hover orange sweeps across the whole button from the left and the label turns navy.
  - `danger`: `--danger` outline and text, only for deleting. The same sweep in `--danger`.
  - `choice`: a number that can be on or off, for picking several. On is filled with `--text`.
  - `ReportingButton`: for copy and download. Says "Copied" or "Downloaded" with a check for 2 seconds, or that it failed. All labels share one cell, so the width never changes.
  - The keypad and the heatmap cells are not buttons in this sense: the keypad belongs to the game, and the cells are data.
- **Tabs:** always `kit/Tabs.tsx`: main navigation, round types, tables, drill length, practice. One `--strong` highlight rests behind the selected tab, glides to the tab under the pointer or focus, and glides home. A 2px orange underline marks the selection and slides on click. A hidden bold copy of each label keeps widths fixed.
- **Menus:** always `kit/Menu.tsx`, never a native select. The button behaves like any `secondary` button and stays filled while its list is open. The button is as wide as its longest option. A note under the options says what the choice affects, when that isn't obvious.
- **Links** in text are underlined and turn orange on hover.
- **Tables** (the result screen and the leaderboard): `--border` rule under the head, hairlines between rows, numbers right-aligned. No stripes.
- **Bordered panels:** `.box`, in whichever navy its band isn't, with a 1px edge. Progress, Leaderboard and Data use the full content width.
- **Bar rows** (`kit/BarRows.tsx`): Where you lose points, Slowest problems, Operations, and Addition and subtraction all use them. A large number in `--text`, the name, what it means, and a bar. The first row's bar is orange, the rest blue; Operations splits its bar into thinking and typing instead.
- **Score chart** (`charts/TrendChart.tsx`): rounds are blue dots, best so far is a dashed blue line, the 10-round average is the orange line, and the personal best is one orange point with its score. Score tiers are labelled lines; names never cover data. The readout is a tooltip at the point (score, date, round type, change from the round before) that follows the pointer, a finger or the arrow keys with no delay. Click, tap or Enter opens the round's problems below, with a Drill button.
- **Dialog:** only to confirm something that deletes or signs out. The safe answer has focus.

## States
Every control has hover (`any-hover`), focus (the same change plus a 3px `--text` ring), active and disabled. Every page that reads data has:
- **Loading:** the page's own title and layout, with empty outlines the size of what is coming (`components/PageShell.tsx`). Never a blank page or the word "Loading". Fast numbers don't wait for slow ones.
- **Empty:** what to do next, plus the button that does it.
- **Error:** what happened, whether saved rounds are safe, and the next step.

## Motion
The owner's rules, December 2026. They win over anything older.

**Nothing animates during a round**, and no intro may delay the first Enter or R.

One easing: `--ease`, `cubic-bezier(0.23, 1, 0.32, 1)`. The one exception is the button sweep, `--ease-sweep`, which has to be even enough to be seen crossing. Durations are tokens, with twins in `src/ui/motion.ts` for the parts JavaScript drives:

| Token | ms | Use |
|---|---|---|
| `--d-press` | 100 | button press, scale 0.97 |
| `--d-menu-out` | 120 | menus closing |
| `--d-panel` | 140 | settings panels fading in |
| `--d-color` | 150 | colour on solid buttons, tabs and links |
| `--d-sweep` | 200 | orange crossing an outlined button |
| `--d-fade` | 150 | numbers and lists crossfading |
| `--d-menu` | 200 | menus unrolling downwards from their button, with a fade |
| `--d-tab` | 180 | tab highlight and underline |
| `D.zoom` (JavaScript only) | 420 | the score chart sliding to another range |
| `--d-data` | 300 | charts, bars, heatmap tints and rows moving to new values |

- Animate `transform` and `opacity`, `clip-path` on menus, plus colour on buttons, tabs, links and heatmap cells. The score chart is redrawn frame by frame between data sets. Never `transition: all`.
- Hover effects only under `(any-hover: hover)`: a laptop with a touch screen may call touch its main input and still have a mouse. Touch gets the press. Keyboard focus shows the same change as hover, plus the ring.
- Reduced motion keeps colour changes and fades and drops all movement: buttons fill in place instead of being swept. The hook is fully lit and doesn't pin.
- No glow, bounce, shine, lift, gradient borders, blur, parallax or loops.

**The hook** is the only text tied to the scroll. It pins for one extra screen; words go from 20% to full opacity one after another with a slight overlap, backwards too, and all are lit before it unpins. The first sentence lights in `--text`; the second turns orange as it lights. Native scrolling, fixed line breaks.

**Scenes** play once per visit, as soon as a tenth of them is on screen (`useScene`), so nothing visible waits blank. Each shows what the product does; if a section has nothing to show, it gets no scene.

| Where | What happens |
|---|---|
| "What a score means" | words rise from behind their baseline |
| Timed answer | the clock runs to 3.4s and the digits land |
| Example times table, and the player's own on Progress | cells print from the top left corner |
| Drill row | problems flap over like a departure board |
| Score scale | the bar draws, then the marker runs from my first score to the player's best, counting. With no best yet the marker slides to 23, and reads 23 from its first frame |
| Score chart on Progress | the lines draw from the left |
| Result | digits roll up to the score in under half a second; a new best also gets an orange line swept under it |

**Data changes** (Progress filters). The control shows the new choice at once. The page then follows in the background, straight to the latest choice (`useDeferredValue`). What stays slides, what is new fades in, what left fades out where it stood (`useFlow`). The page never empties, jumps or loses the scroll position (`holdHeight`).

## Copy
- Plain, specific, sentence case. "Start round", not "Get started".
- No em dashes, hype, jokes, or text that explains an obvious control.
- A "round" is one game. "Classic" is the default Zetamac settings; only Classic rounds count toward the best score.
- Sample numbers are always labelled as an example.
- The About text on the homepage is the owner's. Never edit it.

## Never
- Neon on black; cream with serif and terracotta or green; decorative gradients.
- Inter, Roboto, Geist, Space Grotesk, Instrument Serif, or all-monospace.
- Badges above headlines, 01/02/03 markers, stat banners, status dots, emoji icons, arrows on buttons.
- Icon-topped card grids, panels in panels, coloured panel edges, shadows.
- Glows, glass, grain, a generic fade-up on every section.
- Made-up testimonials, user counts or stats.
