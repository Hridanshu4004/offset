import { expect, test } from 'vitest'
import { solve } from '../src/engine/solve'
import { bareScene, seeded } from './helpers'

/*
 * Key finding: with shared trip limits [m, M], if any route fits then the
 * kept-order route fits at the same offset.
 *
 * Proof. Take a crossed pair: departures a <= b, arrivals x <= y (desk time),
 * with a to y and b to x. Both fit, so m <= x - b and y - a <= M.
 * Uncross to a to x and b to y:
 *   x - a >= x - b >= m   and   x - a <= y - a <= M
 *   y - b >= x - b >= m   and   y - b <= y - a <= M
 * Both new trips fit. Each swap removes at least one crossing, so repeating
 * it ends at kept order.
 */

function randomScene(r: ReturnType<typeof seeded>) {
  const n = r.int(2, 4)
  const times = (lo: number, hi: number) => Array.from({ length: n }, () => r.int(lo, hi))
  const tripMin = r.int(0, 6)
  const offMin = r.int(-3, 6)
  return bareScene(
    times(0, 10),
    times(8, 24),
    { min: offMin, max: offMin + r.int(0, 3) },
    { min: tripMin, max: tripMin + r.int(1, 10) },
  )
}

test('if any route fits, the kept-order route fits at that offset', () => {
  const r = seeded(4)
  let feasible = 0
  for (let i = 0; i < 20000; i++) {
    const scene = randomScene(r)
    const { survivors } = solve(scene)
    if (!survivors.length) continue
    feasible++
    const byTime = <T extends { time: { value: number } }>(xs: T[]) =>
      [...xs].sort((a, b) => a.time.value - b.time.value)
    const arrivals = byTime(scene.arrivals)
    const kept = new Map(byTime(scene.departures).map((d, k) => [d.caseId, arrivals[k]!.vanId]))
    const fits = new Set(
      survivors
        .filter((p) => p.trips.every((t) => kept.get(t.caseId) === t.vanId))
        .map((p) => p.offset),
    )
    for (const p of survivors) expect(fits.has(p.offset)).toBe(true)
  }
  console.log(`kept-order property: ${feasible} feasible scenes, no exception`)
  expect(feasible).toBeGreaterThan(2000)
})

test('the solver agrees with a separate brute-force count', () => {
  const r = seeded(11)
  for (let i = 0; i < 3000; i++) {
    const s = randomScene(r)
    const out = s.departures.map((d) => d.time.value)
    const inn = s.arrivals.map((a) => a.time.value)
    const { min, max } = s.trip.value
    const count = (k: number, used: number, off: number): number => {
      if (k === out.length) return 1
      let total = 0
      for (let v = 0; v < inn.length; v++) {
        const t = inn[v]! - off - out[k]!
        if (!(used & (1 << v)) && t >= min && t <= max) total += count(k + 1, used | (1 << v), off)
      }
      return total
    }
    let expected = 0
    for (let o = s.offset.value.min; o <= s.offset.value.max; o++) expected += count(0, 0, o)
    expect(solve(s).survivors.length).toBe(expected)
  }
})
