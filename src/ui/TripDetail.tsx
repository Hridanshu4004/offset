import { explainFailure, vanName } from '../engine/explain'
import { formatClock } from '../engine/time'
import type { Possibility, Solution } from '../engine/types'
import { Glyph } from './Glyph'
import { useDialog } from './hooks'

interface Props {
  start: Solution
  solution: Solution
  active: Possibility
  caseId: string
  photos: Record<string, string>
  onClose: () => void
  onPreview: (offset: number) => void
}

/** Compare the same pairing at each clock setting, using the solver's existing trials. */
export function TripDetail({ start, solution, active, caseId, photos, onClose, onPreview }: Props) {
  const dialog = useDialog()
  const { scene } = start
  const trip = active.trips.find((t) => t.caseId === caseId)!
  const desk = scene.departures.find((d) => d.caseId === caseId)!
  const dock = scene.arrivals.find((a) => a.vanId === trip.vanId)!
  const van = vanName(scene, dock.vanId)
  const label = desk.label.charAt(0).toUpperCase() + desk.label.slice(1)
  const allowed = solution.scene.offset.value
  const trials = start.possibilities.filter((p) => p.route.id === active.route.id)
  const story = start.routes.findIndex((r) => r.route.id === active.route.id)
  return (
    <dialog className="review trip-detail" ref={dialog} onCancel={onClose} aria-labelledby="trip-heading">
      <header>
        <p className="eyebrow">{start.routes.length === 2 ? `Story ${story ? 'B' : 'A'}` : `Route ${story + 1}`}</p>
        <h2 id="trip-heading">
          <Glyph label={desk.label} size={22} /> {label} to the {van}
        </h2>
      </header>
      <div className="scroll">
        <div className="pairing">
          <figure>
            {photos[`desk:${caseId}`] && <img src={photos[`desk:${caseId}`]} alt={`Desk camera, ${label} case`} />}
            <figcaption>
              Left the desk <time>{formatClock(desk.time.value)}</time>
            </figcaption>
          </figure>
          <figure>
            {photos[`dock:${dock.vanId}`] && (
              <img src={photos[`dock:${dock.vanId}`]} alt={`Dock camera, ${van}, marking not visible`} />
            )}
            <figcaption>
              Reached the dock <time>{formatClock(dock.time.value)}</time>
            </figcaption>
          </figure>
        </div>
        <p>
          The dock clock is ahead by <b>{active.offset} s</b> in this preview. Subtract that difference to put both
          photos on desk time.
        </p>
        <p className="calculation">
          {formatClock(dock.time.value)} − {active.offset} s − {formatClock(desk.time.value)} ={' '}
          <b>{trip.seconds} s</b>
        </p>
        <h3>Could this trip fit?</h3>
        <p className="note">
          Allowed time is {trip.limits.min} to {trip.limits.max} s. Choose a row to preview it on the diagram.
        </p>
        <ul>
          {trials.map((p) => {
            const t = p.trips.find((item) => item.caseId === caseId)!
            const failures = p.failures.filter((f) => f.caseId === caseId)
            const excluded = p.offset < allowed.min || p.offset > allowed.max
            return (
              <li key={p.offset}>
                <button aria-current={p === active ? 'true' : undefined} onClick={() => onPreview(p.offset)}>
                  <span>{p.offset} s ahead</span>
                  <span className={failures.length ? 'fails' : 'fits'}>
                    {failures.length
                      ? failures.map((f) => explainFailure(scene, f)).join(' · ')
                      : `${t.seconds} s · Fits`}
                  </span>
                  {excluded && <small>Clock setting ruled out by evidence</small>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <footer>
        <button className="main" onClick={onClose}>
          Close
        </button>
      </footer>
    </dialog>
  )
}
