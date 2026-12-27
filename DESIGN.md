# Design system: Timetable

Every UI change in this repo follows this file. If a change needs a rule that isn't here, add it in the same commit.

## Idea
A printed railway timetable: tinted paper, one dark ink, and one red overprint. Times tables are timetables, so the numbers are the design. The page is quiet and flat; the only loud thing is the times-table heatmap on Progress.

If a screen starts to look like a white page with rounded cards and a blue button, it has left the system.

## Colour
Light only. Every neutral is the same blue-grey hue. Tokens live in `src/ui/styles/tokens.css`; never write a raw colour elsewhere.

| Token | Value | Name | Use | On paper |
|---|---|---|---|---|
| `--paper` | `#DCE7EC` | Paper | every page background | |
| `--panel` | `#EDF3F5` | Panel | fields, keypad keys, dialog, text on red | |
| `--rule` | `#A3B8C4` | Rule | hairlines between rows, empty cells. Never text | 1.6:1 |
| `--ink-2` | `#435868` | Second ink | secondary text, field borders | 5.9:1 |
| `--ink` | `#13293A` | Ink | text, headings, secondary buttons, focus ring | 11.9:1 |
| `--accent` | `#BE2A1B` | Signal red | see below | 4.7:1 |
| `--accent-deep` | `#98200F` | | anything that deletes | 6.6:1 |

**At rest, red marks the player's own data** (their score, best, times, average line) and, on touch screens, the main action. Also, by the owner's rule: the hover fill of buttons, the hover colour of links, and the underline of the selected tab. Not icons, borders, errors or decoration at rest. Errors are bold ink with words that say what to do.

Text is always at least 4.5:1. `heatScale.test.ts` checks the tokens.

## Type
One typeface, **Encode Sans** (variable, self-hosted). It has a width axis, so headings and problems use `font-stretch: 88%` at weight 700 or 500, and text uses normal width at 400. Tabular figures everywhere.

| Token | Desktop | Phone | Use |
|---|---|---|---|
| `--t-note` | 15 | 15 | labels, captions, table heads |
| `--t-body` | 16 | 16 | text, buttons, tables |
| `--t-lead` | 20 | 18 | the sentence under a page title |
| `--t-h3` | 28 | 24 | section headings on Progress and Data; time and score |
| `--t-h2` | 40 | 32 | section headings on the homepage; Times table |
| `--t-h1` | 56 | 36 | page titles, the first-visit pitch |
| `--t-hook` | up to 116 | 12% of the width | the pinned hook only |
| `--t-problem` | 112, larger on tall screens | fits the width | the problem |
| `--t-score` | 200 | 148 | the result |

- Nothing under 14px, except the 12px weight-600 column label inside a phone heatmap cell.
- Running text stays under 75 characters (`--measure`).
- Two fallback faces in `fonts.css` match the real font's width and height, so nothing moves while it loads. Re-measure them if the font changes.
- Sentence case. No all-caps, no letter-spaced labels, no italic or coloured word in a headline.

## Space and layout
Spacing: `--s1` 4, `--s2` 8, `--s3` 12, `--s4` 20, `--s5` 32, `--s6` 52, `--s7` 84, `--s8` 136 (phone: `--s7` 68, `--s8` 100). Every margin and gap uses one of these. Space between groups is at least two steps larger than space inside them.

- The game sits on the centre axis. Everything else starts on one left edge (`--gutter`), in a 1120px column.
- Group with space and type. Hairlines separate rows of the same list. There are no cards; a panel exists only for something that floats (the dialog).
- Corners: cells 2px, controls 4px, dialog 12px. Inner is always smaller than outer. No shadows.
- Works from 320px wide with no sideways scrolling. Touch targets are at least 44 × 44px, except links inside a sentence.

## The game
- First screen: navigation, time and score, the operations that will come up, Start round, one row with the round types and, set apart from them, the Input menu, then the player's best score and slowest type at `--t-h3` (or the pitch at `--t-h1` on a first visit) and "How it works". It fills `100svh`.
- During a round there are only four things: time, score, problem, answer. Phones add the keypad, with a Stop key. Every other layout has a Stop button under the problem wherever there is a touch screen, so a round can always be stopped by touch. Page scroll is locked, and everything returns when the round ends.
- The problem, "=", the answer line, time and score never move. Column widths come from the longest problem the round can produce (`src/ui/shape.ts`), and labels sit above their numbers so a digit more or less shifts nothing.
- Nothing in `.game` animates or reacts to hover. The hot path writes to the DOM directly, not through React.
- The answer is a real `<input inputmode="numeric" autocomplete="off">` that keeps focus. Phones use the built-in keypad by default, so nothing can cover the problem; the phone's own keyboard is an option under Input.
- The round type is always marked in its row. Settings that apply to every type, such as Input, are never tabs in that row.
- Custom plays exactly what its form shows. Anything it couldn't play gets a message under the field, a 3px field border, and a disabled Start until it's fixed (`settingsProblems` in `src/core/settings.ts`). Nothing is corrected silently.
- Keys: Enter starts from the page, from the selected round type, and from a Custom field when the settings are valid. Any other focused button or link keeps its own Enter. On the result, Enter drills the slowest problems. R restarts at any point. Esc stops, then goes back to the start.
- Answers are never negative, so there is no minus key.

## The result
In order: score, change from best (after a stopped round: "Score not saved. Your answer times still count."), the three slowest problems, **Drill these**, Play again, Back to start. Add nothing.

## Times table (the signature)
- Average seconds printed in every cell, one decimal. Colour is a second reading of the same number, never the only one.
- Five tints of red, `--heat-1` (fast) to `--heat-5` (slow). Steps are 0.8, 1.05, 1.4 and 1.9 times the player's own median for that operation, rounded to 0.1s so number, colour and key always agree.
- Unplayed cells are outlined with an en dash, and can still be selected.
- Every cell is a button that starts a drill. One tab stop; arrow keys move.
- Columns 13–20, 21–50 and 51–100 are grouped, because single problems that large rarely repeat.
- Below 900px each times table becomes its own strip, six cells to a row, so cells stay at least 44px.
- Computed from stored attempts (`src/analytics/timesTable.ts`). It never writes anything.

## Components
- **Buttons:** always `kit/Button.tsx`. Labels say what happens and stay on one line.
  - `primary`: the main action, and every button that opens a page or starts a round. Taller, with a 2.5px ink outline; hover fills it red like `secondary`. On touch screens, where nothing hovers, it is solid red at rest.
  - `secondary`: ink outline. Hover fills the whole button red with `--panel` text and icon.
  - `danger`: deep red outline and text, only for deleting. Hover fills `--accent-deep`.
  - `choice`: a number that can be on or off, for picking several.
  - `ReportingButton`: for copy and download. Says "Copied" or "Downloaded" with a check for 2 seconds, or that it failed. All labels share one cell, so the width never changes.
  - The keypad and the heatmap cells are not buttons in this sense: the keypad belongs to the game, and the cells are data.
- **Tabs:** always `kit/Tabs.tsx`: main navigation, round types, tables, drill length, practice. One soft `--panel` highlight rests behind the selected tab, glides to the tab under the pointer or focus, and glides home. A 2px red underline marks the selection and slides on click. A hidden bold copy of each label keeps widths fixed.
- **Menus:** always `kit/Menu.tsx`, never a native select. The button is as wide as its longest option. A note under the options says what the choice affects, when that isn't obvious.
- **Links** in text are underlined and turn red on hover.
- **Tables:** ink rule under the head, hairlines between rows, numbers right-aligned. No stripes.
- **Score chart:** the player's average is the red line, best is dashed ink, rounds are dots. Labels sit at the line ends; the readout is a line of text below.
- **Dialog:** only to confirm something that deletes or signs out. The safe answer has focus.

## States
Every control has hover (pointer devices only), focus (3px ink ring), active and disabled. Every page that reads data has:
- **Loading:** one quiet sentence in the place the answer will appear.
- **Empty:** what to do next, plus the button that does it.
- **Error:** what happened, whether saved rounds are safe, and the next step.

## Motion
The owner's rules, December 2026. They win over anything older.

**Nothing animates during a round**, and no intro may delay the first Enter or R.

One easing: `--ease`, `cubic-bezier(0.23, 1, 0.32, 1)`. Durations are tokens, with twins in `src/ui/motion.ts` for the parts JavaScript drives:

| Token | ms | Use |
|---|---|---|
| `--d-press` | 100 | button press, scale 0.97 |
| `--d-menu-out` | 100 | menus closing |
| `--d-panel` | 140 | settings panels fading in |
| `--d-color` | 150 | colour on buttons, tabs and links |
| `--d-fade` | 150 | numbers and lists crossfading |
| `--d-menu` | 160 | menus opening, scale 0.97 to 1 and fade |
| `--d-tab` | 180 | tab highlight and underline |
| `--d-data` | 300 | charts, bars, heatmap tints and rows moving to new values |

- Animate `transform` and `opacity`, plus colour on buttons, tabs, links and heatmap cells. The score chart is redrawn frame by frame between data sets. Never `transition: all`.
- Hover effects only under `(hover: hover) and (pointer: fine)`. Touch gets the press. Keyboard focus shows the same change as hover, plus the ring.
- Reduced motion keeps colour changes and fades and drops all movement. The hook is fully lit and doesn't pin.
- No glow, bounce, shine sweep, lift, gradient borders, blur, parallax or loops.

**The hook** is the only text tied to the scroll. It pins for one extra screen; words go from 20% to full opacity one after another with a slight overlap, backwards too, and all are lit before it unpins. Native scrolling, fixed line breaks.

**Scenes** play once per visit, as soon as a tenth of them is on screen (`useScene`), so nothing visible waits blank. Each shows what the product does; if a section has nothing to show, it gets no scene.

| Where | What happens |
|---|---|
| Pitch, "What a score means" | words rise from behind their baseline |
| Timed answer | the clock runs to 3.4s and the digits land |
| Example times table, and the player's own on Progress | cells print from the top left corner |
| Drill row | problems flap over like a departure board |
| Score scale | the line draws, then the marker runs from my first score to the player's best, counting. With no best yet the marker slides to 23, and reads 23 from its first frame |
| Score chart on Progress | the lines draw from the left |
| Result | digits roll up to the score in under half a second; a new best also gets a red line swept under it |

**Data changes** (Progress filters). The control shows the new choice at once. The page then follows in the background, straight to the latest choice (`useDeferredValue`). What stays slides, what is new fades in, what left fades out where it stood (`useFlow`). The page never empties, jumps or loses the scroll position (`holdHeight`).

## Copy
- Plain, specific, sentence case. "Start round", not "Get started".
- No em dashes, hype, jokes, or text that explains an obvious control.
- A "round" is one game. "Classic" is the default Zetamac settings; only Classic rounds count toward the best score.
- Sample numbers are always labelled as an example.
- The About text on the homepage is the owner's. Never edit it.

## Never
- Near-black with one bright accent; cream with serif and terracotta or green; purple or blue gradients.
- Inter, Roboto, Geist, Space Grotesk, Instrument Serif, or all-monospace.
- Badges above headlines, 01/02/03 markers, stat banners, status dots, emoji icons, arrows on buttons.
- Icon-topped card grids, cards in cards, coloured card edges, one radius and shadow on everything.
- Glows, glass, grain, a generic fade-up on every section.
- Made-up testimonials, user counts or stats.
