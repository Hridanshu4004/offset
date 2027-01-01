import { checkTitle, driverMessage, explainVerdict, explainWhatIf, VERDICT_LABEL, vanName } from '../engine/explain'
import { rankChecks, type WhatIf } from '../engine/nextCheck'
import type { Solution } from '../engine/types'
import { verdict } from '../engine/verdict'
import { CopyButton } from './CopyButton'

interface Props {
  solution: Solution
  whatIf: WhatIf | null
  onUndo: () => void
  onWorking: () => void
  onCheck: () => void
}

export function VerdictBar({ solution, whatIf, onUndo, onCheck, onWorking }: Props) {
  const { scene } = solution
  const { kind } = verdict(solution)
  const best = kind === 'CHECK_FIRST' && rankChecks(solution)[0]
  return (
    <section className={`verdict ${kind}`}>
      {scene.fictional && <p className="eyebrow">Our own fictional example</p>}
      <p className="question">
        {whatIf ? explainWhatIf(scene, whatIf) : `Should we recall the ${vanName(scene, scene.need.vanId)}?`}
      </p>
      <div aria-live="polite" aria-atomic="true">
        <h2 key={kind}>{VERDICT_LABEL[kind]}</h2>
        <p className="reason">{explainVerdict(solution)}</p>
      </div>
      <div className="verdict-buttons">
        {whatIf ? (
          <button className="primary" onClick={onUndo}>Undo what-if</button>
        ) : best ? (
          <button className="primary next" onClick={onCheck}>{checkTitle(scene, best)}</button>
        ) : (
          <CopyButton className="primary" label="Driver message" text={() => driverMessage(solution)} />
        )}
        <button className="link" onClick={onWorking}>Show the working</button>
      </div>
    </section>
  )
}
