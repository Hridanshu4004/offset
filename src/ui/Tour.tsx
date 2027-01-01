import type { Solution } from '../engine/types'
import { TOUR } from './tourStops'

interface Props {
  at: number
  now: Solution
  start: Solution
  onGo: (at: number) => void
  onEnd: () => void
}

export function Tour({ at, now, start, onGo, onEnd }: Props) {
  const stop = TOUR[at]!
  const last = at === TOUR.length - 1
  return (
    <aside className="tour" aria-label="Walkthrough">
      <b className="count">
        {at + 1} / {TOUR.length}
      </b>
      <div aria-live="polite">
        <h2>{stop.title}</h2>
        <p>{stop.say(now, start)}</p>
      </div>
      <button type="button" disabled={at === 0} onClick={() => onGo(at - 1)}>
        Back
      </button>
      <button type="button" className="main" onClick={() => (last ? onEnd() : onGo(at + 1))}>
        {last ? 'Finish' : 'Next'}
      </button>
      {!last && (
        <button type="button" className="link" onClick={onEnd}>
          Close
        </button>
      )}
    </aside>
  )
}
