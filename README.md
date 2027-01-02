# Offset

Two cameras, two clocks, two identical cases. Offset figures out which van took which case, and tells you to stop and check when the evidence isn't enough to decide.

Built for HackOrbit Problem 04 ("Which van took the case?") by Team Zoviar — Hridanshu and Saurabh Chauhan.

**Live demo:** [offset-three-orcin.vercel.app](https://offset-three-orcin.vercel.app)

![Offset with the blurred flash selected: verdict is "Let it go" because the crossed route takes 3 s, below the 4 s minimum.](docs/screenshot.png)

Other views: [dark mode](docs/screenshot-dark.png) · [mobile](docs/screenshot-mobile.png) · [trip details](docs/trip-detail.png)

## Problem 04 answers

| Question | Answer |
|---|---|
| Should the manager recall the north van from the four stills alone? | **Check first.** Both routes fit the timing and disagree on which case is in the north van. |
| What does the volunteer add? | A claim, not proof. "I think the stripes went north" rules out no route. Once the clock is narrowed, it conflicts with the timing. |
| What changes with the flash at 16:03:00 and 16:03:07? | The clock offset is exactly 7 s, leaving one valid route. The circle went north, so the north van has the projector: **let it go.** |
| Which observation rules the other route out? | The flash. At any offset of 6 s or more, the stripes would have crossed in 3 s or less, below the 4 s minimum. |
| Is a blurred flash (6 or 7 s) enough? | Yes. The crossed route only works at exactly 5 s. |
| What depends on the exact second? | Only the individual trip durations (7 or 6 s for the circle, 6 or 5 s for the stripes). |
| When is another check worth waiting for? | Whenever surviving routes disagree. Checking the sticker inside a van always resolves it; a flash might not (5 s leaves both routes open). |
| Does it work on a second venue? | Yes. With new markings and a new order (our fictional example), the same solver returns **recall it**. |

Every trip using `dock time - offset - desk time`:

| Offset | Circle north, stripes south | Circle south, stripes north |
|---|---|---|
| 5 s | 8 s, 7 s — fits | 11 s, 4 s — fits |
| 6 s | 7 s, 6 s — fits | 10 s, **3 s — too fast** |
| 7 s | 6 s, 5 s — fits | 9 s, **2 s — too fast** |

## How it works

```mermaid
flowchart LR
  A[Stills, flash photos, notes] --> B[AI reads each item]
  B --> C[Person confirms or edits]
  C --> D[Exact solver checks every offset and route]
  D --> E[Verdict and explanation]
```

The solver tests every whole-second offset against every valid pairing of cases to vans, recording why each ruled-out route fails. It returns one of four verdicts:

- **Let it go** — the van has the right case in every route that fits.
- **Recall it** — the van has the wrong case in every route that fits.
- **Check first** — surviving routes disagree, so the app ranks the next checks and previews what each outcome would decide.
- **Conflict** — no route fits, meaning a reading or trip limit is wrong. It never forces a guess.

In the app you can also:

- drag the clock slider to preview "what if" offsets without altering the verdict (only confirmed evidence changes the verdict)
- click a photo or trip duration to compare the same trip across offsets
- simulate the outcome of a next check and undo it cleanly
- open **What the AI read** to inspect, edit, or confirm readings before they reach the solver
- open **What should we check?** → **Is it worth waiting to look?** to enter costs for a wrong delivery, recall, and stop and see the break-even probabilities
- preview and copy the **Driver message**
- enter custom times under **Try your own** and copy a shareable link

## Role of AI

AI handles reading; the solver handles deciding.

- The vision model reads one photo at a time into a strict schema (camera, clock, marking, van label) or extracts verbatim claims from a witness note. It never sees the other photos, trip limits, or verdict.
- Dock stills must return `"none visible"` for the marking. Anything else is flagged because the dock camera only sees the plain backs of the cases.
- A person confirms or corrects the readings first, and witness claims never remove a route.
- The verdict and its explanation come purely from the solver and templates, so the same inputs always give the same answer.

The app ships with saved replies from `gemini-3.5-flash-lite` so offline replay works without an API key. Across the four official stills and our four second-venue drawings, it read every field the solver uses correctly and returned `"none visible"` for all four dock photos. On our first run it mislabeled our triangle and star as `"circle"` because our schema only allowed `"circle"`, `"stripes"`, or `"other"`; we widened the schema and re-ran, keeping the earlier output for transparency. Full breakdown: [docs/ai.md](docs/ai.md).

## Why timing alone cannot prove an overtake

When all cases share the same trip limits, timing can prove they stayed in order, never that one overtook another.

Put both clocks on desk time: two cases leave at a ≤ b and arrive at x ≤ y. If the crossed route fits (a → y and b → x), then x − b is at least the minimum and y − a is at most the maximum. Uncrossing them gives x − a and y − b, which are both ≥ x − b (never too fast) and both ≤ y − a (never too slow). So the kept-order route always fits too. With more cases, repeat for each crossed pair.

A property test checked 4,269 random feasible scenes (2 to 4 cases) and found no counterexample. Proving an overtake requires seeing a marking or having different trip limits per case.

## Benchmarks

We ran 1,000 generated scenes with a hidden ground-truth route where each method decides whether a van has the right case. Full methodology and data: [bench/RESULTS.md](bench/RESULTS.md).

| Method | Right | Wrong recalls | Missed recalls | Asked for a check |
|---|---|---|---|---|
| First in, first out | 832 | 113 | 55 | 0 |
| Trust the witness (set to 70% accurate) | 738 | 179 | 83 | 0 |
| Offset solver | 557 | 0 | 0 | 443 |
| Offset solver + exact flash | 653 | 0 | 0 | 347 |

Zero wrong calls here is by design — when the trip limits hold, the true route is always feasible and cannot be eliminated. On the 443 scenes where Offset asked for a check, FIFO guessed wrong 168 times.

When the limits are broken, the solver can be wrong too. In a stress test where each trip had a 10% chance of violating the limits, it made 21 wrong recalls and 12 missed recalls across 1,000 scenes, asked for a check in 336, and flagged a conflict in 115.

We also tested `gemini-3.5-flash-lite` alone on the first 20 scenes ([bench/AI.md](bench/AI.md)):

| Same 20 scenes | Right | Wrong calls | Asked for a check |
|---|---|---|---|
| AI alone | 3 | 0 | 17 |
| First in, first out | 18 | 2 | 0 |
| Offset solver | 11 | 0 | 9 |

It made no wrong calls, but asked for a check on 8 scenes that timing already settled. An earlier partial run with `gemini-3.5-flash` agreed with the solver on 8 of 9 scenes before hitting the free-tier limit, at a median of 23.5 s per answer. These are small samples on generated text scenes, not real camera footage.

## Run locally

Requires Node 22.12+ (22.x) or Node 24. Tested from a fresh clone with Node 24 on Windows 11.

```bash
git clone https://github.com/Hridanshu4004/offset.git
cd offset
npm install
npm run dev
```

No API key is needed to run the app or replay the saved readings.

```bash
npm run check    # 161 tests, typecheck, and production build
npm run bench    # regenerate bench/RESULTS.md and bench/results.json
```

To enable live AI reading, copy `.env.example` to `.env`, set `OFFSET_VISION_MODEL` and the matching API key, and restart `npm run dev`. Keys stay strictly on the server (`api/read.ts`). You can pass two comma-separated models for automatic fallback (the live site uses `mistral-small-latest`, then `gemini-3.5-flash-lite`). `npm run record` saves real readings for offline replay.

On Windows, if every test file fails to load, open the repo path with an uppercase drive letter (`C:`, not `c:`).

## Limits

- Supports 2 to 5 cases, whole-second timestamps, one fixed clock offset, and sequences that do not cross midnight.
- Verdicts depend on the trip limits you enter; the app lists which 1-second limit changes would flip the verdict.
- The second venue (drawings, markings, and timestamps) is our own fictional example.

## Credits

- Official camera stills in `stills/` are from the HackOrbit problem pack, unmodified.
- Built with React, Vite, Vitest, TypeScript, and Zod.
- Self-hosted fonts in `src/ui/fonts/`: [Archivo](src/ui/fonts/Archivo-OFL.txt) and [IBM Plex Mono](src/ui/fonts/PlexMono-OFL.txt) under the SIL Open Font License 1.1.
- Recorded AI readings use Gemini (`gemini-3.5-flash-lite`); the live deployment tries `mistral-small-latest` first and falls back to `gemini-3.5-flash-lite`. OpenAI and Mistral adapters are also tested with stubbed replies.
- Claude Code and Codex were used to help write parts of the code, tests, and documentation.
- We studied [MapleTrace](https://github.com/meizuflux/mapletrace) while planning; no code was copied from it.

MIT license — see [LICENSE](LICENSE).
