import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { aiReport, aiTrials, facts, savedRun, scoreAI, SYSTEM } from '../bench/ai'

const run = savedRun.parse(JSON.parse(readFileSync('bench/ai.json', 'utf8')))

test('the AI report is built from the saved answers, which match the questions', () => {
  expect(run.system).toBe(SYSTEM)
  expect(run.rows.map((r) => r.facts)).toEqual(aiTrials().map(facts))
  expect(readFileSync('bench/AI.md', 'utf8')).toBe(aiReport(run))
})

test('the question never gives away the hidden answer', () => {
  for (const t of aiTrials()) {
    const other = t.scene.departures.find((d) => d.caseId !== t.trueCase)!.caseId
    expect(facts({ ...t, trueCase: other, trueOffset: NaN })).toBe(facts(t))
  }
})

test('the solver makes no unproven calls on these scenes', () => {
  expect(scoreAI(run).solver).toMatchObject({ unproven: 0, wrongRecalls: 0, missedRecalls: 0 })
})
