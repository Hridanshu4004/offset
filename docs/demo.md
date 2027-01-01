# Two-minute demo script

Each on-screen result below was checked by running these clicks in the app.

**Before recording:** open the app at 1440 x 780 or larger, on "Main case" with "Cameras only" selected. Open [bench/RESULTS.md](../bench/RESULTS.md) in a second tab.

| Time | Do this | On screen | Say this |
|---|---|---|---|
| 0:00 | Nothing yet | CHECK FIRST, both routes marked Fits | "The van is leaving. Is the projector on it? The desk camera sees the stickers. The dock camera sees only plain backs, and its clock is five to seven seconds ahead. Two stories fit these photos, and they disagree." |
| 0:25 | Click **Volunteer** | Still CHECK FIRST, "Routes: 2 before, 2 after" | "A volunteer thinks the stripes went north. We keep that as a claim. It fits one story and not the other, so the verdict does not move." |
| 0:40 | Drag the slider from **5** to **6** | The second route breaks: "3 s, minimum is 4 s" | "Now ask, what if the dock clock is six seconds ahead? The stripes would have crossed in three seconds. The minimum is four. That story is impossible." |
| 1:00 | Click **Blurred flash (6 or 7)** | LET IT GO | "A blurred flash photo narrows the clock to six or seven. That is enough. The projector is on the north van. Let it go. The exact second only changes the trip times." |
| 1:15 | Click **Second venue**, then **Exact flash (6)** | CHECK FIRST, then RECALL IT | "New markings, new order, our own made-up example. Same solver, and this time it says recall." |
| 1:35 | Click **Main case**. Under "Best next check", click the **Stripes** result | RECALL IT, marked as a what-if | "Timing can prove the cases kept their order. It can never prove one overtook the other. For that, someone has to look in the van, as in this what-if." |
| 1:50 | Show the benchmark tab | The first table | "In a thousand generated scenes, first in, first out made 168 wrong calls. Offset made none while the limits held. When it could not know, it asked." |

## Talking about AI

The app has not yet had a real model reply. Until it has, do not say or show that AI read these photos. You can open **Check the readings** and say: "AI can read the photos and notes, a person confirms every reading, and the solver decides. The readings you see here were entered by hand."

Once `npm run record` has saved real replies, show that screen after 0:25 and quote only what was saved.

## If a judge asks

- **Why not let AI decide?** A fluent story can put the wrong case on the van. The solver shows every route and why each one fails.
- **Zero wrong calls sounds too good.** It is by design, and only while the trip limits hold. When we broke 10% of trips, it made 33 wrong calls in 1,000 scenes.
- **Why does the slider not change the verdict?** The slider asks "what if". Only evidence changes the verdict.
