import { useEffect, useRef } from 'react'
import { explainWhatIf, VERDICT_LABEL } from '../engine/explain'
import type { Solution } from '../engine/types'
import { verdict } from '../engine/verdict'
import { Brand, ThemeToggle } from './Brand'
import { Corridor } from './Corridor'
import { TOUR } from './tourStops'

interface Props {
  at: number
  now: Solution
  start: Solution
  photos: Record<string, string>
  onGo: (at: number) => void
  onEnd: () => void
}

export function Tour({ at, now, start, photos, onGo, onEnd }: Props) {
  const stop = TOUR[at]!
  const last = at === TOUR.length - 1
  const next = useRef<HTMLButtonElement>(null)
  const { kind } = verdict(now)
  useEffect(() => {
    next.current?.focus({ preventScroll: true })
  }, [])
  return (
    <main
      className="page tour"
      aria-label="Walkthrough"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onEnd()
        if (e.key === 'ArrowLeft' && at > 0) onGo(at - 1)
        if (e.key === 'ArrowRight' && !last) onGo(at + 1)
      }}
    >
      <header>
        <Brand />
        <span className="eyebrow">
          <span>Walkthrough · </span>
          {at + 1} / {TOUR.length}
        </span>
        <div className="tools">
          <ThemeToggle />
          <button onClick={onEnd}>Close</button>
        </div>
      </header>
      <div className="tour-progress" aria-hidden="true">
        {TOUR.map((item, i) => (
          <span key={item.title} className={i <= at ? 'passed' : ''} />
        ))}
      </div>
      <section aria-live="polite" aria-atomic="true">
        <h1>{stop.title}</h1>
        {stop.whatIf && <p>{explainWhatIf(now.scene, stop.whatIf)}</p>}
        <p>{stop.say(now, start)}</p>
        <div className={kind}>
          <h2 key={kind}>{VERDICT_LABEL[kind]}</h2>
        </div>
      </section>
      <Corridor key={stop.scene} start={start} solution={now} photos={photos} offset={stop.offset} />
      <footer>
        <button disabled={at === 0} onClick={() => onGo(at - 1)}>
          Back
        </button>
        <button ref={next} className="primary" onClick={() => (last ? onEnd() : onGo(at + 1))}>
          {last ? 'Finish' : 'Next'}
        </button>
      </footer>
    </main>
  )
}
