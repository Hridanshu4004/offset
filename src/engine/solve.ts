import type { Failure, Possibility, Range, Route, Scene, Solution, Trip } from './types'

export const MIN_CASES = 2
export const MAX_CASES = 5

function checkRange(name: string, { min, max }: Range) {
  if (!Number.isInteger(min) || !Number.isInteger(max)) throw new Error(`${name} must be whole seconds`)
  if (min > max) throw new Error(`${name} minimum is above its maximum`)
}

function checkScene(scene: Scene) {
  const { departures, arrivals, need } = scene
  const n = departures.length
  if (n < MIN_CASES || n > MAX_CASES) throw new Error(`Needs ${MIN_CASES} to ${MAX_CASES} cases, got ${n}`)
  if (arrivals.length !== n) throw new Error(`${n} cases left the desk but ${arrivals.length} reached the dock`)

  const caseIds = new Set(departures.map((d) => d.caseId))
  const vanIds = new Set(arrivals.map((a) => a.vanId))
  if (caseIds.size !== n || vanIds.size !== n) throw new Error('Case and van ids must be unique')
  for (const { time } of [...departures, ...arrivals]) {
    if (!Number.isInteger(time.value)) throw new Error('Times must be whole seconds')
  }

  checkRange('Offset', scene.offset.value)
  checkRange('Trip time', scene.trip.value)
  for (const [caseId, limits] of Object.entries(scene.tripByCase ?? {})) {
    if (!caseIds.has(caseId)) throw new Error(`Trip limits given for unknown case "${caseId}"`)
    checkRange(`Trip time for ${caseId}`, limits.value)
  }
  for (const p of [need, ...(scene.sightings ?? []).map((s) => s.value), ...(scene.claims ?? [])]) {
    if (!caseIds.has(p.caseId)) throw new Error(`Unknown case "${p.caseId}"`)
    if (!vanIds.has(p.vanId)) throw new Error(`Unknown van "${p.vanId}"`)
  }
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((item, i) =>
    permutations(items.filter((_, j) => j !== i)).map((rest) => [item, ...rest]),
  )
}

/** Every way to hand each case to one van. */
function allRoutes(scene: Scene): Route[] {
  return permutations(scene.arrivals.map((a) => a.vanId)).map((vans) => {
    const pairs = scene.departures.map((d, i) => ({ caseId: d.caseId, vanId: vans[i]! }))
    return { id: pairs.map((p) => `${p.caseId}>${p.vanId}`).sort().join('|'), pairs }
  })
}

function check(scene: Scene, route: Route, offset: number): Possibility {
  const failures: Failure[] = []
  const trips = route.pairs.map(({ caseId, vanId }): Trip => {
    const left = scene.departures.find((d) => d.caseId === caseId)!.time.value
    const reached = scene.arrivals.find((a) => a.vanId === vanId)!.time.value
    const limits = (scene.tripByCase?.[caseId] ?? scene.trip).value
    const seconds = reached - offset - left
    if (seconds < limits.min) failures.push({ kind: 'too_fast', caseId, vanId, seconds, limit: limits.min })
    if (seconds > limits.max) failures.push({ kind: 'too_slow', caseId, vanId, seconds, limit: limits.max })
    const seen = scene.sightings?.find((s) => s.value.vanId === vanId && s.value.caseId !== caseId)
    if (seen) failures.push({ kind: 'contradicts_sighting', caseId, vanId, seenCaseId: seen.value.caseId })
    return { caseId, vanId, seconds, limits }
  })
  return { offset, route, trips, possible: failures.length === 0, failures }
}

/** Check every (offset, route) pair. Nothing is guessed and nothing is skipped. */
export function solve(scene: Scene): Solution {
  checkScene(scene)
  const routes = allRoutes(scene)
  const { min, max } = scene.offset.value
  const possibilities: Possibility[] = []
  for (let offset = min; offset <= max; offset++) {
    for (const route of routes) possibilities.push(check(scene, route, offset))
  }
  const survivors = possibilities.filter((p) => p.possible)
  return {
    scene,
    possibilities,
    survivors,
    routes: routes.map((route) => ({
      route,
      possibleOffsets: survivors.filter((p) => p.route === route).map((p) => p.offset),
    })),
  }
}

export const routesLeft = (ps: Possibility[]): number => new Set(ps.map((p) => p.route.id)).size

export const caseInVan = (p: Possibility, vanId: string): string =>
  p.route.pairs.find((x) => x.vanId === vanId)!.caseId
