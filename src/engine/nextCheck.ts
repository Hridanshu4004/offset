import { caseInVan, routesLeft } from './solve'
import type { Possibility, Scene, Solution, VerdictKind } from './types'
import { verdictFor } from './verdict'

export type Check =
  | { id: string; kind: 'exact_offset' }
  | { id: string; kind: 'read_sticker'; vanId: string }

export interface Outcome {
  /** The offset in seconds, or the case id read from the sticker. */
  key: string
  routesLeft: number
  verdict: VerdictKind
}

export interface RankedCheck {
  check: Check
  outcomes: Outcome[]
  worstRoutesLeft: number
  /** True when every outcome ends in LET_IT_GO or RECALL. */
  alwaysDecides: boolean
}

export function availableChecks({ scene }: Solution): Check[] {
  const { min, max } = scene.offset.value
  const read = new Set((scene.sightings ?? []).map((s) => s.value.vanId))
  return [
    ...(max > min ? [{ id: 'offset', kind: 'exact_offset' } as const] : []),
    ...scene.arrivals
      .filter((a) => !read.has(a.vanId))
      .map((a) => ({ id: `sticker:${a.vanId}`, kind: 'read_sticker', vanId: a.vanId }) as const),
  ]
}

/** A check and the result we imagine it giving. */
export interface WhatIf {
  check: Check
  /** Same meaning as Outcome.key. */
  key: string
}

/** The scene as it would be if the check gave this result. */
export function afterCheck(scene: Scene, { check, key }: WhatIf): Scene {
  const imagined = { basis: 'assumed' as const, source: 'What if' }
  if (check.kind === 'exact_offset') {
    return { ...scene, offset: { ...imagined, value: { min: Number(key), max: Number(key) } } }
  }
  const sighting = { ...imagined, value: { caseId: key, vanId: check.vanId } }
  return { ...scene, sightings: [...(scene.sightings ?? []), sighting] }
}

/**
 * Split what is still possible by each check's outcome. Checks that decide whatever they
 * find come first, then those that leave the fewest routes in the worst case.
 * No probabilities: we have no basis for any.
 */
export function rankChecks(solution: Solution, checks = availableChecks(solution)): RankedCheck[] {
  const { scene, survivors } = solution
  if (survivors.length === 0) return []

  const ranked = checks.map((check): RankedCheck => {
    const groups = new Map<string, Possibility[]>()
    for (const p of survivors) {
      const key = check.kind === 'exact_offset' ? String(p.offset) : caseInVan(p, check.vanId)
      groups.set(key, [...(groups.get(key) ?? []), p])
    }
    const outcomes = [...groups].map(([key, ps]) => ({
      key,
      routesLeft: routesLeft(ps),
      verdict: verdictFor(ps, scene.need),
    }))
    return {
      check,
      outcomes,
      worstRoutesLeft: Math.max(...outcomes.map((o) => o.routesLeft)),
      alwaysDecides: outcomes.every((o) => o.verdict !== 'CHECK_FIRST'),
    }
  })

  // Ties go to the van we are asked about.
  const isNeeded = (r: RankedCheck) =>
    r.check.kind === 'read_sticker' && r.check.vanId === scene.need.vanId
  return ranked.sort(
    (a, b) =>
      Number(b.alwaysDecides) - Number(a.alwaysDecides) ||
      a.worstRoutesLeft - b.worstRoutesLeft ||
      Number(isNeeded(b)) - Number(isNeeded(a)),
  )
}
