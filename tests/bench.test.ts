import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { makeTrial, METHODS, report, runBenchmark, score, type Trial } from '../bench/benchmark'
import { seeded } from '../bench/random'
import { caseInVan, solve } from '../src/engine/solve'

const trials = (seed: number, broken: number) => {
  const r = seeded(seed)
  return Array.from({ length: 1500 }, () => makeTrial(r, broken))
}

test('the saved results are exactly what the code gives', () => {
  const now = runBenchmark()
  expect(JSON.parse(readFileSync('bench/results.json', 'utf8'))).toEqual(now)
  expect(readFileSync('bench/RESULTS.md', 'utf8')).toBe(report(now))
})

test('when the limits hold, the true route always survives and the solver is never wrong', () => {
  for (const t of trials(5, 0)) {
    const fits = solve(t.scene).survivors
    expect(fits.some((p) => p.offset === t.trueOffset && caseInVan(p, t.scene.need.vanId) === t.trueCase)).toBe(true)
  }
  for (const m of ['Offset solver', 'Offset solver after an exact flash check'] as const) {
    expect(score(trials(6, 0), METHODS[m])).toMatchObject({ wrongRecalls: 0, missedRecalls: 0, conflict: 0 })
  }
})

test('whenever the solver answers, first in, first out gives the same answer', () => {
  for (const t of [...trials(7, 0), ...trials(8, 10)]) {
    const answer = METHODS['Offset solver'](t)
    if (answer === 'let go' || answer === 'recall') expect(METHODS['First in, first out'](t)).toBe(answer)
  }
})

test('no method can see the truth, apart from the witness and the flash check', () => {
  for (const t of trials(9, 10).slice(0, 300)) {
    const hidden: Trial = { ...t, trueCase: 'hidden', witnessCase: 'hidden', trueOffset: NaN }
    for (const m of ['First in, first out', 'Offset solver'] as const) {
      expect(METHODS[m](hidden)).toBe(METHODS[m](t))
    }
  }
})

test('every scene is counted once', () => {
  for (const m of Object.values(METHODS)) {
    const s = score(trials(10, 10), m)
    expect(s.right + s.wrongRecalls + s.missedRecalls + s.checkFirst + s.conflict).toBe(1500)
  }
})
