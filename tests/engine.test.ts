import { describe, expect, test } from 'vitest'
import { rankChecks } from '../src/engine/nextCheck'
import { sensitivity } from '../src/engine/sensitivity'
import { solve } from '../src/engine/solve'
import { formatClock, parseClock } from '../src/engine/time'
import { verdict } from '../src/engine/verdict'
import { bareScene, main, withOffset } from './helpers'

describe('input checks', () => {
  const trip = { min: 4, max: 11 }
  const off = { min: 0, max: 0 }
  test.each([
    ['one case', bareScene([0], [5], off, trip)],
    ['six cases', bareScene([0, 1, 2, 3, 4, 5], [5, 6, 7, 8, 9, 10], off, trip)],
    ['unequal counts', bareScene([0, 1], [5], off, trip)],
    ['fractional time', bareScene([0, 1.5], [5, 6], off, trip)],
    ['reversed offset', bareScene([0, 1], [5, 6], { min: 2, max: 1 }, trip)],
    ['reversed trip', bareScene([0, 1], [5, 6], off, { min: 9, max: 4 })],
  ])('rejects %s', (_, scene) => expect(() => solve(scene)).toThrow())

  test('accepts five cases', () => {
    expect(solve(bareScene([0, 1, 2, 3, 4], [6, 7, 8, 9, 10], off, trip)).possibilities).toHaveLength(120)
  })

  test('clock text round-trips and bad text is refused', () => {
    expect(formatClock(parseClock('16:02:10'))).toBe('16:02:10')
    for (const bad of ['16:2:10', '24:00:00', '16:60:00', 'noon']) {
      expect(() => parseClock(bad)).toThrow()
    }
  })
})

describe('identity evidence and per-case limits', () => {
  const seen = (vanId: string, caseId: string) => ({
    ...main,
    sightings: [{ value: { vanId, caseId }, basis: 'seen' as const, source: 'sticker read in van' }],
  })

  test('a sticker in the north van settles it either way', () => {
    expect(verdict(solve(seen('north', 'circle'))).kind).toBe('LET_IT_GO')
    expect(verdict(solve(seen('north', 'stripes'))).kind).toBe('RECALL')
  })

  test('a sticker that the timing forbids is a conflict', () => {
    expect(verdict(solve(withOffset(seen('north', 'stripes'), 7))).kind).toBe('CONFLICT')
  })

  test('different limits per case can prove an overtake', () => {
    const scene = bareScene([0, 2], [5, 12], { min: 0, max: 0 }, { min: 1, max: 20 })
    scene.tripByCase = {
      c0: { value: { min: 10, max: 20 }, basis: 'assumed', source: 'slow case' },
      c1: { value: { min: 1, max: 4 }, basis: 'assumed', source: 'fast case' },
    }
    expect(solve(scene).survivors.map((p) => p.route.id)).toEqual(['c0>v1|c1>v0'])
  })
})

describe('next check', () => {
  test('reading a sticker beats the clock check, whose worst case settles nothing', () => {
    const checks = rankChecks(solve(main))
    expect(checks.map((c) => [c.check.id, c.worstRoutesLeft])).toEqual([
      ['sticker:north', 1],
      ['sticker:south', 1],
      ['offset', 2],
    ])
    expect(checks[2]!.outcomes.map((o) => [o.key, o.routesLeft, o.verdict])).toEqual([
      ['5', 2, 'CHECK_FIRST'],
      ['6', 1, 'LET_IT_GO'],
      ['7', 1, 'LET_IT_GO'],
    ])
    expect(checks[0]!.outcomes.map((o) => [o.key, o.verdict])).toEqual([
      ['circle', 'LET_IT_GO'],
      ['stripes', 'RECALL'],
    ])
  })
})

describe('sensitivity', () => {
  const status = (min: number, max: number) =>
    Object.fromEntries(
      sensitivity(solve(withOffset(main, min, max))).conclusions.map((c) => [c.id, c.status]),
    )

  test('blurred: the case is settled, the trip times depend on the second', () => {
    expect(status(6, 7)).toEqual({
      'circle@north': 'settled',
      'circle@south': 'ruled out',
      'stripes@north': 'ruled out',
      'stripes@south': 'settled',
      'trip:circle': 'depends on the exact second',
      'trip:stripes': 'depends on the exact second',
    })
  })

  test('exact: everything is settled', () => {
    expect(status(7, 7)['trip:circle']).toBe('settled')
  })

  test('before calibration: open, because offset 5 would not decide it', () => {
    expect(status(5, 7)['circle@north']).toBe('open')
  })

  test('names the assumptions that flip the verdict', () => {
    const flips = (min: number, max: number) =>
      sensitivity(solve(withOffset(main, min, max))).flips.map((f) => [f.assumption, f.to, f.verdict])
    expect(flips(5, 7)).toEqual([
      ['trip minimum', 5, 'LET_IT_GO'],
      ['trip maximum', 10, 'LET_IT_GO'],
      ['offset minimum', 6, 'LET_IT_GO'],
    ])
    expect(flips(6, 7)).toEqual([
      ['trip minimum', 3, 'CHECK_FIRST'],
      ['offset minimum', 5, 'CHECK_FIRST'],
    ])
    expect(flips(7, 7)).toEqual([])
  })
})
