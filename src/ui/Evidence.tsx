import { explainClaim } from '../engine/explain'
import { formatClock } from '../engine/time'
import type { Fact, Range, Solution } from '../engine/types'
import { Glyph } from './Glyph'

const span = ({ value: { min, max } }: Fact<Range>) =>
  min === max ? `exactly ${min} s` : max - min === 1 ? `${min} or ${max} s` : `${min} to ${max} s`

interface Props {
  solution: Solution
  /** Photo for each case id and van id. Empty when there are none. */
  photos: Record<string, string>
  /** Where the readings really came from. */
  origin: string
  onReview?: (() => void) | undefined
  reviewLabel: string
}

export function Evidence({ solution, photos, origin, onReview, reviewLabel }: Props) {
  const { scene } = solution
  return (
    <section className="evidence" aria-labelledby="evidence-h">
      <h2 id="evidence-h">What the cameras show</h2>
      <p className="note">
        {origin}{' '}
        {onReview && (
          <button type="button" className="link" onClick={onReview}>
            {reviewLabel}
          </button>
        )}
      </p>
      <ul className="stills">
        {scene.departures.map((d) => {
          const src = photos[d.caseId]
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
          const src = photos[a.vanId]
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
      {scene.claims?.map((c, i) => {
        const r = explainClaim(solution, c)
        return (
          <blockquote key={i} className={r.status}>
            <p>“{c.quote}”</p>
            <footer>{r.text}</footer>
          </blockquote>
        )
      })}
    </section>
  )
}
