import { solve } from '../src/engine/solve'
import type { Scene } from '../src/engine/types'
import { verdict } from '../src/engine/verdict'
import { seeded, type Random } from './random'

/*
 * Fictional scenes with a hidden true route. Each method answers one question:
 * does this van hold the case it needs? Only the scoring code sees the truth.
 */

export const SETTINGS = {
  seed: 2027,
  scenes: 1000,
  cases: { min: 2, max: 4 },
  /** Seconds between one case leaving the desk and the next. */
  gap: { min: 1, max: 6 },
  trip: { min: 4, max: 11 },
  offset: { min: 5, max: 7 },
  /** How often the van really holds the wrong case, in percent. */
  wrongVanPercent: 50,
  witnessPercent: 70,
  /** Stress test only: how often a trip breaks the limits, in percent. */
  brokenPercent: 10,
  brokenFast: { min: 1, max: 3 },
  brokenSlow: { min: 12, max: 14 },
}

const chance = (r: Random, percent: number) => r.int(1, 100) <= percent
const other = (r: Random, n: number, not: number) => (not + r.int(1, n - 1)) % n

export interface Trial {
  scene: Scene
  trueOffset: number
  /** The case really in the van we ask about. Hidden from every method. */
  trueCase: string
  /** The case the witness names for that van. */
  witnessCase: string
  brokenTrips: number
}

export function makeTrial(r: Random, brokenPercent: number): Trial {
  const S = SETTINGS
  const n = r.int(S.cases.min, S.cases.max)
  const trueOffset = r.int(S.offset.min, S.offset.max)
  for (;;) {
    const left = [0]
    while (left.length < n) left.push(left.at(-1)! + r.int(S.gap.min, S.gap.max))
    let brokenTrips = 0
    const reached = left.map((t) => {
      if (!chance(r, brokenPercent)) return t + r.int(S.trip.min, S.trip.max) + trueOffset
      brokenTrips++
      const range = chance(r, 50) ? S.brokenFast : S.brokenSlow
      return t + r.int(range.min, range.max) + trueOffset
    })
    // Two vans never load in the same second, so "first in" always has a clear meaning.
    if (new Set(reached).size < n) continue

    const truth = reached.map((time, i) => ({ time, i })).sort((a, b) => a.time - b.time)
    const van = r.int(0, n - 1)
    const inVan = truth[van]!.i
    const needed = chance(r, S.wrongVanPercent) ? other(r, n, inVan) : inVan
    const named = chance(r, S.witnessPercent) ? inVan : other(r, n, inVan)
    const seen = (value: number) => ({ value, basis: 'seen' as const, source: 'generated' })
    return {
      trueOffset,
      brokenTrips,
      trueCase: `c${inVan}`,
      witnessCase: `c${named}`,
      scene: {
        id: 'bench',
        title: 'Generated',
        fictional: true,
        departures: left.map((t, i) => ({ caseId: `c${i}`, label: `case ${i}`, time: seen(t) })),
        arrivals: truth.map(({ time }, v) => ({ vanId: `v${v}`, label: `van ${v}`, time: seen(time) })),
        offset: { value: S.offset, basis: 'stated', source: 'generated' },
        trip: { value: S.trip, basis: 'stated', source: 'generated' },
        need: { vanId: `v${van}`, caseId: `c${needed}` },
      },
    }
  }
}

export type Answer = 'let go' | 'recall' | 'check first' | 'conflict'
const holds = (caseId: string, t: Trial): Answer => (caseId === t.scene.need.caseId ? 'let go' : 'recall')

function solver(scene: Scene): Answer {
  const { kind } = verdict(solve(scene))
  return ({ LET_IT_GO: 'let go', RECALL: 'recall', CHECK_FIRST: 'check first', CONFLICT: 'conflict' } as const)[kind]
}

export const METHODS = {
  'First in, first out': (t: Trial) => {
    const place = t.scene.arrivals.findIndex((a) => a.vanId === t.scene.need.vanId)
    return holds(t.scene.departures[place]!.caseId, t) // both lists are in time order
  },
  'Trust the witness': (t: Trial) => holds(t.witnessCase, t),
  'Offset solver': (t: Trial) => solver(t.scene),
  'Offset solver after an exact flash check': (t: Trial) =>
    solver({
      ...t.scene,
      offset: { value: { min: t.trueOffset, max: t.trueOffset }, basis: 'seen', source: 'generated' },
    }),
} satisfies Record<string, (t: Trial) => Answer>
export type Method = keyof typeof METHODS

export interface Score {
  right: number
  wrongRecalls: number
  missedRecalls: number
  checkFirst: number
  conflict: number
}

export function score(trials: Trial[], method: (t: Trial) => Answer): Score {
  const s: Score = { right: 0, wrongRecalls: 0, missedRecalls: 0, checkFirst: 0, conflict: 0 }
  for (const t of trials) {
    const answer = method(t)
    if (answer === 'check first') s.checkFirst++
    else if (answer === 'conflict') s.conflict++
    else if (answer === holds(t.trueCase, t)) s.right++
    else if (answer === 'recall') s.wrongRecalls++
    else s.missedRecalls++
  }
  return s
}

function runSet(seed: number, brokenPercent: number) {
  const r = seeded(seed)
  const trials = Array.from({ length: SETTINGS.scenes }, () => makeTrial(r, brokenPercent))
  const fifo = METHODS['First in, first out']
  const asked = trials.filter((t) => METHODS['Offset solver'](t) === 'check first')
  return {
    vanHadWrongCase: trials.filter((t) => t.trueCase !== t.scene.need.caseId).length,
    trips: trials.reduce((n, t) => n + t.scene.departures.length, 0),
    brokenTrips: trials.reduce((n, t) => n + t.brokenTrips, 0),
    scenesWithBrokenTrip: trials.filter((t) => t.brokenTrips > 0).length,
    /** How first in, first out does on exactly the scenes where the solver asks for a check. */
    fifoWhereSolverAsks: score(asked, fifo),
    scores: Object.fromEntries(Object.entries(METHODS).map(([name, m]) => [name, score(trials, m)])) as Record<
      Method,
      Score
    >,
  }
}

export function runBenchmark() {
  return {
    settings: SETTINGS,
    limitsHold: runSet(SETTINGS.seed, 0),
    stress: runSet(SETTINGS.seed + 1, SETTINGS.brokenPercent),
  }
}
export type Results = ReturnType<typeof runBenchmark>

/* ---------- Report ---------- */

const span = ({ min, max }: { min: number; max: number }) => `${min} to ${max}`

function table({ scores }: Results['stress']): string {
  const rows = Object.entries(scores).map(
    ([name, s]) =>
      `| ${name} | ${s.right} | ${s.wrongRecalls} | ${s.missedRecalls} | ${s.checkFirst} | ${s.conflict} |`,
  )
  return [
    '| Method | Right | Wrong recalls | Missed recalls | Asked for a check | Said the readings conflict |',
    '|---|---|---|---|---|---|',
    ...rows,
  ].join('\n')
}

/** The whole report comes from the results, so no number in it is typed by hand. */
export function report({ settings: S, limitsHold, stress }: Results): string {
  const f = limitsHold.fifoWhereSolverAsks
  const asked = f.right + f.wrongRecalls + f.missedRecalls
  return `# Benchmark

Written by \`npm run bench\`. Do not edit by hand.

Each of the ${S.scenes} scenes is fictional and made from seed ${S.seed} (stress test: ${S.seed + 1}). A scene has
${span(S.cases)} cases leaving ${span(S.gap)} s apart. The dock clock is ${span(S.offset)} s ahead and trips take ${span(S.trip)} s, as in
Problem 04. Trip times and the offset are drawn evenly. Each method is asked whether one van holds the case it needs.
The van is set up to hold the wrong case about ${S.wrongVanPercent}% of the time. We set the witness to be right ${S.witnessPercent}% of the
time. That is our choice, not a measurement.

- **Wrong recall:** the van had the right case and was called back.
- **Missed recall:** the van had the wrong case and was let go.

## When the limits hold

The van had the wrong case in ${limitsHold.vanHadWrongCase} of ${S.scenes} scenes.

${table(limitsHold)}

The solver makes no wrong calls here **by design**: the true route always fits the limits, so it is never ruled out.
This table does not prove the solver is clever. What it shows is how often timing alone is enough, and what
guessing costs when it is not.

The solver asked for a check in ${asked} scenes. On those same scenes, first in, first out was wrong
${f.wrongRecalls + f.missedRecalls} times. Whenever the solver does answer, first in, first out gives the same answer. The solver's
gain is knowing when that answer cannot be trusted.

## Stress test: the limits are wrong

Each trip has a ${S.brokenPercent}% chance of breaking the limits (${span(S.brokenFast)} s or ${span(S.brokenSlow)} s). That happened in ${stress.brokenTrips} of
${stress.trips} trips, across ${stress.scenesWithBrokenTrip} scenes. No method is told. The van had the wrong case in ${stress.vanHadWrongCase} scenes.

${table(stress)}

The solver can now be wrong, because it trusts the limits it is given. An exact flash check does not protect it from
bad trip limits. Reading the marking inside the van does.

## Limits of this benchmark

- The scenes are generated, not real. Different gaps, limits or witness accuracy would give different numbers.
- It is one seeded run of each set.
- The AI answering directly was tested apart, on 20 of these scenes: see [AI.md](AI.md).
`
}
