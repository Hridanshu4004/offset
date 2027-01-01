import { describe, expect, test } from 'vitest'
import {
  checkTitle,
  explainClaim,
  explainFlip,
  explainRuledOut,
  explainTrip,
  explainVerdict,
  outcomeText,
} from '../src/engine/explain'
import { rankChecks } from '../src/engine/nextCheck'
import { sensitivity } from '../src/engine/sensitivity'
import { solve } from '../src/engine/solve'
import { verdict } from '../src/engine/verdict'
import { offsetFromFlash, parseClock } from '../src/engine/time'
import { mainCase, secondVenue, sceneAtStep } from '../src/scenes'
import { main, second, withOffset, withTrip } from './helpers'

const KEPT = 'circle>north|stripes>south'
const CROSSED = 'circle>south|stripes>north'

const trips = (offset: number, route: string) => {
  const p = solve(main).possibilities.find((x) => x.offset === offset && x.route.id === route)!
  return { circle: p.trips[0]!.seconds, stripes: p.trips[1]!.seconds, possible: p.possible }
}

describe('main case, every offset and route', () => {
  test.each([
    [5, KEPT, 8, 7, true],
    [5, CROSSED, 11, 4, true],
    [6, KEPT, 7, 6, true],
    [6, CROSSED, 10, 3, false],
    [7, KEPT, 6, 5, true],
    [7, CROSSED, 9, 2, false],
  ])('offset %i, %s', (offset, route, circle, stripes, possible) => {
    expect(trips(offset, route)).toEqual({ circle, stripes, possible })
  })

  test('exactly six pairs are checked', () => {
    expect(solve(main).possibilities).toHaveLength(6)
  })

  test('the failed trip carries its exact reason', () => {
    const p = solve(main).possibilities.find((x) => x.offset === 6 && x.route.id === CROSSED)!
    expect(p.failures).toEqual([
      { kind: 'too_fast', caseId: 'stripes', vanId: 'north', seconds: 3, limit: 4 },
    ])
  })
})

describe('main case, verdicts', () => {
  test('before calibration: check first, crossed route survives only at 5', () => {
    const s = solve(main)
    expect(verdict(s).kind).toBe('CHECK_FIRST')
    expect(s.routes.find((r) => r.route.id === KEPT)!.possibleOffsets).toEqual([5, 6, 7])
    expect(s.routes.find((r) => r.route.id === CROSSED)!.possibleOffsets).toEqual([5])
  })

  test('exact flash gives 7: let it go', () => {
    expect(offsetFromFlash(parseClock('16:03:00'), parseClock('16:03:07'))).toBe(7)
    const s = solve(withOffset(main, 7))
    expect(verdict(s).kind).toBe('LET_IT_GO')
    expect(s.survivors.map((p) => p.route.id)).toEqual([KEPT])
  })

  test('blurred flash, 6 or 7: still let it go', () => {
    const s = solve(withOffset(main, 6, 7))
    expect(verdict(s).kind).toBe('LET_IT_GO')
    expect(s.survivors.map((p) => p.trips.map((t) => t.seconds))).toEqual([[7, 6], [6, 5]])
  })

  test('an exact offset of 5 would have settled nothing', () => {
    expect(verdict(solve(withOffset(main, 5))).kind).toBe('CHECK_FIRST')
  })

  test('minimum trip of 3 s leaves both routes open at offset 6', () => {
    const s = solve(withTrip(withOffset(main, 6), { min: 3, max: 11 }))
    expect(s.survivors).toHaveLength(2)
  })

  test('maximum trip of 10 s rules out the crossed route before calibration', () => {
    const s = solve(withTrip(main, { min: 4, max: 10 }))
    expect(s.routes.find((r) => r.route.id === CROSSED)!.possibleOffsets).toEqual([])
    expect(verdict(s).kind).toBe('LET_IT_GO')
  })

  test('nothing fits: conflict, no forced answer', () => {
    const s = solve(withOffset(main, 20))
    expect(s.survivors).toEqual([])
    expect(verdict(s).kind).toBe('CONFLICT')
  })
})

describe('second venue', () => {
  const CROSS = 'star>east|triangle>west'
  test('before calibration: both fit, crossed route at 4 and 5 only', () => {
    const s = solve(second)
    expect(verdict(s).kind).toBe('CHECK_FIRST')
    expect(s.routes.find((r) => r.route.id === CROSS)!.possibleOffsets).toEqual([4, 5])
  })

  test('calibrated to 6: recall', () => {
    const s = solve(withOffset(second, 6))
    expect(s.survivors.map((p) => p.route.id)).toEqual(['star>west|triangle>east'])
    expect(verdict(s).kind).toBe('RECALL')
    expect(explainVerdict(s)).toBe(
      'The east van does not have the star. In every route that fits, it has the triangle.',
    )
  })

  test('is labelled fictional', () => expect(secondVenue.scene.fictional).toBe(true))
})

describe('evidence steps', () => {
  test('main case', () => {
    const run = mainCase.steps.map((s) => {
      const r = solve(sceneAtStep(mainCase, s.id))
      return [s.id, r.routes.filter((x) => x.possibleOffsets.length).length, verdict(r).kind]
    })
    expect(run).toEqual([
      ['cameras', 2, 'CHECK_FIRST'],
      ['volunteer', 2, 'CHECK_FIRST'],
      ['blurred', 1, 'LET_IT_GO'],
      ['exact', 1, 'LET_IT_GO'],
    ])
  })

  test('the volunteer never changes the possibilities', () => {
    const a = solve(sceneAtStep(mainCase, 'cameras'))
    const b = solve(sceneAtStep(mainCase, 'volunteer'))
    expect(b.possibilities).toEqual(a.possibilities)
  })
})

describe('plain sentences', () => {
  const at = (id: string) => solve(sceneAtStep(mainCase, id))

  test('verdicts', () => {
    expect(explainVerdict(at('cameras'))).toBe(
      '2 routes still fit the timing, and they disagree on whether the north van has the projector.',
    )
    expect(explainVerdict(at('exact'))).toBe(
      'The north van has the projector in every route that fits.',
    )
  })

  test('what rules the other route out', () => {
    expect(explainRuledOut(at('blurred'), CROSSED)).toBe(
      'The stripes would have reached the north van in 3 s or less. The minimum is 4 s.',
    )
    expect(explainRuledOut(at('exact'), CROSSED)).toBe(
      'The stripes would have reached the north van in 2 s. The minimum is 4 s.',
    )
    expect(explainRuledOut(at('cameras'), CROSSED)).toBeNull()
  })

  test('the volunteer is undecided, then conflicts, and is never called a liar', () => {
    const before = at('volunteer')
    const after = at('exact')
    expect(explainClaim(before, before.scene.claims![0]!).status).toBe('open')
    const c = explainClaim(after, after.scene.claims![0]!)
    expect(c.status).toBe('conflicts')
    expect(c.text).toContain('conflicts with the timing')
    expect(c.text).not.toMatch(/lie|lying/i)
  })

  test('checks, flips and trip times', () => {
    const s = at('cameras')
    const [best] = rankChecks(s)
    expect(checkTitle(s.scene, best!)).toBe('Read the marking inside the north van')
    expect(best!.outcomes.map((o) => outcomeText(s.scene, best!, o))).toEqual([
      'Circle: 1 route left, let it go',
      'Stripes: 1 route left, recall it',
    ])
    const blurred = sensitivity(at('blurred'))
    expect(blurred.flips.map(explainFlip)).toEqual([
      'If the trip minimum were 3 s, not 4 s: CHECK FIRST.',
      'If the offset minimum were 5 s, not 6 s: CHECK FIRST.',
    ])
    expect(
      blurred.conclusions.flatMap((c) => (c.kind === 'trip' ? [explainTrip(main, c)] : [])),
    ).toEqual(['Circle trip: 6 or 7 s', 'Stripes trip: 5 or 6 s'])
  })
})
