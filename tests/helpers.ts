import type { Range, Scene } from '../src/engine/types'
import { mainCase, secondVenue } from '../src/scenes'

export const main = mainCase.scene
export const second = secondVenue.scene

export const withOffset = (scene: Scene, min: number, max = min): Scene => ({
  ...scene,
  offset: { value: { min, max }, basis: 'assumed', source: 'test' },
})

export const withTrip = (scene: Scene, trip: Range): Scene => ({
  ...scene,
  trip: { ...scene.trip, value: trip },
})

/** Seeded generator so every run checks the same scenes. */
export function seeded(seed: number) {
  let s = seed >>> 0
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return { int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)) }
}

/** Small scene from bare numbers, for generated tests. */
export function bareScene(out: number[], inn: number[], offset: Range, trip: Range): Scene {
  const seen = (value: number) => ({ value, basis: 'seen' as const, source: 'test' })
  return {
    id: 'generated',
    title: 'Generated',
    departures: out.map((t, i) => ({ caseId: `c${i}`, label: `case ${i}`, time: seen(t) })),
    arrivals: inn.map((t, i) => ({ vanId: `v${i}`, label: `van ${i}`, time: seen(t) })),
    offset: { value: offset, basis: 'assumed', source: 'test' },
    trip: { value: trip, basis: 'assumed', source: 'test' },
    need: { vanId: 'v0', caseId: 'c0' },
  }
}
