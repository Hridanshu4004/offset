import type { Range, Scene } from '../src/engine/types'
import { mainCase, secondVenue } from '../src/scenes'

export { seeded } from '../bench/random'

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
