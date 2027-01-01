/*
 * When is one more look worth the delay? The costs come from the manager, in any one unit.
 * We do not know how likely the wrong case is, so this never assumes a chance. It says
 * which chances would make each choice the cheapest.
 *
 * With p = the chance that the van holds the wrong case:
 *   let it go now      costs p * wrongDelivery
 *   recall it now      costs recall
 *   look, then decide  costs look + p * recall
 */

export interface Costs {
  wrongDelivery: number
  recall: number
  look: number
}

export type Waiting =
  /** Looking first is cheapest when p is between `from` and `to`. */
  | { kind: 'look'; from: number; to: number }
  /** Looking costs too much. Let it go below `at`, recall it above. */
  | { kind: 'no_look'; at: number }
  /** A recall costs at least as much as the mistake it would fix. */
  | { kind: 'never_recall' }

export function whenToLook({ wrongDelivery, recall, look }: Costs): Waiting {
  if (![wrongDelivery, recall, look].every(Number.isFinite) || wrongDelivery <= 0 || recall <= 0 || look < 0) {
    throw new Error('Costs must be numbers above 0. The look may cost 0.')
  }
  if (recall >= wrongDelivery) return { kind: 'never_recall' }
  const from = look / (wrongDelivery - recall)
  const to = 1 - look / recall
  return from < to ? { kind: 'look', from, to } : { kind: 'no_look', at: recall / wrongDelivery }
}
