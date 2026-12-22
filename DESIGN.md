# Design system: Dial

Every UI change in this repo follows this file. If a change needs something this file doesn't cover, add the rule here in the same commit.

## Concept
A chronograph for mental arithmetic. The product has two personalities:

- **The run** is a silent precision instrument. Only the problem and the input exist. Nothing moves except digits.
- **The debrief** (result, Progress, Data, first impression) is an expensive performance report. The numbers are the hero; everything else is quiet.

Boldness is spent in one place: **numbers**. Chrome is quiet, alignment is precise, colour is meaning.

## Colour
Dark theme only, built on tokens so a light theme can be added by redefining `:root` values. The background is a midnight dial navy, not neutral black.

| Token | Value | Use | Contrast on `--bg` |
|---|---|---|---|
| `--bg` | `#0a1120` | page background, dial face | — |
| `--bg-raised` | `#0f1829` | popovers, tooltips, selected segment, focus wells | — |
| `--bg-sunken` | `#070c18` | number pad keys, inputs | — |
| `--line` | `#1d2a42` | hairline rules, table rows, chart grid | — |
| `--line-strong` | `#2b3b5a` | control borders, axis | — |
| `--line-input` | `#5a6a87` | text-field edges (must be identifiable) | 3.5:1 |
| `--text` | `#e9eef6` | primary text and numbers | 16.2:1 |
| `--text-2` | `#9aa7bd` | secondary text, labels | 7.8:1 |
| `--text-3` | `#7f8ca3` | tertiary text, axis labels, captions | 5.6:1 |
| `--up` | `#86c8ff` | **improvement and personal bests only** ("blue lume") | 10.5:1 |
| `--down` | `#ffb35c` | **losing points, stalls, slower only** ("radium amber") | 10.6:1 |
| `--focus` | `#e9eef6` | focus ring | — |

Rules:
- `--up` and `--down` appear **only on data** (numbers, marks, chart series). Never on buttons, borders, backgrounds or decoration.
- A signal colour is always paired with a non-colour cue: a sign (`+`/`−`), a label, a dash pattern or a position. Blue/amber is safe for protan, deutan and tritan vision; the second cue covers monochrome.
- The primary button is `--text` filled with `--bg` text. There is no brand-blue button.
- No gradients, glows, blurs, glass, coloured shadows, grid-paper or radial backgrounds.

## Typography
Two families, both self-hosted from `@fontsource` (latin subset), so the PWA works offline.

| Role | Family | Settings |
|---|---|---|
| Display: scores, numbers, headings, problem text | **Archivo** variable (`wght` 100–900, `wdth` 62–125) | `font-variant-numeric: tabular-nums` always |
| Text: UI, prose, labels | **Atkinson Hyperlegible Next** variable (`wght` 200–800) | designed so 0/O, 1/l/I and 6/8/9 never get confused |

Scale (px; line heights on the 4px grid):

| Token | Size / line | Family, width, weight | Use |
|---|---|---|---|
| `--t-hero` | clamp(128, 15vw, 224) / 0.82 | Archivo 125%, 800, −0.03em | result score |
| `--t-run` | clamp(48, 8.5vw, 104) / 1 | Archivo 100%, 500 | the problem during a run |
| `--t-d1` | 64 / 64 | Archivo 125%, 800, −0.02em | Progress headline number |
| `--t-d2` | 40 / 44 | Archivo 112%, 700 | deltas next to the score |
| `--t-h1` | 32 / 36 | Archivo 100%, 800, −0.02em | page titles |
| `--t-h2` | 17 / 24 | Archivo 100%, 700 | section titles |
| `--t-lead` | 17 / 28 | Atkinson 400 | the verdict line, intro sentence |
| `--t-body` | 15 / 24 | Atkinson 400 | body text, table cells |
| `--t-small` | 13 / 20 | Atkinson 400 | labels, notes, buttons in toolbars |
| `--t-micro` | 12 / 16 | Atkinson 400 | axis labels, captions |

Rules:
- Every number that changes (timer, score, table cells, heatmap values, axis labels) is tabular.
- Headline numbers are at least 3× their label; the result score is about 15×.
- Weights are extremes: 800 for display numbers, 400 for text. 700 only for `--t-h2`, `--t-d2` and buttons.
- Sentence case everywhere. No all-caps, no letter-spaced eyebrows, no monospace.

## Space, shape, layout
- **4px grid.** Tokens `--s-1` (4) through `--s-24` (96). No other spacing values.
- **One radius: `--radius: 4px`** for every corner (buttons, inputs, popovers, keys, heatmap cells). Circles only for data marks (dots). The one derived value: a segment inside a control with 2px padding uses 2px, so the corners stay concentric.
- **One level of container at most.** Sections are separated by hairlines (`--line`) and space, not boxes. A popover is the only floating surface.
- Data pages use a left-aligned editorial grid. At ≥1100px, a 3/9 split puts the section title and one-line note on the left and the content on the right. Below that, it stacks.
- Max content width 1200px; gutters 40px (desktop) / 20px (phone).

## Motion
Decided by how often a surface is seen.

| Surface | Motion |
|---|---|
| The run | **None.** No transitions, no animations, no :hover effects. Problem, input, timer and score change instantly, and nothing moves while you type: the row aligns on a text baseline that never changes (the answer box always holds a zero-width space). Number pad keys use an instant `:active` state. Enforced with `animation: none !important; transition: none !important` on `.game`. |
| Start screen, Progress, Data | Basic motion, added at the owner's request (Dec 2026), all in `styles/motion.css` and run once on mount: pages and mode panels rise 6px and fade in (180–220ms); Progress and Data sections stagger in by 50ms steps (capped at 280ms); the nav indicator slides to the current page (260ms, transform only); status messages rise in (160ms). Hover raises prominence (fill or underline), never fades text; gated behind `(hover: hover) and (pointer: fine)`. Buttons press to `scale(0.97)` in `--dur-press` and release in `--dur-release` (asymmetric, interruptible transitions). |
| Charts and first impression | The trend chart draws left to right in time order (`clip-path`, 520ms), then the projection and labels fade in; it redraws when the device filter changes. The result dial's ticks appear at their angle, sweeping the run like a chronograph hand (140–570ms). On a first visit the sample problem types its answer once (no loop). |
| Popovers and info tooltips | Occasional, so they may move: `opacity` + `scale(0.97 → 1)` in `--dur-pop`, with `transform-origin` at the trigger (top-right for Settings, top-left for info icons). They leave instantly. Info tooltips open after 150ms of hover (intent); focus and click open at once. Chart and heatmap readouts follow the pointer with no animation. |
| The result screen | Seen after every run (tens a day), so the sequence ends by 300ms: the score lands from `scale(1.03)` (0–180ms), the deltas rise 4px (60–220ms), the breakdown rises 4px (120–300ms). A personal best is rare and earns more: the lume rule sweeps left to right like a chronograph hand (180–420ms). Enter restarts at any point. |

Tokens: `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`, `--dur-press: 80ms`, `--dur-release: 160ms`, `--dur-hover: 140ms`, `--dur-pop: 150ms`, `--dur-land: 180ms`.
Never: `ease-in` on UI, bounce or elastic easing, `scale(0)` entrances, `transition: all`, animating layout properties, blur, count-up numbers, scroll-triggered reveals, looping or ambient animation.
**Reduced motion is gentler, not zero:** movement is dropped and a short opacity fade remains (150ms on the result screen, 100ms on popovers, 120ms on pages and sections); sweeps, draws, the sliding indicator and the typing sample are removed (the sample shows its answer at once). Press and hover feedback have no transition.

## Charts
- Gridlines and axes: `--line`, 1px. Axis labels `--t-micro`, `--text-3`, tabular.
- Series: raw points `--text-3` dots; the main series (10-run average) `--text`, 2px; personal best `--up`, 1.5px, dashed 4/3; projection `--text`, dotted 2/4, ending in a hollow ring.
- Label series directly at their right end. Use a legend only when there are more than three series.
- Every chart has a text alternative (`role="img"` + `aria-label` with the key numbers) and keyboard-accessible values: focus the chart, then use the arrow keys.
- Tooltips: `--bg-raised`, 1px `--line-strong` border, radius 4, `--t-small`, tabular. They follow focus as well as hover.
- No sparkline or gauge unless it plots data that isn't shown anywhere else on the screen.

### Heatmaps
- The diverging scale is centred on the player's overall median and computed in OKLCH: faster → `--up` hue, slower → `--down` hue, at median → a neutral. Lightness rises with distance from the median, so the scale reads in greyscale too.
- Clamp at 0.6× / 1.67× the median (log-symmetric).
- **No data:** a hatched cell with a `--line` hairline border. **Too little data (n < 2):** the same hatch with a dot. Neither may look like "at median".
- Cell text uses whichever ink (`--bg` or `--text`) contrasts more with the fill, and is set at 19px bold so it counts as large text: every cell reaches at least 3:1 (tested).
- A legend with numeric ends ("0.9s faster", "2.6s slower") and the centre value.
- Every cell is focusable (roving tabindex) and shows its tooltip on focus.

## Components
- **Buttons.** Primary: solid `--text` with `--bg` text, 700, radius 4. Secondary: transparent with a 1px `--line-strong` border. Tertiary: text link with a `--line-strong` underline. Keyboard hints (`Enter`, `Esc`) are plain text at 60% opacity, hidden on touch devices. No arrows or emoji.
- **Segmented control.** 1px `--line-strong` border. The selected segment is `--bg-raised` with `--text`; the others are `--text-2`. No sliding pill.
- **Text fields** use `--line-input` for their edge (3:1 against the page). Button and segment borders can stay `--line-strong` because their text labels identify them.
- **Tables.** Header `--t-micro` `--text-3`, sentence case. Rows are separated by `--line` hairlines. Numbers are right-aligned and tabular. No zebra striping, no hover fills.
- **Info tooltip.** A small "i" glyph button (SVG) next to a section title holds the methodology text. Open on hover/focus, close on Esc.
- **Popover** (settings): `--bg-raised`, 1px `--line-strong` border, radius 4, shadow `0 8px 24px rgb(0 0 0 / 0.4)`, which is the only shadow in the system.
- **Footer.** Two `--t-small` `--text-3` text links (Privacy, Terms), aligned to the page grid, no rule above. Hidden during a run.
- **Long text** (Privacy, Terms): the 3/9 section grid, body in `--text-2` at 66ch, links in `--text` with a `--line-input` underline.
- **Empty states.** Show the real layout with dimmed sample marks and say what unlocks it and when ("2 more Classic runs to unlock your projection"), plus a Start Classic action. Never show placeholder dashes.

## Copy
- Sentence case. Plain and specific. At most one short line under a heading; methodology goes in the info tooltip.
- No middle-dot meta strings, no "telemetry", no exclamation marks.
- Pluralise correctly ("1 run", "2 runs").
- Units directly after numbers: `1.42s`, `+1.9`.

## Banned
These are defaults, not choices:
- **Fonts:** Inter, Roboto, Arial, `system-ui` as the brand face, Space Grotesk, and monospace as a "technical" costume.
- **Visual effects:** gradient text, purple/blue/cyan glows, grid-pattern backgrounds, glassmorphism, glowing buttons.
- **Labels and decoration:** tracked-out all-caps eyebrow labels, decorative status dots, middle-dot meta strings, arrows on buttons.
- **Section numbering** (unless the content really is a sequence).
- **Containers:** cards everywhere, cards inside cards, rows of identical equal-size KPI cards.
- **Motion:** blur-up entrances, entrances that replay on every update or scroll, hover animations on every card, bounce or elastic easing, `transition: all`, any animation in the run.
- **Data graphics:** decorative charts or sparklines that don't plot real data.
- **Icons:** emoji as icons.
- Swapping any of these for the next most common default (cream + serif + terracotta, near-black + acid green).
