import desk10 from '../../stills/desk-160210.png'
import desk14 from '../../stills/desk-160214.png'
import dock23 from '../../stills/dock-160223.png'
import dock26 from '../../stills/dock-160226.png'
import { explainClaim } from '../engine/explain'
import { formatClock } from '../engine/time'
import type { Fact, Range, Solution } from '../engine/types'
import { Glyph } from './Glyph'

const STILLS: Record<string, string> = {
  'main/circle': desk10,
  'main/stripes': desk14,
  'main/north': dock23,
  'main/south': dock26,
}

const span = ({ value: { min, max } }: Fact<Range>) =>
  min === max ? `exactly ${min} s` : max - min === 1 ? `${min} or ${max} s` : `${min} to ${max} s`

export function Evidence({ solution }: { solution: Solution }) {
  const { scene } = solution
  return (
    <section className="evidence" aria-labelledby="evidence-h">
      <h2 id="evidence-h">What the cameras show</h2>
      <p className="note">
        {scene.fictional ? 'Our own fictional example, so there are no photos.' : 'Readings entered by hand.'}
      </p>
      <ul className="stills">
        {scene.departures.map((d) => {
          const src = STILLS[`${scene.id}/${d.caseId}`]
          return (
            <li key={d.caseId}>
              {src ? (
                <img src={src} alt={`Desk camera: grey case with a ${d.label} marking`} />
              ) : (
                <div className="no-photo">
                  <Glyph label={d.label} size={40} />
                </div>
              )}
              <b>{formatClock(d.time.value)}</b>
              <span>
                <Glyph label={d.label} size={13} /> {d.label}
                {d.contents && `, ${d.contents}`}
              </span>
            </li>
          )
        })}
        {scene.arrivals.map((a) => {
          const src = STILLS[`${scene.id}/${a.vanId}`]
          return (
            <li key={a.vanId}>
              {src ? (
                <img src={src} alt={`Dock camera: plain back of a grey case by the ${a.label} door`} />
              ) : (
                <div className="no-photo">{a.label}</div>
              )}
              <b>{formatClock(a.time.value)}</b>
              <span>{a.label} van</span>
              <em>marking not visible</em>
            </li>
          )
        })}
      </ul>
      <dl>
        <dt>Dock clock ahead by</dt>
        <dd>
          {span(scene.offset)} <small>{scene.offset.source}</small>
        </dd>
        <dt>Each trip takes</dt>
        <dd>
          {span(scene.trip)} <small>{scene.trip.source}</small>
        </dd>
      </dl>
      {scene.claims?.map((c) => {
        const r = explainClaim(solution, c)
        return (
          <blockquote key={c.quote} className={r.status}>
            <p>“{c.quote}”</p>
            <footer>{r.text}</footer>
          </blockquote>
        )
      })}
    </section>
  )
}
