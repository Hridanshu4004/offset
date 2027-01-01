import { caseLabel, checkTitle, explainFlip, explainTrip, outcomeText, vanName } from '../engine/explain'
import { rankChecks, type RankedCheck, type WhatIf } from '../engine/nextCheck'
import { sensitivity, type Status } from '../engine/sensitivity'
import type { Solution } from '../engine/types'
import { verdict } from '../engine/verdict'
import { WorthWaiting } from './WorthWaiting'

const firmness = (s: Status) => (s === 'open' ? 'still open' : s)
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

interface Props {
  solution: Solution
  onTry: (whatIf: WhatIf) => void
}

export function Findings({ solution, onTry }: Props) {
  const { scene } = solution
  const { kind } = verdict(solution)
  const { conclusions, flips } = sensitivity(solution)
  const ranked = rankChecks(solution)
  const best = ranked[0]
  const clock = ranked.find((r) => r.check.kind === 'exact_offset')
  const inVan = conclusions.flatMap((c) =>
    c.kind === 'pairing' && c.vanId === scene.need.vanId && c.status !== 'ruled out' ? [c] : [],
  )

  const outcomes = (ranked: RankedCheck) => (
    <>
      <h3>{checkTitle(scene, ranked)}</h3>
      <ul>
        {ranked.outcomes.map((o) => (
          <li key={o.key} className={o.verdict === 'CHECK_FIRST' ? 'stuck' : ''}>
            <button type="button" className="try" onClick={() => onTry({ check: ranked.check, key: o.key })}>
              {outcomeText(scene, ranked, o)}
            </button>
          </li>
        ))}
      </ul>
    </>
  )

  return (
    <section className="findings">
      <h2>Best next check</h2>
      {kind === 'CHECK_FIRST' && best ? (
        <>
          <p className="note">Choose a result to see what it would decide.</p>
          {outcomes(best)}
          {clock && clock !== best && outcomes(clock)}
          <WorthWaiting />
        </>
      ) : kind === 'CONFLICT' ? (
        <p>Recheck the readings and limits. Something entered is wrong.</p>
      ) : (
        <p>None needed. The evidence already decides this.</p>
      )}

      <h2>How firm is this?</h2>
      <ul className="firm">
        {inVan.map((c) => (
          <li key={c.id}>
            {capital(caseLabel(scene, c.caseId))} in the {vanName(scene, c.vanId)} <b>{firmness(c.status)}</b>
          </li>
        ))}
        {conclusions.map(
          (c) =>
            c.kind === 'trip' && (
              <li key={c.id}>
                {explainTrip(scene, c)} <b>{firmness(c.status)}</b>
              </li>
            ),
        )}
      </ul>

      <h2>What would change this answer</h2>
      {flips.length ? (
        <ul>
          {flips.map((f) => (
            <li key={`${f.assumption}${f.to}`}>{explainFlip(f)}</li>
          ))}
        </ul>
      ) : (
        <p>No one-second change to the trip limits or the offset.</p>
      )}
    </section>
  )
}
