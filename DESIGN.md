# Design system: Dial, Neo Kinpaku finish

> **Preview branch `kinpaku-preview`.** Same layouts, motion and banned list as Dial; the colour and type below replace Dial's navy/lume/amber and Archivo/Atkinson. Brand-bearing gold-leaf texture (from the Impeccable system) is not included: it needs real raster assets.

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
| `--bg` | `oklch(7% 0.006 95)` | lacquer: page ground | — |
| `--bg-raised` | `oklch(11% 0.006 95)` | popovers, tooltips | — |
| `--bg-sunken` | `oklch(15% 0.008 95)` | graphite: inputs | — |
| `--graphite-2` | `oklch(27% 0 0)` | selected segment pill | — |
| `--line` / `--line-strong` | `oklch(78% 0 0 / 0.14)` / `0.26` | hairlines, control borders | — |
| `--line-input` | `oklch(55% 0 0)` | text-field edges | 4.3:1 |
| `--line-gold` | `oklch(74% 0.09 82 / 0.6)` | hover border on secondary buttons | — |
| `--text` / `--text-2` / `--text-3` | `oklch(91% 0 0)` / `72%` / `62%` | neutral text tiers | 16.0 / 8.4 / 5.7 : 1 |
| `--gold` | `oklch(84% 0.19 80.46)` | kinpaku: wordmark, primary buttons, active states, **personal bests** (`--best`) | 12.2:1 |
| `--up` | `oklch(70% 0.12 188)` | verdigris: **improvement, faster** (data only) | 8.3:1 |
| `--down` | `oklch(64% 0.16 38)` | vermilion: **losing points, slower, stalls** (data only) | 5.8:1 |
| `--focus` | verdigris, 2px, 4px offset | focus ring | — |

Rules:
- `--up` and `--down` appear **only on data** (numbers, marks, chart series). Gold is the brand: wordmark, primary buttons, active states, and personal bests (a gold medal).
- A signal colour is always paired with a non-colour cue: a sign (`+`/`−`), a label, a dash pattern or a position. Verdigris/vermilion stay apart under red-green colour-vision deficiency (blue-grey vs olive); gold and vermilion can look alike there, so a personal best is always labelled in words.
- The primary button is gold filled with lacquer text.
- No gradients, glows, blurs, glass, coloured shadows, grid-paper or radial backgrounds.

## Typography
Two families, both self-hosted from `@fontsource` (latin subset), so the PWA works offline.

| Role | Family | Settings |
|---|---|---|
| Display and every number | **Alumni Sans** variable (`wght` 100–900) | thin at display sizes (100–300); 400–600 for numbers in tables |
| Text: UI, prose, labels | **Albert Sans** variable (`wght` 100–900) | 400 body, 500 section titles, 600 buttons and bold |

Alumni Sans is condensed and runs small, so numbers in tables use `--t-num` (19px) and heatmap values 24px (large text). Its tabular figures give the decimal point a full figure width ("82 . 3"), so decimals and static numbers use normal figures; tabular figures stay only on whole-number readouts that change in place (the run timer and score). Albert Sans has no tabular figures and never carries numbers that need alignment.

Rules:
- Numbers that change in place (run timer, run score) are tabular; see the note above for decimals.
- Headline numbers are at least 3× their label; the result score is about 15×.
- Weights invert: display numbers are thin (100 for the result score, 200 for headline numbers, 300 for deltas); text is 400, with 600 for buttons and bold.
- Sentence case everywhere. No all-caps, no letter-spaced eyebrows, no monospace.

## Space, shape, layout
- **4px grid.** Tokens `--s-1` (4) through `--s-24` (96). No other spacing values.
- **One radius: `--radius: 2px`** for every corner (buttons, inputs, popovers, keys, heatmap cells). Circles only for data marks (dots). The one derived value: a segment inside a control with 2px padding uses 1px, so the corners stay concentric.
- **One level of container at most.** Sections are separated by hairlines (`--line`) and space, not boxes. A popover is the only floating surface.
- Data pages use a left-aligned editorial grid. At ≥1100px, a 3/9 split puts the section title and one-line note on the left and the content on the right. Below that, it stacks.
- Max content width 1200px; gutters 40px (desktop) / 20px (phone).

## Motion
Decided by how often a surface is seen.

| Surface | Motion |
|---|---|
| The run | **None.** No transitions, no animations, no :hover effects. Problem, input, timer and score change instantly. Number pad keys use an instant `:active` state. Enforced with `animation: none !important; transition: none !important` on `.run`. |
| Start screen, Progress, Data | Content is final on first paint. **No entrances.** Hover raises prominence (fill or underline), never fades text; gated behind `(hover: hover) and (pointer: fine)`. Buttons press to `scale(0.97)` in `--dur-press` and release in `--dur-release` (asymmetric, interruptible transitions). |
| Popovers and info tooltips | Occasional, so they may move: `opacity` + `scale(0.97 → 1)` in `--dur-pop`, with `transform-origin` at the trigger (top-right for Settings, top-left for info icons). They leave instantly. Info tooltips open after 150ms of hover (intent); focus and click open at once. Chart and heatmap readouts follow the pointer with no animation. |
| The result screen | Seen after every run (tens a day), so the sequence ends by 300ms: the score lands from `scale(1.03)` (0–180ms), the deltas rise 4px (60–220ms), the breakdown rises 4px (120–300ms). A personal best is rare and earns more: the lume rule sweeps left to right like a chronograph hand (180–420ms). Enter restarts at any point. |

Tokens: `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`, `--dur-press: 80ms`, `--dur-release: 160ms`, `--dur-hover: 140ms`, `--dur-pop: 150ms`, `--dur-land: 180ms`.
Never: `ease-in` on UI, bounce or elastic easing, `scale(0)` entrances, `transition: all`, animating layout properties, blur, count-up numbers, scroll-triggered reveals, looping or ambient animation.
**Reduced motion is gentler, not zero:** movement is dropped and a short opacity fade remains (150ms on the result screen, 100ms on popovers); the personal-best sweep is removed. Press and hover feedback have no transition.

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
- **Motion:** fade/slide/blur-up entrances on sections, hover animations on every card, bounce or elastic easing, `transition: all`.
- **Data graphics:** decorative charts or sparklines that don't plot real data.
- **Icons:** emoji as icons.
- Swapping any of these for the next most common default (cream + serif + terracotta, near-black + acid green).
