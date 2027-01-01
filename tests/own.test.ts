import { describe, expect, test } from 'vitest'
import { rankChecks } from '../src/engine/nextCheck'
import { sensitivity } from '../src/engine/sensitivity'
import { solve } from '../src/engine/solve'
import { verdict } from '../src/engine/verdict'
import { addCase, formFrom, ownScene, removeCase, type OwnForm } from '../src/scenes/own'
import { main, second } from './helpers'

const form = formFrom(main)
const kind = (f: OwnForm) => {
  const { scene, errors } = ownScene(f)
  if (!scene) throw new Error(errors.join(' '))
  return verdict(solve(scene)).kind
}

test('it starts as the main case, and the second venue gives the same verdicts when typed in', () => {
  expect(kind(form)).toBe('CHECK_FIRST')
  expect(kind({ ...form, offset: { min: '6', max: '7' } })).toBe('LET_IT_GO')
  expect(kind({ ...formFrom(second), offset: { min: '6', max: '6' } })).toBe('RECALL')
  expect(kind({ ...form, trip: { min: '20', max: '30' } })).toBe('CONFLICT')
})

describe('mistakes are reported and never solved', () => {
  const limits = (min: string, max: string) => ({ min, max })
  test.each<[string, Partial<OwnForm>, string]>([
    ['a bad time', { cases: [{ marking: 'circle', left: '4pm' }, form.cases[1]!] }, 'Case 1'],
    ['the same marking twice', { cases: [form.cases[0]!, { ...form.cases[1]!, marking: ' Circle ' }] }, 'different'],
    ['an empty van name', { vans: [{ ...form.vans[0]!, name: ' ' }, form.vans[1]!] }, 'Every van'],
    ['part seconds', { offset: limits('5.5', '7') }, 'whole seconds'],
    ['an empty limit', { trip: limits('', '11') }, 'whole seconds'],
    ['limits the wrong way round', { trip: limits('11', '4') }, 'larger'],
    ['a negative trip', { trip: limits('-3', '4') }, 'less than 0'],
    ['a very wide offset', { offset: limits('0', '21') }, 'within 20'],
  ])('%s', (_, change, words) => {
    const r = ownScene({ ...form, ...change })
    expect(r.scene).toBeNull()
    expect(r.errors.join(' ')).toContain(words)
  })
})

test('cases can be added up to 5 and removed down to 2, and stay valid', () => {
  let f = form
  for (let n = 3; n <= 5; n++) {
    f = addCase(f)
    expect(ownScene(f).scene?.departures).toHaveLength(n)
  }
  expect(addCase(f)).toBe(f)
  f = { ...f, needVan: 4, needCase: 4 }
  for (let n = 4; n >= 2; n--) {
    f = removeCase(f)
    expect(ownScene(f).scene?.departures).toHaveLength(n)
  }
  expect(removeCase(f)).toBe(f)
})

test('the largest scene we accept is still worked out quickly', () => {
  const big = addCase(addCase(addCase({ ...form, offset: { min: '0', max: '20' }, trip: { min: '0', max: '60' } })))
  const t0 = performance.now()
  const solution = solve(ownScene(big).scene!)
  sensitivity(solution)
  rankChecks(solution)
  const ms = performance.now() - t0
  console.log(`largest scene: ${solution.possibilities.length} pairs in ${Math.round(ms)} ms`)
  expect(ms).toBeLessThan(2000)
})
