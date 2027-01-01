import { caseName, explainRuledOut, explainVerdict, VERDICT_LABEL, vanName } from '../engine/explain'
import type { Solution, VerdictKind } from '../engine/types'
import { verdict } from '../engine/verdict'

/** Each verdict has its own shape, so it never relies on colour. */
const SIGN: Record<VerdictKind, string> = {
  LET_IT_GO: 'M8 24h28M25 12l12 12-12 12',
  RECALL: 'M36 38V20a10 10 0 0 0-20 0v14M7 26l9 10 9-10',
  CHECK_FIRST: 'M17 10v28M31 10v28',
  CONFLICT: 'M11 11l26 26M37 11L11 37',
}

export function VerdictBar({ solution }: { solution: Solution }) {
  const { scene } = solution
  const { kind } = verdict(solution)
  const ruledOut =
    solution.routes.length === 2 && (kind === 'LET_IT_GO' || kind === 'RECALL')
      ? solution.routes.map((r) => explainRuledOut(solution, r.route.id)).find(Boolean)
      : null
  return (
    <section className={`verdict ${kind}`} aria-live="polite">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d={SIGN[kind]} />
      </svg>
      <h2>{VERDICT_LABEL[kind]}</h2>
      <div>
        <p className="question">
          The {vanName(scene, scene.need.vanId)} needs the {caseName(scene, scene.need.caseId)}. Should the
          manager recall it?
        </p>
        <p className="reason">{explainVerdict(solution)}</p>
        {ruledOut && <p className="why">What rules the other route out: {ruledOut}</p>}
      </div>
    </section>
  )
}
