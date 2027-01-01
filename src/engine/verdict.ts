import { caseInVan } from './solve'
import type { Pairing, Possibility, Solution, VerdictKind } from './types'

export function verdictFor(survivors: Possibility[], need: Pairing): VerdictKind {
  if (survivors.length === 0) return 'CONFLICT'
  const right = survivors.filter((p) => caseInVan(p, need.vanId) === need.caseId).length
  if (right === survivors.length) return 'LET_IT_GO'
  return right === 0 ? 'RECALL' : 'CHECK_FIRST'
}

export interface Verdict {
  kind: VerdictKind
  /** Every case that could be in the van we are asked about. */
  possibleCaseIds: string[]
}

export function verdict({ survivors, scene }: Solution): Verdict {
  return {
    kind: verdictFor(survivors, scene.need),
    possibleCaseIds: [...new Set(survivors.map((p) => caseInVan(p, scene.need.vanId)))],
  }
}
