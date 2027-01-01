# What the AI read

These are real replies from `gemini-3.5-flash-lite`, recorded with `npm run record` and saved exactly as they came in
[readings.json](../src/recorded/readings.json). The model saw one photo at a time and was never told the answer.
A test checks that each saved reading belongs to the photo in this repo.

| Photo | Camera | Time | Marking | Van | Right? |
|---|---|---|---|---|---|
| Official, desk | desk | 16:02:10 | circle | EXIT | All but the van field |
| Official, desk | desk | 16:02:14 | stripes | EXIT | All but the van field |
| Official, dock | dock | 16:02:23 | none visible | NORTH | Yes |
| Official, dock | dock | 16:02:26 | none visible | SOUTH | Yes |
| Second venue, desk | desk | 18:30:05 | triangle | none | Yes |
| Second venue, desk | desk | 18:30:08 | star | none | Yes |
| Second venue, dock | dock | 18:30:17 | none visible | EAST | Yes |
| Second venue, dock | dock | 18:30:20 | none visible | WEST | Yes |

The model put the EXIT sign in the van field of the official desk photos. Desk photos have no van and the app does not
use that field there, so it changes nothing. We left it in the saved file.

It also read our two flash drawings correctly (18:31:00 on the desk camera, 18:31:06 on the dock camera), and it turned
"I think the stripes went north." into a claim about the stripes and the north van, keeping "I think".

## The mistake we found and fixed

On the first try it called both the triangle and the star a **circle**. The form we gave it only offered "circle",
"stripes" or "other", so it was our mistake: we had assumed the first venue's markings. We added more shapes to the form
and told the model to name the symbol, not the round sticker behind it. Then we read the eight stills again. The readings
from before the fix are in [readings-before-fix.json](readings-before-fix.json).

The eight stills are therefore not a blind test of the final form.

## Limits

- Ten clean pictures and one note, read by one model. This is not an accuracy figure for real camera footage.
- The second venue's photos are our own drawings.
- A person still has to confirm every reading before the solver uses it.
