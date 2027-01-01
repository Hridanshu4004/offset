import { useDialog } from './hooks'
import { useState } from 'react'
import {
  caseLabel,
  caseName,
  explainFailure,
  explainClaim,
  explainRisk,
  explainRuledOut,
  explainVerdict,
  vanName,
} from '../engine/explain'
import { formatClock } from '../engine/time'
import type { Basis, Solution } from '../engine/types'
import { Glyph } from './Glyph'

const MAX_ROWS = 6
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const BASIS: Record<Basis, string> = { seen: 'seen', stated: 'told', assumed: 'what if' }

interface Props {
  start: Solution
  solution: Solution
  photos: Record<string, string>
  onClose: () => void
}

/** Every sum behind the verdict, and where each number in it came from. */
export function Working({ start, solution, photos, onClose }: Props) {
  const dialog = useDialog()

  const { scene } = solution
  const risk = explainRisk(solution)
  const ruledOut =
    solution.routes.length === 2
      ? solution.routes.map((r) => explainRuledOut(solution, r.route.id)).filter(Boolean)
      : []
  const before = start.scene.offset.value
  const now = scene.offset.value
  const offsets = Array.from({ length: before.max - before.min + 1 }, (_, i) => before.min + i)
  const [limit, setLimit] = useState(MAX_ROWS)
  const byRoute = new Map(start.possibilities.map((p) => [JSON.stringify([p.route.id, p.offset]), p]))
  const routes = [...start.routes]
    .sort((a, b) => b.possibleOffsets.length - a.possibleOffsets.length)
    .slice(0, limit)
  const left = (s: Solution) => s.routes.filter((r) => r.possibleOffsets.length > 0).length

  const typedIn = scene.id === 'own'
  const facts = [
    ...scene.departures.map((d) => ({
      key: `desk:${d.caseId}`,
      text: `${capital(d.label)}${d.contents ? ` (${d.contents})` : ''} leaves the desk at ${formatClock(d.time.value)}`,
      ...d.time,
    })),
    ...scene.arrivals.map((a) => ({
      key: `dock:${a.vanId}`,
      text: `A case reaches the ${a.label} van at ${formatClock(a.time.value)}${typedIn ? '' : '. No marking is visible'}`,
      ...a.time,
    })),
  ]
  const span = ({ min, max }: { min: number; max: number }) => (min === max ? `${min} s` : `${min} to ${max} s`)
  const given = [
    { key: 'offset', text: `The dock clock is ahead by ${span(now)}`, ...scene.offset },
    { key: 'trip', text: `Each trip takes ${span(scene.trip.value)}`, ...scene.trip },
    ...(scene.sightings ?? []).map((s) => ({
      key: 'sighting',
      text: `The ${caseLabel(scene, s.value.caseId)} marking is in the ${vanName(scene, s.value.vanId)}`,
      ...s,
    })),
  ]

  return (
    <dialog ref={dialog} className="review working" aria-labelledby="working-h" onCancel={onClose}>
      <header>
        <h2 id="working-h">Why?</h2>
      </header>
      <div className="scroll" tabIndex={0} role="group" aria-label="Working">
        <p>
          <b>{explainVerdict(solution)}</b>
        </p>
        {ruledOut.map((reason) => (
          <p key={reason}>{reason}</p>
        ))}
        {risk && <p>{risk}</p>}
        {scene.claims?.map((c, i) => (
          <blockquote key={i}>
            “{c.quote}” {explainClaim(solution, c).text}
          </blockquote>
        ))}
        <h3>Show the working</h3>
        <p>The offset is how far the dock clock is ahead. Trip time = dock time − offset − desk time.</p>
        <p>
          Routes that fit at first: {left(start)}. With this evidence: {left(solution)}.
        </p>
        <div className="wide" role="region" aria-label="All clock offsets" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Route</th>
                {offsets.map((o) => (
                  <th key={o} scope="col">
                    Offset {o} s{(o < now.min || o > now.max) && <small>ruled out by the evidence</small>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {routes.map(({ route }) => (
                <tr key={route.id}>
                  <th scope="row">
                    {route.pairs.map((p) => (
                      <div key={p.caseId}>
                        <Glyph label={caseLabel(scene, p.caseId)} /> {caseLabel(scene, p.caseId)} to{' '}
                        {vanName(scene, p.vanId)}
                      </div>
                    ))}
                  </th>
                  {offsets.map((o) => {
                    const p = byRoute.get(JSON.stringify([route.id, o]))!
                    const out = o < now.min || o > now.max
                    return (
                      <td key={o} className={`${p.possible ? 'fits' : 'fails'}${out ? ' out' : ''}`}>
                        <span className="column-title">
                          Offset {o} s{out && ' · ruled out by the evidence'}
                        </span>
                        <b>{p.possible ? '✓ Fits' : '✕ Impossible'}</b>
                        {p.trips.map((t) => {
                          const from = scene.departures.find((d) => d.caseId === t.caseId)!.time.value
                          const to = scene.arrivals.find((a) => a.vanId === t.vanId)!.time.value
                          const why = p.failures.filter((f) => f.caseId === t.caseId)
                          return (
                            <div key={t.caseId}>
                              {formatClock(to)} − {o} − {formatClock(from)} = <b>{t.seconds} s</b>
                              {why.map((f) => (
                                <em key={f.kind}>{explainFailure(scene, f)}</em>
                              ))}
                            </div>
                          )
                        })}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {start.routes.length > routes.length && (
          <p className="note">
            {routes.length} of {start.routes.length} routes are listed, those that fit at the most offsets first.
            The verdict uses them all. <button onClick={() => setLimit(limit + MAX_ROWS)}>Show more routes</button>
          </p>
        )}
        <div className="sources">
          <section>
            <h3>{typedIn ? 'The times you typed' : 'What the images show'}</h3>
            <ul>
              {facts.map((f) => (
                <li key={f.key}>
                  {photos[f.key] && (
                    <a href={photos[f.key]} target="_blank" rel="noreferrer">
                      <img src={photos[f.key]} alt={`Open the photo behind: ${f.text}`} />
                    </a>
                  )}
                  <span>
                    {f.text}. <small>{f.source}</small>
                  </span>
                  <i>{BASIS[f.basis]}</i>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3>What limits the timing</h3>
            <ul>
              {given.map((f) => (
                <li key={f.key + f.text}>
                  <span>
                    {f.text}. <small>{f.source}</small>
                  </span>
                  <i>{BASIS[f.basis]}</i>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3>What the van needs</h3>
            <p>
              The {vanName(scene, scene.need.vanId)} needs the {caseName(scene, scene.need.caseId)}.
            </p>
          </section>
        </div>
      </div>
      <footer>
        <button type="button" className="main" onClick={onClose}>
          Close
        </button>
      </footer>
    </dialog>
  )
}
