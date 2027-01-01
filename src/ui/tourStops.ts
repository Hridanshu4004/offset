import { explainClaim, explainFailure, explainRuledOut, explainVerdict, caseLabel, vanName } from '../engine/explain'
import type { WhatIf } from '../engine/nextCheck'
import { sensitivity } from '../engine/sensitivity'
import type { Solution } from '../engine/types'

export interface Stop {
  scene: 'main' | 'second'
  stepId: string
  offset: number
  whatIf?: WhatIf
  title: string
  /** Results in the text come from the solver. `start` is the scene before any clock check. */
  say: (now: Solution, start: Solution) => string
}

const ruledOut = (s: Solution) => s.routes.map((r) => explainRuledOut(s, r.route.id)).find(Boolean) ?? ''

export const TOUR: Stop[] = [
  {
    scene: 'main',
    stepId: 'cameras',
    offset: 5,
    title: 'Two stories fit the same photos',
    say: (now) => `The desk camera sees the stickers. The dock camera sees only plain backs. ${explainVerdict(now)}`,
  },
  {
    scene: 'main',
    stepId: 'volunteer',
    offset: 5,
    title: 'A volunteer is unsure',
    say: (now) => now.scene.claims!.map((c) => `“${c.quote}” ${explainClaim(now, c).text}`).join(' '),
  },
  {
    scene: 'main',
    stepId: 'volunteer',
    offset: 6,
    title: 'One second breaks a story',
    say: (_, start) => {
      const broken = start.possibilities.find((p) => p.offset === 6 && !p.possible)!
      const f = broken.failures[0]!
      const trip = `${caseLabel(start.scene, f.caseId)} to the ${vanName(start.scene, f.vanId)}`
      return `If the dock clock were 6 s ahead, not 5, one route could not have happened: ${trip}, ${explainFailure(start.scene, f)}. So the clocks are worth checking.`
    },
  },
  {
    scene: 'main',
    stepId: 'blurred',
    offset: 6,
    title: 'A blurred flash is enough',
    say: (now) => `${explainVerdict(now)} ${ruledOut(now)}`,
  },
  {
    scene: 'main',
    stepId: 'exact',
    offset: 7,
    title: 'What the exact second adds',
    say: (now) => {
      const trips = sensitivity(now).conclusions.flatMap((c) =>
        c.kind === 'trip' ? [`${caseLabel(now.scene, c.caseId)} ${c.seconds.join(' or ')} s`] : [],
      )
      return `The sharp flash gives the exact trip times: ${trips.join(', ')}. The verdict was already settled without it.`
    },
  },
  {
    scene: 'second',
    stepId: 'exact',
    offset: 6,
    title: 'The same solver can say recall',
    say: (now) => `New markings and a new order, in our own fictional example. ${explainVerdict(now)}`,
  },
  {
    scene: 'main',
    stepId: 'cameras',
    offset: 5,
    whatIf: { check: { id: 'sticker:north', kind: 'read_sticker', vanId: 'north' }, key: 'stripes' },
    title: 'What timing can never prove',
    say: () =>
      'When every case has the same trip limits, timing can prove the cases kept their order, but never that one ' +
      'overtook the other. Only looking inside the van can show that, as in this what-if.',
  },
]
