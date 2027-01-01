# Two-minute demo script

Each on-screen result below was checked by running these clicks in the app.

Before recording, open the app at 1440 x 780 or larger, on "Main case" with "Cameras only" selected. The moon or sun in the header switches themes. Offset follows your device until you choose a theme, then remembers your choice in this browser. Open [bench/RESULTS.md](../bench/RESULTS.md) in a second tab.

| Time | Do this | On screen | Say this |
|---|---|---|---|
| 0:00 | Nothing yet | CHECK FIRST, both routes marked Fits | "The van is leaving. Is the projector on it? The desk camera sees the stickers. The dock camera sees only plain backs, and its clock is five to seven seconds ahead. Two stories fit these photos, and they disagree." |
| 0:20 | Open **What the AI read**, scroll through the photos and click **Confirm readings** | Four photos with the AI's readings, both dock photos "none visible" | "AI reads each photo by itself. On the dock photos it does not guess. A person confirms before anything counts." |
| 0:35 | Click **Volunteer** | Story B is highlighted. Both stories still fit and the verdict stays CHECK FIRST. | "A volunteer thinks the stripes went north. We keep that as a claim. It fits one story and not the other, so the verdict does not move." |
| 0:45 | Drag the slider from **5** to **6** | Story B breaks and shows "3 s, minimum is 4 s". CHECK FIRST stays in place. | "Now ask, what if the dock clock is six seconds ahead? The stripes would have crossed in three seconds. The minimum is four. That story is impossible." |
| 1:00 | Click **Blurred flash** | LET IT GO | "A blurred flash photo narrows the clock to six or seven. That is enough. The projector is on the north van. Let it go. The exact second only changes the trip times." |
| 1:15 | Click **Second venue**, then **Exact flash** | CHECK FIRST, then RECALL IT | "New markings, new order, our own made-up example. Same solver, and this time it says recall." |
| 1:35 | Click **Main case**, then **Read the marking inside the north van**. Pick **Stripes** under the north van. | RECALL IT, marked as a what-if | "Timing can prove the cases kept their order. It can never prove one overtook the other. For that, someone has to look in the van, as in this what-if." |
| 1:50 | Show the benchmark tab, then the live link offset-three-orcin.vercel.app | The first table | "In a thousand generated scenes, first in, first out made 168 wrong calls. Offset made none while the limits held. When it could not know, it asked." |

For a close-up of the broken route, click **3 s, minimum is 4 s**. The two photos and the calculation show why one second matters. Click **Close** to keep the current preview, or choose a different clock setting to see it on the diagram. Only evidence changes the verdict.

For the full calculation, open **Why?** and scroll to **Show the working**. **How sure are we?** shows which assumptions matter. Open **What should we check?** to try a result or expand **Is it worth waiting to look?**. Use **Undo what-if** to return to the evidence.

## Talking about AI

The app replays saved Gemini readings. You can say "AI reads each photo by itself. On the dock photos it says no marking is visible, instead of guessing. A person confirms, and the solver decides." Say "recorded", because the app replays saved replies unless you press **Read photos with AI**. The free tier allows only a small number of live calls a day, so do not rely on a live call in the video.

## If a judge asks

- **Why not let AI decide?** A fluent story can put the wrong case on the van. The solver shows every route and why each one fails.
- **Could AI do it alone?** On 20 scenes, the model that reads our photos made no wrong call, but it asked for 8 checks that were not needed. A larger model agreed with the solver on 8 of 9 scenes, at about 23 s each. The solver checks every route and gives the same answer every time. See [bench/AI.md](../bench/AI.md).
- **Zero wrong calls sounds too good.** It is by design, and only while the trip limits hold. When we broke 10% of trips, it made 33 wrong calls in 1,000 scenes.
- **Why does the slider not change the verdict?** The slider asks "what if". Only evidence changes the verdict.
