import { routesLeft } from './solve'
import type { Claim, Failure, Scene, Solution } from './types'
import { verdict } from './verdict'

/* Every sentence here is a template filled from solver output. No language model. */

export const caseLabel = (scene: Scene, caseId: string): string =>
  scene.departures.find((d) => d.caseId === caseId)!.label

/** "projector" when we know what is inside, otherwise the marking. */
export const caseName = (scene: Scene, caseId: string): string => {
  const d = scene.departures.find((x) => x.caseId === caseId)!
  return d.contents ?? d.label
}

export const vanName = (scene: Scene, vanId: string): string =>
  `${scene.arrivals.find((a) => a.vanId === vanId)!.label} van`

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function explainVerdict(solution: Solution): string {
  const { scene, survivors } = solution
  const { kind, possibleCaseIds } = verdict(solution)
  const van = `the ${vanName(scene, scene.need.vanId)}`
  const item = `the ${caseName(scene, scene.need.caseId)}`
  switch (kind) {
    case 'LET_IT_GO':
      return `${capital(van)} has ${item} in every route that fits.`
    case 'RECALL': {
      const held = possibleCaseIds.map((id) => `the ${caseName(scene, id)}`).join(' or ')
      return `${capital(van)} does not have ${item}. In every route that fits, it has ${held}.`
    }
    case 'CHECK_FIRST':
      return `${routesLeft(survivors)} routes still fit the timing, and they disagree on whether ${van} has ${item}.`
    case 'CONFLICT':
      return 'No route fits. At least one reading or assumption must be wrong.'
  }
}

/** Short label for a broken line on the chart. */
export function explainFailure(scene: Scene, f: Failure): string {
  if (f.kind === 'contradicts_sighting') {
    return `the ${caseLabel(scene, f.seenCaseId)} marking was seen in the ${vanName(scene, f.vanId)}`
  }
  return f.kind === 'too_fast'
    ? `${f.seconds} s, minimum is ${f.limit} s`
    : `${f.seconds} s, maximum is ${f.limit} s`
}

/** Why a route cannot have happened, or null if it still can. */
export function explainRuledOut({ scene, possibilities }: Solution, routeId: string): string | null {
  const tried = possibilities.filter((p) => p.route.id === routeId)
  if (tried.length === 0) throw new Error(`Unknown route "${routeId}"`)
  if (tried.some((p) => p.possible)) return null

  // Prefer one trip that fails the same way at every offset.
  for (const first of tried[0]!.failures) {
    const same = tried.flatMap((p) =>
      p.failures.filter((f) => f.kind === first.kind && f.caseId === first.caseId),
    )
    if (same.length !== tried.length) continue
    if (first.kind === 'contradicts_sighting') return `${capital(explainFailure(scene, first))}.`
    const secs = same.flatMap((f) => ('seconds' in f ? [f.seconds] : []))
    const fast = first.kind === 'too_fast'
    const worst = fast ? Math.max(...secs) : Math.min(...secs)
    const tail = new Set(secs).size === 1 ? '' : fast ? ' or less' : ' or more'
    return (
      `The ${caseLabel(scene, first.caseId)} would have reached the ${vanName(scene, first.vanId)} in ` +
      `${worst} s${tail}. The ${fast ? 'minimum' : 'maximum'} is ${first.limit} s.`
    )
  }
  return tried
    .map((p) => {
      const f = p.failures[0]!
      return `At offset ${p.offset}, ${caseLabel(scene, f.caseId)} to ${vanName(scene, f.vanId)}: ${explainFailure(scene, f)}.`
    })
    .join(' ')
}

export interface ClaimResult {
  status: 'agrees' | 'conflicts' | 'open' | 'no result'
  text: string
}

/** Compare a person's statement with the result. The result never depends on it. */
export function explainClaim({ scene, survivors }: Solution, claim: Claim): ClaimResult {
  const evidence = scene.sightings?.length ? 'evidence' : 'timing'
  const says = `${capital(claim.speaker)}'s statement`
  const agree = survivors.filter((p) =>
    p.route.pairs.some((x) => x.caseId === claim.caseId && x.vanId === claim.vanId),
  ).length
  if (survivors.length === 0) {
    return { status: 'no result', text: `${says} cannot be compared, because no route fits.` }
  }
  if (agree === 0) return { status: 'conflicts', text: `${says} conflicts with the ${evidence}.` }
  if (agree === survivors.length) return { status: 'agrees', text: `${says} agrees with the ${evidence}.` }
  return { status: 'open', text: `${says} fits some routes and not others. It removes none of them.` }
}
