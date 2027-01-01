# Offset

**Two cameras, two clocks, two identical cases. Offset works out which van took which case, and says when the evidence is not enough to decide.**

HackOrbit Problem 04, "Which van took the case?" Team Zoviar: Hridanshu and Saurabh Chauhan.

**Live app: [offset-three-orcin.vercel.app](https://offset-three-orcin.vercel.app)**. Or [run it locally](#run-it) in about a minute, with no key.

![Offset with the blurred flash selected. The verdict is "Let it go". The route that sends the stripes north is broken: 3 s, minimum is 4 s.](docs/screenshot.png)

[Dark mode](docs/screenshot-dark.png) · [Phone view](docs/screenshot-mobile.png) · [Trip details](docs/trip-detail.png)

## The answers

| Question in the problem | Answer |
|---|---|
| Should the manager recall the north van, from the four stills alone? | **Check first.** Two routes fit, and they disagree about the projector. |
| What does the volunteer add? | A claim, not proof. "I think the stripes went north" removes no route. After the clock check, it conflicts with the timing. |
| What changes with the flash at 16:03:00 and 16:03:07? | The offset is exactly 7 s, and only one route fits. The circle went north, so the north van has the projector: **let it go.** |
| Which observation rules the other route out? | The flash. With an offset of 6 s or more, the stripes would have reached the north van in 3 s or less. The minimum is 4 s. |
| Is a blurred flash (6 or 7 s) enough to identify the north case? | **Yes.** The other route fits only at exactly 5 s. |
| What depends on the exact second? | Only the trip times: 7 or 6 s for the circle, 6 or 5 s for the stripes. |
| When is one more observation worth waiting for? | While routes disagree. Reading the sticker inside a van always settles it. The flash might not have: an offset of 5 s leaves both routes open. |
| What about a second venue? | The same solver handles new markings and a new order. In our fictional example the verdict is **recall**. |

Every trip, as `dock time - offset - desk time`:

| Offset | Circle north, stripes south | Circle south, stripes north |
|---|---|---|
| 5 s | 8 s, 7 s: fits | 11 s, 4 s: fits |
| 6 s | 7 s, 6 s: fits | 10 s, **3 s: impossible** |
| 7 s | 6 s, 5 s: fits | 9 s, **2 s: impossible** |

## How it works

```mermaid
flowchart LR
  A[Stills, flash photos, notes] --> B[AI reads them]
  B --> C[A person confirms or edits]
  C --> D[Solver checks every offset and route]
  D --> E[Verdict and reason]
```

The solver tries every whole-second offset with every way of matching cases to vans, and records why each impossible one fails. There are four verdicts:

- **Let it go:** the van has the right case in every route that fits.
- **Recall it:** the van has the wrong case in every route that fits.
- **Check first:** the routes that fit disagree. The app ranks the next checks and shows what each result would decide.
- **Conflict:** nothing fits, so a reading or a limit is wrong. It never forces an answer.

In the app you can also:

- drag the clock slider to see a route break, then select a photo or trip time to compare the same trip across clock settings
- try out the result of a check and undo it without changing the confirmed readings
- open **What the AI read**, then confirm or correct each reading
- open **What should we check?** and use **Is it worth waiting to look?** to enter the cost of a wrong delivery, a recall and a stop. It shows how likely a wrong case must be before each choice is the cheapest. It never assumes a chance.
- preview the **Driver message** and choose **Copy message** to put it on the clipboard
- enter your own times under **Try your own** and share them as a link

## Where AI is used, and where it is not

**AI reads.** It turns a still into a time, marking and van label, a flash photo into a clock time or range, and a loose note into a claim with its exact quote. Replies must match a strict schema. A dock still must come back as "none visible"; any other marking is flagged, because that camera cannot see the stickers.

**AI does not decide.** The verdict comes from the solver and its wording from templates. A person confirms the readings first. A claim never removes a route.

**What it read.** Real replies from Gemini (`gemini-3.5-flash-lite`) are saved in this repo and replayed in the app, so they work with no key. Across the four official stills and our four drawings, it read every camera, clock, marking and van that the solver uses correctly, and it said "none visible" for all four dock photos. On an earlier try it called our triangle and star "circle", because our form assumed the first venue's markings. We fixed the form and kept the evidence. Details and limits: [docs/ai.md](docs/ai.md).

## What timing can never prove

When every case has the same trip limits, timing can prove that the cases **kept** their order. It can never prove that one **overtook** the other.

*Proof.* Put both clocks on desk time. Two cases leave at a ≤ b and two arrivals happen at x ≤ y. Suppose the crossed route fits: a to y, and b to x. Then x - b is at least the minimum, and y - a is at most the maximum. Now uncross them:

- x - a and y - b are both at least x - b, so neither is too fast.
- x - a and y - b are both at most y - a, so neither is too slow.

So the kept-order route fits too. With more cases, repeat this for each crossed pair.

A property test found no exception in 4,269 random feasible scenes with 2 to 4 cases. To show an overtake you need to see a marking, or have different trip limits for each case.

## Benchmark

1,000 generated scenes with a hidden true route. Each method says whether one van has the case it needs.

| Method | Right | Wrong recalls | Missed recalls | Asked for a check |
|---|---|---|---|---|
| First in, first out | 832 | 113 | 55 | 0 |
| Trust the witness (we set them to be right 70% of the time) | 738 | 179 | 83 | 0 |
| **Offset solver** | 557 | **0** | **0** | 443 |
| **Offset solver after an exact flash** | 653 | **0** | **0** | 347 |

The solver makes no wrong calls here **by design**: the true route always fits the limits, so it is never ruled out. The gain is knowing when not to guess. On the 443 scenes where it asked for a check, first in, first out was wrong 168 times.

**When the limits are wrong, the solver can be wrong too.** In a stress test where each trip had a 10% chance of breaking the limits, it made 21 wrong recalls and 12 missed recalls in 1,000 scenes. It asked for a check in 336 and reported a conflict in 115.

**AI alone.** We gave the first 20 of these scenes to `gemini-3.5-flash-lite`, the model that reads our photos, and asked it to decide.

| Same 20 scenes | Right | Wrong calls | Asked for a check |
|---|---|---|---|
| AI alone | 3 | 0 | 17 |
| First in, first out | 18 | 2 | 0 |
| **Offset solver** | 11 | **0** | 9 |

The AI was careful, but it asked for a check on 8 scenes where the facts already settled the answer. A larger model, `gemini-3.5-flash`, did better: it agreed with the solver on 8 of the 9 scenes it answered before the free limit, at about 23 s each. The samples are small. The details are in [bench/AI.md](bench/AI.md).

The scenes are generated, not real. Full results and limits: [bench/RESULTS.md](bench/RESULTS.md).

## Run it

You need Node 22.12 or later in the 22 line, or Node 24. We tested a fresh clone with Node 24 on Windows 11.

```
git clone https://github.com/Hridanshu4004/offset.git
cd offset
npm install
npm run dev
```

Open the address it prints. No key is needed.

```
npm run check    # 161 tests, type check and production build
npm run bench    # rebuild the benchmark results
```

**To try AI reading,** copy `.env.example` to `.env`, set `OFFSET_VISION_MODEL` and the matching key, and restart `npm run dev`. The key stays on the server. We used `gemini:gemini-3.5-flash-lite`, whose free tier allows only a small number of calls a day. You can give two models separated by a comma, and the second is used when the first fails. `npm run record` saves real replies from one model for offline replay.

On Windows, if every test file fails to load, open the folder with a capital drive letter (`C:`, not `c:`).

## Limits

- 2 to 5 cases, whole seconds, one fixed clock offset, and no sequence that crosses midnight.
- The answer is only as good as the trip limits. The app shows which one-second changes would alter the verdict.
- The second venue, its photos and its times are our own fictional example.

## Credits

- **Stills:** the four images in `stills/` come from the HackOrbit problem pack, unmodified.
- **Packages:** React, Vite, Vitest, TypeScript and Zod.
- **Fonts:** [Archivo](src/ui/fonts/Archivo-OFL.txt) and [IBM Plex Mono](src/ui/fonts/PlexMono-OFL.txt), distributed locally through Fontsource under the SIL Open Font License 1.1.
- **AI coding tools** include Claude Code (Claude Opus 5.6) for code, tests and documentation, and Codex for the frontend redesign and demo updates.
- **AI models in the app:** Gemini, OpenAI and Mistral are supported. The saved replies come from Gemini. OpenAI and Mistral have only been tested with stubbed replies.
- We studied [MapleTrace](https://github.com/meizuflux/mapletrace) while planning. No code was copied from it.

MIT licence, see [LICENSE](LICENSE).
