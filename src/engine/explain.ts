import type { Outcome, RankedCheck, WhatIf } from './nextCheck'
import type { Conclusion, Flip } from './sensitivity'
import { caseInVan, routesLeft } from './solve'
import type { Waiting } from './waiting'
import type { Claim, Failure, Scene, Solution, VerdictKind } from './types'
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

export const VERDICT_LABEL: Record<VerdictKind, string> = {
  LET_IT_GO: 'Let it go',
  RECALL: 'Recall it',
  CHECK_FIRST: 'Check first',
  CONFLICT: 'Conflict',
}

/** The one-second change that would give a different verdict. */
export function explainFlip(f: Flip): string {
  const then = VERDICT_LABEL[f.verdict].toUpperCase()
  return `If the ${f.assumption} were ${f.to} s, not ${f.from} s: ${then}.`
}

export function checkTitle(scene: Scene, { check }: RankedCheck): string {
  return check.kind === 'exact_offset'
    ? 'Pin the clock offset to the exact second'
    : `Read the marking inside the ${vanName(scene, check.vanId)}`
}

export function outcomeText(scene: Scene, { check }: RankedCheck, o: Outcome): string {
  const found = check.kind === 'exact_offset' ? `${o.key} s` : caseLabel(scene, o.key)
  const left = o.routesLeft === 1 ? '1 route left' : `${o.routesLeft} routes left`
  return `${capital(found)}: ${left}, ${VERDICT_LABEL[o.verdict].toLowerCase()}`
}

export function explainWhatIf(scene: Scene, { check, key }: WhatIf): string {
  return check.kind === 'exact_offset'
    ? `What if the dock clock turns out to be exactly ${key} s ahead?`
    : `What if someone looks and finds the ${caseLabel(scene, key)} marking in the ${vanName(scene, check.vanId)}?`
}

const offsetList = (ns: number[]): string => {
  const run = ns.length > 2 && ns.at(-1)! - ns[0]! === ns.length - 1
  return run ? `${ns[0]} to ${ns.at(-1)}` : ns.join(' or ')
}

/** What each decision risks while routes still disagree. Null once the answer is settled. */
export function explainRisk(solution: Solution): string | null {
  const { scene, survivors } = solution
  const { kind, possibleCaseIds } = verdict(solution)
  if (kind !== 'CHECK_FIRST') return null
  const { vanId, caseId } = scene.need
  const fitsAt = (right: boolean) =>
    offsetList(
      [...new Set(survivors.filter((p) => (caseInVan(p, vanId) === caseId) === right).map((p) => p.offset))].sort(
        (a, b) => a - b,
      ),
    )
  const wrong = possibleCaseIds.filter((id) => id !== caseId).map((id) => `the ${caseName(scene, id)}`)
  return (
    `Let it go now: wrong if it holds ${wrong.join(' or ')} (fits at offset ${fitsAt(false)}). ` +
    `Recall it now: a wasted trip if it holds the ${caseName(scene, caseId)} (fits at offset ${fitsAt(true)}).`
  )
}

/** A short message the manager can send to the driver. It follows the verdict and adds nothing to it. */
export function driverMessage(solution: Solution): string {
  const { scene } = solution
  const { kind, possibleCaseIds } = verdict(solution)
  const van = capital(vanName(scene, scene.need.vanId))
  const full = (id: string) => {
    const [name, label] = [caseName(scene, id), caseLabel(scene, id)]
    return name === label ? `the ${label} case` : `the ${name} (${label} marking)`
  }
  const needed = full(scene.need.caseId)
  switch (kind) {
    case 'LET_IT_GO':
      return `${van}: carry on. You have ${needed}.`
    case 'RECALL':
      return `${van}: please turn back when it is safe. You need ${needed}, but you have ${possibleCaseIds.map(full).join(' or ')}.`
    case 'CHECK_FIRST':
      return (
        `${van}: please stop when it is safe and read the marking on your case. ` +
        `If it is ${caseLabel(scene, scene.need.caseId)}, carry on. If not, turn back and call us.`
      )
    case 'CONFLICT':
      return `${van}: please stop when it is safe and call us. Our records do not agree, so tell us the marking on your case.`
  }
}

const percent = (p: number) => `${Math.round(p * 100)}%`

export function explainWaiting(w: Waiting): string {
  switch (w.kind) {
    case 'look':
      return (
        `Looking first costs least if the chance of a wrong case is between ${percent(w.from)} and ${percent(w.to)}. ` +
        'Below that, let it go. Above that, recall it.'
      )
    case 'no_look':
      return `Looking costs too much here. Let it go if the chance of a wrong case is below ${percent(w.at)}. Above that, recall it.`
    case 'never_recall':
      return 'A recall costs as much as the mistake it would fix, or more. Let it go.'
  }
}

/** What we can say about a case's trip, given how firmly it is known. */
export function explainTrip(scene: Scene, c: Extract<Conclusion, { kind: 'trip' }>): string {
  const secs = c.seconds.length > 2 ? `${c.seconds[0]} to ${c.seconds.at(-1)}` : c.seconds.join(' or ')
  return `${capital(caseLabel(scene, c.caseId))} trip: ${secs} s`
}
