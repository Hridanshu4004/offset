import {
  caseName,
  driverMessage,
  explainRisk,
  explainRuledOut,
  explainVerdict,
  explainWhatIf,
  VERDICT_LABEL,
  vanName,
} from '../engine/explain'
import type { WhatIf } from '../engine/nextCheck'
import type { Solution, VerdictKind } from '../engine/types'
import { verdict } from '../engine/verdict'
import { CopyButton } from './CopyButton'

/** Each verdict has its own shape, so it never relies on colour. */
const SIGN: Record<VerdictKind, string> = {
  LET_IT_GO: 'M8 24h28M25 12l12 12-12 12',
  RECALL: 'M36 38V20a10 10 0 0 0-20 0v14M7 26l9 10 9-10',
  CHECK_FIRST: 'M17 10v28M31 10v28',
  CONFLICT: 'M11 11l26 26M37 11L11 37',
}

interface Props {
  solution: Solution
  whatIf: WhatIf | null
  onUndo: () => void
  onWorking: () => void
}

export function VerdictBar({ solution, whatIf, onUndo, onWorking }: Props) {
  const { scene } = solution
  const { kind } = verdict(solution)
  const ruledOut =
    solution.routes.length === 2 && (kind === 'LET_IT_GO' || kind === 'RECALL')
      ? solution.routes.map((r) => explainRuledOut(solution, r.route.id)).find(Boolean)
      : null
  const risk = explainRisk(solution)
  return (
    <section className={`verdict ${kind}${whatIf ? ' imagined' : ''}`} aria-live="polite">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d={SIGN[kind]} />
      </svg>
      <h2>{VERDICT_LABEL[kind]}</h2>
      <div>
        <p className="question">
          {whatIf
            ? explainWhatIf(scene, whatIf)
            : `The ${vanName(scene, scene.need.vanId)} needs the ${caseName(scene, scene.need.caseId)}. Should the manager recall it?`}
        </p>
        <p className="reason">{explainVerdict(solution)}</p>
        {ruledOut && <p className="why">What rules the other route out: {ruledOut}</p>}
        {risk && <p className="why">{risk}</p>}
      </div>
      <div className="verdict-buttons">
        {whatIf ? (
          <button type="button" onClick={onUndo}>
            Undo what-if
          </button>
        ) : (
          <CopyButton label="Driver message" text={() => driverMessage(solution)} />
        )}
        <button type="button" onClick={onWorking}>
          Show the working
        </button>
      </div>
    </section>
  )
}
