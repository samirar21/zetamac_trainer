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
| `--accent-deep` | `#98200F` | | hover and press of the main button | |

**Red marks two things only: the main action on the screen, and the player's own data** (their score, best, times, average line). Not links, icons, borders, errors or decoration. Errors are bold ink with words that say what to do.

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
- First screen: navigation, time and score, the operations that will come up, Start round, one row of modes, then the player's best score and slowest type at `--t-h3` (or the pitch at `--t-h1` on a first visit) and "How it works". It fills `100svh`.
- During a round there are only four things: time, score, problem, answer. Phones add the keypad, with a Stop key. Page scroll is locked, and everything returns when the round ends.
- The problem, "=", the answer line, time and score never move. Column widths come from the longest problem the round can produce (`src/ui/shape.ts`), and labels sit above their numbers so a digit more or less shifts nothing.
- Nothing in `.game` animates or reacts to hover. The hot path writes to the DOM directly, not through React.
- The answer is a real `<input inputmode="numeric" autocomplete="off">` that keeps focus. Phones use the built-in keypad by default, so nothing can cover the problem; the phone's own keyboard is an option under Input.
- Keys: Enter starts, or drills the slowest problems on the result. R restarts at any point. Esc stops, then goes back to the start.
- Answers are never negative, so there is no minus key.

## The result
In order: score, change from best, the three slowest problems, **Drill these**, Play again, Back to start. Add nothing.

## Times table (the signature)
- Average seconds printed in every cell, one decimal. Colour is a second reading of the same number, never the only one.
- Five tints of red, `--heat-1` (fast) to `--heat-5` (slow). Steps are 0.8, 1.05, 1.4 and 1.9 times the player's own median for that operation, rounded to 0.1s so number, colour and key always agree.
- Unplayed cells are outlined with an en dash, and can still be selected.
- Every cell is a button that starts a drill. One tab stop; arrow keys move.
- Columns 13–20, 21–50 and 51–100 are grouped, because single problems that large rarely repeat.
- Below 900px each times table becomes its own strip, six cells to a row, so cells stay at least 44px.
- Computed from stored attempts (`src/analytics/timesTable.ts`). It never writes anything.

## Components
- **Main button:** red, one per view. **Button:** 1.5px ink outline. **Link:** underlined ink. Labels say what happens and stay on one line.
- **Pick (one of many):** plain words, the chosen one bold and underlined. Used for modes, drill options and heatmap tabs. No pill or box.
- **Tables:** ink rule under the head, hairlines between rows, numbers right-aligned. No stripes.
- **Score chart:** the player's average is the red line, best is dashed ink, rounds are dots. Labels sit at the line ends; the readout is a line of text below.
- **Dialog:** only to confirm something that deletes or signs out. The safe answer has focus.

## States
Every control has hover (pointer devices only), focus (3px ink ring), active and disabled. Every page that reads data has:
- **Loading:** one quiet sentence in the place the answer will appear.
- **Empty:** what to do next, plus the button that does it.
- **Error:** what happened, whether saved rounds are safe, and the next step.

## Motion
Changed by the owner in December 2026: the homepage may be dramatic. **The game stays still.** Nothing in `.game` moves, ever, and no intro may delay the first Enter.

**Homepage scenes** (`src/ui/motion.ts`, `Words.tsx`). Each one shows what the product does; none is decoration. A scene plays once per visit, when it is reached.

| Where | What happens |
|---|---|
| Pitch and section headings | words rise from behind their own baseline, 900ms, 55ms apart |
| The hook | pins to the screen while its words ink in, tied to the scroll position in both directions |
| Timed answer | the clock runs to 3.4s and the digits land |
| Example times table | cells print from the top left corner |
| Drill row | problems flap over like a departure board |
| What a score means | the line draws, then the marker runs from my first score to the player's best, counting. Across on wide screens, down on phones |
| About text | words ink in as they are read, always complete by the end of the page |

**Controls:** settings panels fade in and drop 4px, 140ms. Buttons move 1px when pressed, 80ms.

- `transform` and `opacity` only. One easing, `--ease`: fast start, long landing. No bounce, blur, parallax or loops.
- Not a plain fade-up on everything. If a new section has nothing to show, it gets no scene.
- With reduced motion, everything appears finished and the hook doesn't pin.
- Text is always in the page and readable by screen readers, whatever the scene is doing.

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
