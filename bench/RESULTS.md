# Benchmark

Written by `npm run bench`. Do not edit by hand.

Each of the 1000 scenes is fictional and made from seed 2027 (stress test: 2028). A scene has
2 to 4 cases leaving 1 to 6 s apart. The dock clock is 5 to 7 s ahead and trips take 4 to 11 s, as in
Problem 04. Trip times and the offset are drawn evenly. Each method is asked whether one van holds the case it needs.
The van is set up to hold the wrong case about 50% of the time. We set the witness to be right 70% of the
time. That is our choice, not a measurement.

- **Wrong recall:** the van had the right case and was called back.
- **Missed recall:** the van had the wrong case and was let go.

## When the limits hold

The van had the wrong case in 473 of 1000 scenes.

| Method | Right | Wrong recalls | Missed recalls | Asked for a check | Said the readings conflict |
|---|---|---|---|---|---|
| First in, first out | 832 | 113 | 55 | 0 | 0 |
| Trust the witness | 738 | 179 | 83 | 0 | 0 |
| Offset solver | 557 | 0 | 0 | 443 | 0 |
| Offset solver after an exact flash check | 653 | 0 | 0 | 347 | 0 |

The solver makes no wrong calls here **by design**: the true route always fits the limits, so it is never ruled out.
This table does not prove the solver is clever. What it shows is how often timing alone is enough, and what
guessing costs when it is not.

The solver asked for a check in 443 scenes. On those same scenes, first in, first out was wrong
168 times. Whenever the solver does answer, first in, first out gives the same answer. The solver's
gain is knowing when that answer cannot be trusted.

## Stress test: the limits are wrong

Each trip has a 10% chance of breaking the limits (1 to 3 s or 12 to 14 s). That happened in 304 of
2991 trips, across 271 scenes. No method is told. The van had the wrong case in 511 scenes.

| Method | Right | Wrong recalls | Missed recalls | Asked for a check | Said the readings conflict |
|---|---|---|---|---|---|
| First in, first out | 831 | 100 | 69 | 0 | 0 |
| Trust the witness | 763 | 158 | 79 | 0 | 0 |
| Offset solver | 516 | 21 | 12 | 336 | 115 |
| Offset solver after an exact flash check | 544 | 21 | 12 | 233 | 190 |

The solver can now be wrong, because it trusts the limits it is given. An exact flash check does not protect it from
bad trip limits. Reading the marking inside the van does.

## Limits of this benchmark

- The scenes are generated, not real. Different gaps, limits or witness accuracy would give different numbers.
- It is one seeded run of each set.
- The AI answering directly was tested apart, on 20 of these scenes: see [AI.md](AI.md).
