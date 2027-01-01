import { caseLabel, checkTitle, explainFlip, explainTrip, outcomeText, vanName } from '../engine/explain'
import { rankChecks } from '../engine/nextCheck'
import { sensitivity, type Status } from '../engine/sensitivity'
import type { Solution } from '../engine/types'
import { verdict } from '../engine/verdict'

const firmness = (s: Status) => (s === 'open' ? 'still open' : s)
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function Findings({ solution }: { solution: Solution }) {
  const { scene } = solution
  const { kind } = verdict(solution)
  const { conclusions, flips } = sensitivity(solution)
  const ranked = rankChecks(solution)
  const best = ranked[0]
  const clock = ranked.find((r) => r.check.kind === 'exact_offset')
  const inVan = conclusions.flatMap((c) =>
    c.kind === 'pairing' && c.vanId === scene.need.vanId && c.status !== 'ruled out' ? [c] : [],
  )

  return (
    <section className="findings">
      <h2>Best next check</h2>
      {kind === 'CHECK_FIRST' && best ? (
        <>
          <h3>{checkTitle(scene, best)}</h3>
          <ul>
            {best.outcomes.map((o) => (
              <li key={o.key}>{outcomeText(scene, best, o)}</li>
            ))}
          </ul>
          {clock && clock !== best && (
            <>
              <h3>{checkTitle(scene, clock)}</h3>
              <ul>
                {clock.outcomes.map((o) => (
                  <li key={o.key} className={o.verdict === 'CHECK_FIRST' ? 'stuck' : ''}>
                    {outcomeText(scene, clock, o)}
                  </li>
                ))}
              </ul>
            </>
          )}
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
