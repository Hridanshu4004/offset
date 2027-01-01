import { useDialog } from './hooks'

import {
  caseLabel,
  checkTitle,
  driverMessage,
  explainFlip,
  explainTrip,
  explainVerdict,
  outcomeText,
  vanName,
} from '../engine/explain'
import { rankChecks, type WhatIf } from '../engine/nextCheck'
import { sensitivity } from '../engine/sensitivity'
import type { Solution } from '../engine/types'
import { verdict } from '../engine/verdict'
import { CopyButton } from './CopyButton'
import { WorthWaiting } from './WorthWaiting'

interface Props {
  solution: Solution
  title: string
  checks: boolean
  onClose: () => void
  onTry: ((whatIf: WhatIf) => void) | null
}

export function Findings({ solution, title, checks, onClose, onTry }: Props) {
  const dialog = useDialog()
  return (
    <dialog ref={dialog} className="review findings" aria-labelledby="detail-title" onCancel={onClose}>
      <header>
        <h2 id="detail-title">{title}</h2>
      </header>
      <div className="scroll">
        {checks ? <Checks solution={solution} onTry={onTry} /> : <Certainty solution={solution} />}
      </div>
      <footer>
        {checks && onTry && <CopyButton label="Driver message" text={() => driverMessage(solution)} />}
        <button className="main" onClick={onClose}>
          Close
        </button>
      </footer>
    </dialog>
  )
}

function Checks({ solution, onTry }: Pick<Props, 'solution' | 'onTry'>) {
  const ranked = rankChecks(solution)
  const undecided = verdict(solution).kind === 'CHECK_FIRST'
  return (
    <>
      {!undecided && <p>{explainVerdict(solution)}</p>}
      {ranked.length > 0 && (
        <p>
          {onTry
            ? 'Choose a possible result to try it. You can undo it at any time.'
            : 'Undo the current what-if to try another check.'}
        </p>
      )}
      {ranked.map((r, i) => (
        <section key={r.check.id}>
          {i === 0 && undecided && <p className="eyebrow">Best next check</p>}
          <h3>{checkTitle(solution.scene, r)}</h3>
          <ul>
            {r.outcomes.map((o) => (
              <li key={o.key}>
                <button disabled={!onTry} className="try" onClick={() => onTry?.({ check: r.check, key: o.key })}>
                  {outcomeText(solution.scene, r, o)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <WorthWaiting />
    </>
  )
}

function Certainty({ solution }: { solution: Solution }) {
  const { scene } = solution
  const { conclusions, flips } = sensitivity(solution)
  return (
    <>
      <p>{explainVerdict(solution)}</p>
      <ul className="firm">
        {conclusions.map((c) => (
          <li key={c.id}>
            {c.kind === 'trip'
              ? explainTrip(scene, c)
              : `${caseLabel(scene, c.caseId)} in the ${vanName(scene, c.vanId)}`}
            <b>{c.status === 'open' ? 'still open' : c.status}</b>
          </li>
        ))}
      </ul>
      <h3>What would change this answer?</h3>
      {flips.length ? (
        <ul>
          {flips.map((f) => (
            <li key={f.assumption + f.to}>{explainFlip(f)}</li>
          ))}
        </ul>
      ) : (
        <p>No one-second change to the trip limits or the offset.</p>
      )}
    </>
  )
}
