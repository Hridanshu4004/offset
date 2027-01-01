import { describe, expect, test } from 'vitest'
import { makeTrial } from '../bench/benchmark'
import { seeded } from '../bench/random'
import { explainRisk, explainWhatIf } from '../src/engine/explain'
import { afterCheck, rankChecks } from '../src/engine/nextCheck'
import { solve } from '../src/engine/solve'
import { verdict } from '../src/engine/verdict'
import { mainCase, sceneAtStep, secondVenue } from '../src/scenes'
import { TOUR } from '../src/ui/tourStops'
import { main, withOffset } from './helpers'

const scenes = (seed: number, n: number) => {
  const r = seeded(seed)
  return Array.from({ length: n }, () => makeTrial(r, 0).scene)
}

test('trying a result out gives exactly the routes and verdict that were promised', () => {
  let tried = 0
  for (const scene of [main, ...scenes(21, 400)]) {
    for (const { check, outcomes } of rankChecks(solve(scene))) {
      for (const o of outcomes) {
        const after = solve(afterCheck(scene, { check, key: o.key }))
        expect(verdict(after).kind).toBe(o.verdict)
        expect(after.routes.filter((r) => r.possibleOffsets.length).length).toBe(o.routesLeft)
        tried++
      }
    }
  }
  expect(tried).toBeGreaterThan(1000)
})

test('a check that always decides is never ranked below one that might not', () => {
  for (const scene of scenes(77, 1500)) {
    const ranked = rankChecks(solve(scene)).map((c) => c.alwaysDecides)
    expect(ranked).toEqual([...ranked].sort((a, b) => Number(b) - Number(a)))
  }
})

describe('what deciding now would risk', () => {
  test('main case: the wrong story fits at one offset, the right one at all three', () => {
    expect(explainRisk(solve(main))).toBe(
      'Let it go now: wrong if it holds the sound mixer (fits at offset 5). ' +
        'Recall it now: a wasted trip if it holds the projector (fits at offset 5 to 7).',
    )
  })
  test('nothing is said once the answer is settled or nothing fits', () => {
    expect(explainRisk(solve(withOffset(main, 6, 7)))).toBeNull()
    expect(explainRisk(solve(withOffset(main, 40)))).toBeNull()
  })
})

describe('walkthrough', () => {
  const stops = TOUR.map((stop) => {
    const file = stop.scene === 'main' ? mainCase : secondVenue
    const scene = sceneAtStep(file, stop.stepId)
    const now = solve(stop.whatIf ? afterCheck(scene, stop.whatIf) : scene)
    const start = solve(file.scene)
    return { stop, now, start, text: stop.say(now, start) }
  })

  test('each stop shows the verdict its text describes', () => {
    expect(stops.map((s) => verdict(s.now).kind)).toEqual([
      'CHECK_FIRST',
      'CHECK_FIRST',
      'CHECK_FIRST',
      'LET_IT_GO',
      'LET_IT_GO',
      'RECALL',
      'RECALL',
    ])
    for (const { stop, now } of stops) {
      const { min, max } = (stop.stepId === 'volunteer' ? main : now.scene).offset.value
      expect(stop.offset).toBeGreaterThanOrEqual(min)
      expect(stop.offset).toBeLessThanOrEqual(max)
    }
  })
  test('the key facts are in the text', () => {
    expect(stops[1]!.text).toContain('removes none')
    expect(stops[2]!.text).toContain('3 s, minimum is 4 s')
    expect(stops[3]!.text).toContain('3 s or less')
    expect(stops[4]!.text).toContain('circle 6 s, stripes 5 s')
  })
  test('the last stop is one of the checks the app really offers', () => {
    const { whatIf } = TOUR.at(-1)!
    expect(rankChecks(solve(main)).map((r) => r.check)).toContainEqual(whatIf!.check)
    expect(explainWhatIf(main, whatIf!)).toContain('stripes marking in the north van')
  })
})
