import { useEffect, useRef, useState } from 'react'
import {
  caseLabel,
  caseName,
  checkTitle,
  explainClaim,
  explainVerdict,
  explainWhatIf,
  VERDICT_LABEL,
  vanName,
} from '../engine/explain'
import { rankChecks, type WhatIf } from '../engine/nextCheck'
import type { Solution } from '../engine/types'
import { verdict } from '../engine/verdict'
import { DriverMessage } from './DriverMessage'
import { Glyph } from './Glyph'

interface Props {
  solution: Solution
  whatIf: WhatIf | null
  onUndo: () => void
  onCheck: () => void
}

export function VerdictBar({ solution, whatIf, onUndo, onCheck }: Props) {
  const { scene } = solution
  const { kind } = verdict(solution)
  const block = useRef<HTMLElement>(null)
  const [above, setAbove] = useState(false)
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setAbove(entry!.boundingClientRect.bottom <= 0))
    watcher.observe(block.current!)
    return () => watcher.disconnect()
  }, [])
  const best = kind === 'CHECK_FIRST' && rankChecks(solution)[0]
  return (
    <section ref={block} className={`verdict ${kind}`}>
      {above && (
        <button
          className="return-verdict"
          onClick={() => {
            block.current?.querySelector('h2')?.focus({ preventScroll: true })
            window.scrollTo(0, 0)
          }}
        >
          <span>{whatIf ? 'What if' : vanName(scene, scene.need.vanId)}</span>
          <strong>{VERDICT_LABEL[kind]}</strong>
          <span aria-hidden="true">↑</span>
        </button>
      )}
      <div className="verdict-context">
        {!whatIf && scene.id !== 'own' && (
          <p className="cargo">
            <Glyph label={caseLabel(scene, scene.need.caseId)} size={18} /> {caseName(scene, scene.need.caseId)}{' '}
            required
          </p>
        )}
        {scene.fictional && <p className="eyebrow">Our own fictional example</p>}
      </div>
      <p className="question">
        {whatIf ? explainWhatIf(scene, whatIf) : `Should we recall the ${vanName(scene, scene.need.vanId)}?`}
      </p>
      <div aria-live="polite" aria-atomic="true">
        <h2 key={kind} tabIndex={-1}>
          {VERDICT_LABEL[kind]}
        </h2>
        <p className="reason">{explainVerdict(solution)}</p>
        {scene.claims?.map((c, i) => (
          <p key={i} className="claim-result">
            {explainClaim(solution, c).text}
          </p>
        ))}
      </div>
      <div className="verdict-buttons">
        {whatIf ? (
          <button className="primary" onClick={onUndo}>
            Undo what-if
          </button>
        ) : best ? (
          <button className="primary next" onClick={onCheck}>
            {checkTitle(scene, best)}
          </button>
        ) : (
          <DriverMessage solution={solution} primary />
        )}
      </div>
    </section>
  )
}
