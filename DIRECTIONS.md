# Three directions (Phase 1)

All three share the same structure decisions, which come straight from the brief:

| Decision | Applies to |
|---|---|
| Dark only, with a real hue in the background | everything |
| The score is the hero; one verdict per screen | result, Progress |
| Signal colours appear only on data: one for "improvement / PB", one for "losing points", always paired with a sign (+/−) | everything |
| No containers on the data pages, only hairlines and spacing | Progress, Data |
| Primary button: the text colour as a solid fill, with background-coloured text (16:1 contrast); everything else is a hairline button | everything |
| Same layout and copy across directions; only the system and the signature element change | so you compare systems, not layouts |

The previews use real fonts, real seed data (a run of 87, 8.4 above the 10-run average, 5 below the PB of 92), and my proposed copy. The rendered previews are attached in chat. All text and signal colours below pass WCAG AA (the lowest is 4.97:1).

Copy proposals that apply to every direction: rename "Dashboard" to **Progress** and "Data & sync" to **Data**, and make the sign-in pill a plain **Sign in** link. Tell me if you want to keep the old names.

---

## A. Dial

**Concept:** a chronograph. The 120-second run is a full revolution of a dial, and every correct answer is a tick on its rim. Stalls show as amber arcs, like the elapsed-time bezel on a dive watch.

| Token | Value | Note |
|---|---|---|
| Background | `#0a1120` | midnight dial navy |
| Surface (rare: popovers, focus wells) | `#0f1829` | |
| Hairline | `#1d2a42` | |
| Text / secondary / tertiary | `#e9eef6` / `#9aa7bd` / `#7f8ca3` | 16.2 / 7.8 / 5.6 : 1 |
| Improvement, PB | `#86c8ff` | "blue lume" (Super-LumiNova BGW9) |
| Losing points | `#ffb35c` | "old radium amber" |
| Display | **Archivo** variable, width 62–125: Expanded 800 for scores, normal width 700 for headings | tabular figures |
| Text | **Atkinson Hyperlegible Next** | designed so that 0/O, 1/l and 6/8/9 can't be confused |
| Radius | 4px | |
| Font weight | ~120 kB woff2, cached offline | |

**Why it fits:**
- A watch dial is the original precision speed instrument.
- The expanded figures read like dial numerals.
- The text face was designed to stop digits being confused, which fits a mental-math trainer.

**Risks:**
- The dial is a circular rhythm strip. It replaces the brief's linear 0–120 s strip. Stalls are slightly harder to place in time than on a line.
- Atkinson Hyperlegible Next has a slashed zero, so "10-run" shows "1Ø" in body text. It's deliberate for legibility, but some people find it reads as code.

```
RESULT (desktop)
┌──────────────────────────────────────────────────────────────────────────┐
│ zetamac   Play  Progress  Data                                  Sign in  │
├──────────────────────────────────────────────────────────────────────────┤
│                              Classic · 2 min                             │
│         ╭─ ─ ─0─ ─ ─╮        ██████  ███████                              │
│      90 │  87 correct│ 30     ██  ██      ██                               │
│         │  5 stalls  │        ██████     ██         (score, Archivo 800,   │
│         ╰─ ─ ─60─ ─ ─╯       ██  ██    ██            expanded, ~220px)     │
│   rim ticks = correct answers ██████   ██                                  │
│   amber arcs = stalls                                                      │
│                               +8.4               −5                        │
│                               vs 10-run avg 78.6  to PB 92                 │
│                               ─────────────────── ──────────────────       │
│                               + Addition   27 1.01s  456 ÷ 8 = 57   3.8s   │
│                               − Subtraction 24 1.14s 544 ÷ 8 = 68   3.6s   │
│                               × Multiplic.  19 1.36s 168 ÷ 7 = 24   3.0s   │
│                               ÷ Division    17 1.71s                       │
│                               ──────────────────────────────────────────── │
│                               ÷7 and ÷8 over 50 cost you ~2 points.  Drill this │
│                               [Try again  Enter] [Progress] [Menu  Esc]    │
└──────────────────────────────────────────────────────────────────────────┘

PROGRESS (top)
┌──────────────────────────────────────────────────────────────────────────┐
│ Progress                         [This device|All] [Last 2,000|All] Copy │
│ 80.3                                                                      │
│ 10-run average, +9.0 on the previous 10 runs. Your solve times project 82.│
│ 100 ┼───────────────────────────────────────────────────────────────────  │
│     │                                             ┌╌╌╌ PB 92              │
│  80 ┼                              ┌╌╌╌╌╌╌╌╌╌╌╌╌╌┘     ___·····○ 82 proj.│
│     │       ┌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┘    · ·    ____────     avg 80.3      │
│  60 ┼ ·─────·──·───·──·───────────────────·─·                             │
│     Nov 3                                                     Dec 20      │
│ Where you lose points            points per run if this matched median    │
│ ÷7 and ÷8, answers 51–100              4.1s median    +1.9   Drill this   │
│ − with borrow                          1.78s median   +1.0   Drill this   │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## B. Timing board

**Concept:** a motorsport or athletics timing screen. It borrows F1 sector colours as a system people who love speed already know: **purple** means a personal best, **amber** means slower than your best. The rhythm is a lap strip with one tick per answer on a 0–120 s line, with stalls underlined in amber.

| Token | Value | Note |
|---|---|---|
| Background | `#110f15` | carbon with a violet cast |
| Surface | `#17141d` | |
| Hairline | `#2a2533` | |
| Text / secondary / tertiary | `#f3f1f6` / `#a7a1b2` / `#8a8496` | 17.0 / 7.6 / 5.3 : 1 |
| Improvement, PB | `#b69bff` | "purple sector" |
| Losing points | `#ffc53d` | "yellow sector" |
| Display | **Barlow Condensed** 800 / 700 | DIN lineage; the condensed face of road signs and timing graphics; tabular figures |
| Text | **Public Sans** variable | a neutral civic sans; tabular figures |
| Radius | 2px | |
| Font weight | ~100 kB | |

**Why it fits:**
- Timing screens are built to be read in a glance at speed.
- Condensed numerals let the score be enormous and let dense tables stay narrow.
- The purple/amber meaning comes from the subject, not from taste.
- This is the most literal reading of the brief's rhythm strip.

**Risks:**
- Purple/violet is also the most common accent of generated UIs. It's earned here, but some will read it as a default anyway.
- Barlow is popular, though not overused.
- The look is sporty more than refined.

```
RESULT (desktop)
┌──────────────────────────────────────────────────────────────────────────┐
│ zetamac   Play  Progress  Data                                  Sign in  │
├──────────────────────────────────────────────────────────────────────────┤
│  ████  ██████                                                             │
│  █  █      █     +8.4                 −5                                  │
│  ████     █      vs 10-run avg 78.6   to PB 92                            │
│  █  █    █                                                                │
│  ████   █        Classic, 120 seconds. 87 correct, 5 stalls over 2.5s.    │
│  (score, Barlow Condensed 800, ~260px)                                    │
│                                                                           │
│  ||| |||| | ||||||_| ||| ||||_|_||||||||| ||| |||||||_||| ||||||||| ||    │
│  0s            30s             60s             90s               120s     │
│                                                                           │
│  Operation   Solved Median │ Slowest this run    │ ÷7 and ÷8 over 50 cost │
│  + Addition     27  1.01s  │ 456 ÷ 8 = 57   3.8s │ you about 2 points a   │
│  − Subtraction  24  1.14s  │ 544 ÷ 8 = 68   3.6s │ run.                   │
│  × Multiplic.   19  1.36s  │ 168 ÷ 7 = 24   3.0s │ Drill this             │
│  ÷ Division     17  1.71s  │                     │                        │
│  [Try again  Enter] [Progress] [Menu  Esc]                                │
└──────────────────────────────────────────────────────────────────────────┘

PROGRESS (top): the same structure as A. The PB line is purple; "+points" are amber.
```

---

## C. Bench instrument

**Concept:** a lab instrument's readout, like a meter or oscilloscope, with Linear/Stripe restraint. The rhythm is a trace: one bar per correct answer, with height equal to the time it took. A dotted threshold line marks a stall, and anything over it turns vermilion. It shows the most information of the three: you see *how* slow each stall was, not just that it happened.

| Token | Value | Note |
|---|---|---|
| Background | `#12110e` | warm graphite, like an instrument chassis |
| Surface | `#191814` | |
| Hairline | `#2b2923` | |
| Text / secondary / tertiary | `#eeeae2` / `#a8a397` / `#8c877c` | 15.7 / 7.5 / 5.3 : 1 |
| Improvement, PB | `#6aa7ff` | cobalt |
| Losing points | `#ff7a4d` | vermilion |
| Display | **Mona Sans** variable, width 75–125: Expanded 800 for readouts | tabular figures |
| Text | **IBM Plex Sans** | engineering heritage; tabular by default |
| Radius | 6px | |
| Font weight | ~160 kB, the heaviest of the three | |

**Why it fits:**
- Instruments show a measurement, the trace behind it, and nothing else.
- The warm graphite separates it from every navy or black dashboard.
- The asymmetric 5/7 grid gives the result an editorial layout instead of a centred one.

**Risks:**
- It's the quietest of the three, so it depends on the type being excellent.
- Mona Sans is GitHub's typeface, so some readers will associate it with GitHub.
- The warm tint can look slightly brown on poorly calibrated screens.

```
RESULT (desktop)
┌──────────────────────────────────────────────────────────────────────────┐
│ zetamac   Play  Progress  Data                                  Sign in  │
├──────────────────────────────────────────────────────────────────────────┤
│ Classic run                  │ Rhythm                                     │
│ ██████ ███████               │ Bar height is time to answer. Over the     │
│ ██  ██     ██                │ line is a stall.                            │
│ ██████    ██   (Mona Sans    │        ▌         ▌            ▌            │
│ ██  ██   ██     Expanded 800)│ ╌╌╌╌╌╌╌▌╌╌╌╌╌╌╌╌▌╌╌╌╌╌╌╌╌╌╌╌▌╌╌╌╌╌╌╌╌╌╌    │
│ ██████  ██                   │ ▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌▌    │
│                              │ 0s       30s       60s       90s    120s   │
│ +8.4            −5           │                                            │
│ vs 10-run avg   to PB 92     │ + Addition   27 1.01s │ 456 ÷ 8 = 57  3.8s │
│ ──────────────────────────   │ − Subtract.  24 1.14s │ 544 ÷ 8 = 68  3.6s │
│ ÷7 and ÷8 over 50 cost you   │ × Multipl.   19 1.36s │ 168 ÷ 7 = 24  3.0s │
│ about 2 points a run.        │ ÷ Division   17 1.71s │                    │
│ Drill this                   │                                            │
│ [Try again Enter] [Progress] [Menu Esc]                                   │
└──────────────────────────────────────────────────────────────────────────┘

PROGRESS (top): the same structure as A. The PB line is cobalt; "+points" are vermilion.
```

---

## Shared across all three (once you pick)

### Personal best moment
The score lands, then the PB state takes over the deltas row: "New personal best" with the old PB struck through in the improvement colour. It's the only orchestrated moment in the app, under 500 ms. Enter restarts at any point.

### Early exit
The score is set in the tertiary colour, at about half size, with "Not counted. You stopped at 0:42." The rhythm strip shows only the part that was played. There's no verdict, and "Try again" stays primary.

### Empty states
These show the shape of what's coming, using real layout and dimmed sample data, with a count: "2 more Classic runs to unlock your projection", plus a "Start Classic" action.

### Run screen
Identical in all three:
- the problem set in the display face, positioned with fixed columns so "=" and the answer never move
- small, low-contrast timer and score in the corners
- zero motion

## My recommendation
**A (Dial)**, if you're happy for the circular strip to stand in for the linear one. It's the most distinctive of the three and the easiest to recognise as yours, and the dial is real data, not decoration.

If you want the brief followed literally, **B** is the clearest to read at a glance. **C** is the most restrained.

You can also mix: for example, A's palette and type with B's linear strip. Tell me what to combine.
