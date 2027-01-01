# AI alone against the solver

Written by `npm run bench:ai` from one real run. Do not edit by hand.

Model: gemini-3.5-flash-lite. Run on 2027-01-01. Scenes: the first 20 of the main benchmark (seed 2027), chosen
before any answer was seen. The AI got every fact the solver gets, and it was told what each answer means, including
"check first". It also got the uncertain witness, as a manager would.


| Method | Right | Wrong recalls | Missed recalls | Asked for a check | Conflict | Calls the facts do not prove |
|---|---|---|---|---|---|---|
| AI alone | 3 | 0 | 0 | 17 | 0 | 0 |
| First in, first out | 18 | 2 | 0 | 0 | 0 | 9 |
| Offset solver | 11 | 0 | 0 | 9 | 0 | 0 |

The AI gave the same answer as the solver on 12 of 20 scenes. Its median time per answer was 1.1 s.

Where they differ:

- Scene 2: the AI said **check first**, the solver **let go**. The AI's reason: "The valid time offsets and transit durations allow case 2 to have been loaded into van 2 or another van."
- Scene 3: the AI said **check first**, the solver **recall**. The AI's reason: "The travel times and clock offset allow multiple possibilities for which case entered van 0."
- Scene 7: the AI said **check first**, the solver **let go**. The AI's reason: "The dock clock offset and transit times allow either case to have been loaded into van 1."
- Scene 9: the AI said **check first**, the solver **let go**. The AI's reason: "The valid time offsets and travel durations allow either case to be in van 0."
- Scene 12: the AI said **check first**, the solver **recall**. The AI's reason: "The valid time offsets and travel durations allow either case to have been loaded into van 1."
- Scene 15: the AI said **check first**, the solver **recall**. The AI's reason: "The valid time offsets and transit durations allow case 2 to have been loaded into van 1 or another van."
- Scene 16: the AI said **check first**, the solver **recall**. The AI's reason: "The valid time offsets and transit times allow both possible assignments of cases to vans."
- Scene 17: the AI said **check first**, the solver **recall**. The AI's reason: "The valid time offsets and travel durations allow case 3 to be loaded into van 1."

"Calls the facts do not prove" counts a "let go" or "recall" where both answers were still possible. The solver cannot make
one while the limits hold.

## Limits

- 20 scenes is a small sample, and this is one model with one prompt. It cannot show how AI does in general.
- The scenes are generated text, not photos.

## Earlier runs with larger models

These stopped early and their full replies were not kept, so they are not in the table. We report them because they did better.

- `gemini-3.5-flash` answered 9 of the 20 scenes before server errors and the free daily limit. It agreed with the solver on
  8 and made no wrong call. On scene 2 it asked for a check that was not needed. Its median time was 23.5 s per answer.
- `gemini-3.6-flash` answered scenes 1 to 3 and agreed with the solver on all three.
