import { solve } from './solve'
import type { Fact, Pairing, Range, Scene, Solution, VerdictKind } from './types'
import { verdict } from './verdict'

/**
 * settled: the same in everything that still fits.
 * ruled out: in nothing that still fits.
 * depends on the exact second: knowing the exact offset would fix it, whatever that offset is.
 * open: for at least one offset, knowing it exactly would still leave this undecided.
 */
export type Status = 'settled' | 'ruled out' | 'depends on the exact second' | 'open'

export type Conclusion =
  | ({ id: string; kind: 'pairing'; status: Status } & Pairing)
  | { id: string; kind: 'trip'; status: Status; caseId: string; seconds: number[] }

export interface Flip {
  assumption: string
  from: number
  to: number
  verdict: VerdictKind
}

export interface Sensitivity {
  conclusions: Conclusion[]
  /** One-second changes to an assumption that would change the verdict. */
  flips: Flip[]
}

function statusOf<T>(values: { offset: number; value: T }[]): Status {
  if (new Set(values.map((v) => v.value)).size === 1) return 'settled'
  const byOffset = new Map<number, Set<T>>()
  for (const { offset, value } of values) {
    byOffset.set(offset, (byOffset.get(offset) ?? new Set<T>()).add(value))
  }
  return [...byOffset.values()].every((s) => s.size === 1) ? 'depends on the exact second' : 'open'
}

function conclusionsOf({ scene, survivors }: Solution): Conclusion[] {
  if (survivors.length === 0) return []
  const pairings = scene.departures.flatMap(({ caseId }) =>
    scene.arrivals.map(({ vanId }): Conclusion => {
      const values = survivors.map((p) => ({
        offset: p.offset,
        value: p.route.pairs.some((x) => x.caseId === caseId && x.vanId === vanId),
      }))
      const status = values.some((v) => v.value) ? statusOf(values) : 'ruled out'
      return { id: `${caseId}@${vanId}`, kind: 'pairing', caseId, vanId, status }
    }),
  )
  const trips = scene.departures.map(({ caseId }): Conclusion => {
    const values = survivors.map((p) => ({
      offset: p.offset,
      value: p.trips.find((t) => t.caseId === caseId)!.seconds,
    }))
    const seconds = [...new Set(values.map((v) => v.value))].sort((a, b) => a - b)
    return { id: `trip:${caseId}`, kind: 'trip', caseId, seconds, status: statusOf(values) }
  })
  return [...pairings, ...trips]
}

/** Each range assumption in the scene, with a way to rebuild the scene around a new value. */
function assumptions(scene: Scene): { name: string; range: Range; put: (r: Range) => Scene }[] {
  const change = (fact: Fact<Range>, value: Range) => ({ ...fact, value })
  return [
    {
      name: 'trip',
      range: scene.trip.value,
      put: (r) => ({ ...scene, trip: change(scene.trip, r) }),
    },
    ...Object.entries(scene.tripByCase ?? {}).map(([id, fact]) => ({
      name: `${scene.departures.find((d) => d.caseId === id)!.label} trip`,
      range: fact.value,
      put: (r: Range) => ({ ...scene, tripByCase: { ...scene.tripByCase, [id]: change(fact, r) } }),
    })),
    {
      name: 'offset',
      range: scene.offset.value,
      put: (r) => ({ ...scene, offset: change(scene.offset, r) }),
    },
  ]
}

export function sensitivity(solution: Solution): Sensitivity {
  const now = verdict(solution).kind
  const flips: Flip[] = []
  for (const { name, range, put } of assumptions(solution.scene)) {
    for (const end of ['min', 'max'] as const) {
      for (const step of [-1, 1]) {
        const next = { ...range, [end]: range[end] + step }
        if (next.min > next.max) continue
        const then = verdict(solve(put(next))).kind
        if (then !== now) {
          flips.push({ assumption: `${name} ${end}imum`, from: range[end], to: next[end], verdict: then })
        }
      }
    }
  }
  return { conclusions: conclusionsOf(solution), flips }
}
