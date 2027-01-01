import { useState } from 'react'
import { caseLabel, explainFailure, vanName } from '../engine/explain'
import { caseInVan } from '../engine/solve'
import { formatClock } from '../engine/time'
import type { Possibility, Scene, Solution } from '../engine/types'
import { Glyph } from './Glyph'
import { useGlide, useWidth } from './hooks'
import './picture.css'

interface Props {
  start: Solution
  solution: Solution
  photos?: Record<string, string>
  offset: number
  onOffset?: (n: number) => void
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function describe(solution: Solution, p: Possibility) {
  const { scene } = solution
  const left = solution.routes.find((r) => r.route.id === p.route.id)!.possibleOffsets
  const trips = p.trips.map((t) => {
    const f = p.failures.find((x) => x.caseId === t.caseId)
    return `${caseLabel(scene, t.caseId)} to ${vanName(scene, t.vanId)}: ${f ? explainFailure(scene, f) : `${t.seconds} s, allowed`}.`
  })
  return (
    trips.join(' ') +
    (left.length
      ? ` Still fits with the dock clock ahead by ${left.join(', ')} s.`
      : ' Ruled out by the evidence so far.')
  )
}

export function Corridor({ start, solution, photos = {}, offset, onOffset }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const glide = useGlide(offset)
  const [selection, select] = useState<{ solution: Solution; id: string }>()
  const { scene } = start
  const allowed = solution.scene.offset.value
  const isAllowed = (o: number) => o >= allowed.min && o <= allowed.max
  const { min, max } = scene.offset.value
  const ticks = max - min > 8 ? [min, max] : Array.from({ length: max - min + 1 }, (_, i) => min + i)
  const here = start.possibilities.filter((p) => p.offset === offset)
  const target = scene.arrivals.find((a) => a.vanId === scene.need.vanId)!
  const claim = solution.scene.claims?.[0]
  const fits = here.filter((p) => p.possible).length
  const pair = here.length === 2
  // Follow the witness's story to the point where it breaks, unless the reader picked a story.
  const picked = selection?.solution === solution && here.find((p) => p.route.id === selection.id)
  const focus =
    scene.sightings?.length || !pair || (!onOffset && allowed.min === allowed.max)
      ? here.find((p) => p.possible)
      : (here.find((p) => !p.possible) ?? (claim && here.find((p) => caseInVan(p, claim.vanId) === claim.caseId)))
  const active = picked || focus || here[0]!
  const summary = isAllowed(offset)
    ? `${fits} of ${here.length} routes fit`
    : 'The clock check rules this value out.'
  return (
    <section className="corridor" aria-label="Possible stories">
      {pair ? (
        <div className="stories" role="group" aria-label="Choose a story">
          {here.map((p, i) => {
            const label = caseLabel(scene, caseInVan(p, target.vanId))
            return (
              <button
                key={p.route.id}
                disabled={!onOffset}
                aria-pressed={active === p}
                onClick={() => select({ solution, id: p.route.id })}
              >
                <span className="eyebrow">Story {i ? 'B' : 'A'}</span>
                <b>
                  <Glyph label={label} /> {capital(label)} went {target.label}
                </b>
                <span className={p.possible ? 'fits' : 'fails'}>{p.possible ? '✓ Fits' : '× Impossible'}</span>
                <span className="sr">{describe(solution, p)}</span>
              </button>
            )
          })}
        </div>
      ) : (
        <label className="route-picker">
          Choose a route
          <select value={active.route.id} onChange={(e) => select({ solution, id: e.target.value })}>
            {here.map((p, i) => (
              <option key={p.route.id} value={p.route.id}>
                Route {i + 1} · {p.possible ? 'Fits' : 'Impossible'}
              </option>
            ))}
          </select>
          <span>
            {fits} of {here.length} fit
          </span>
        </label>
      )}
      <div ref={ref}>
        {pair && photos[`desk:${scene.departures[0]!.caseId}`] && width ? (
          <Picture scene={scene} photos={photos} width={width} glide={glide} active={active} stories={here} />
        ) : (
          <TripList scene={scene} active={active} />
        )}
      </div>
      {onOffset ? (
        <div className="slider">
          <div>
            <label htmlFor="offset">
              If the dock clock is ahead by <output htmlFor="offset">{offset} s</output>
            </label>
            <p>{isAllowed(offset) ? 'Try a time without changing the verdict.' : summary}</p>
          </div>
          <div className="track">
            <input
              id="offset"
              type="range"
              min={min}
              max={max}
              disabled={max === min}
              value={offset}
              aria-valuetext={`${offset} seconds. ${summary}`}
              onChange={(e) => onOffset(Number(e.target.value))}
            />
            <div className="ticks" aria-hidden="true">
              {ticks.map((t) => (
                <span key={t} className={isAllowed(t) ? '' : 'out'}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <p className="tour-clock">Dock clock shown {offset} s ahead</p>
      )}
      <p className="sr" aria-live="polite">
        {describe(solution, active)}
      </p>
    </section>
  )
}

type PictureProps = {
  scene: Scene
  photos: Record<string, string>
  width: number
  glide: number
  active: Possibility
  stories: Possibility[]
}

function Picture({ scene, photos, width, glide, active, stories }: PictureProps) {
  const compact = width < 610
  const { min, max } = scene.offset.value
  const [first, second] = scene.departures
  const [early, late] = scene.arrivals
  const span = late!.time.value - min - first!.time.value
  const inset = Math.min(115, width * 0.15)
  const scale = (width - 2 * inset) / Math.max(1, span)
  const timeX = (t: number) => inset + scale * (t - first!.time.value)
  // Keep simultaneous and out-of-order readings legible even when no trip can fit.
  const scaled =
    !compact &&
    (second!.time.value - first!.time.value) * scale >= 138 &&
    (late!.time.value - early!.time.value) * scale >= 138 &&
    timeX(second!.time.value) <= width - inset &&
    timeX(early!.time.value - max) >= inset
  const deskX = (id: string) =>
    scaled
      ? timeX(scene.departures.find((d) => d.caseId === id)!.time.value)
      : (id === first!.caseId ? 0.23 : compact ? 0.69 : 0.57) * width
  const shift = Math.min(1, Math.max(0, (glide - min) / Math.max(1, max - min)))
  const dockX = (id: string) =>
    scaled
      ? timeX(scene.arrivals.find((a) => a.vanId === id)!.time.value - glide)
      : width *
        ((id === early!.vanId ? (compact ? 0.29 : 0.49) : compact ? 0.75 : 0.83) - shift * (compact ? 0.06 : 0.14))
  const height = compact ? 122 : 118
  const other = stories.find((s) => s !== active)!
  const { min: fastest, max: slowest } = scene.trip.value
  const line = (p: Possibility) =>
    p.trips.map((t) => {
      const x = deskX(t.caseId)
      const end = dockX(t.vanId)
      const bad = p.failures.some((f) => f.caseId === t.caseId)
      return (
        <g key={t.caseId} className={bad ? 'broken' : ''}>
          <line x1={x} y1={0} x2={end} y2={height} pathLength={100} />
          {bad && (
            <path
              className="cross"
              transform={`translate(${x + (end - x) * 0.34} ${height * 0.34})`}
              d="M-6 -6L6 6M-6 6L6 -6"
            />
          )}
          {active === p && (
            <>
              <circle cx={x} cy={5} r={4} />
              <path d={`M${end - 6} ${height - 9}h12l-6 9z`} />
            </>
          )}
        </g>
      )
    })
  return (
    <div className={compact ? 'picture compact' : 'picture'}>
      <div className="lane desk">
        <h3 className="eyebrow">Desk</h3>
        {scene.departures.map((d) => (
          <figure key={d.caseId} style={{ left: deskX(d.caseId) }}>
            <figcaption>
              <Glyph label={d.label} /> {capital(d.label)}
              {d.contents && <span> · {d.contents}</span>}
            </figcaption>
            <span className="frame">
              <img src={photos[`desk:${d.caseId}`]} alt={`Desk camera, ${d.label} case`} />
              <time>{formatClock(d.time.value)}</time>
            </span>
          </figure>
        ))}
      </div>
      <div className="paths" style={{ height }}>
        <svg width={width} height={height} aria-hidden="true">
          <g className="alternate">{line(other)}</g>
          <g>{line(active)}</g>
        </svg>
        {!compact && (
          <p className="window">
            Allowed trip{' '}
            <b>
              {fastest}–{slowest} s
            </b>
          </p>
        )}
        {active.trips.map((t) => {
          const failure = active.failures.find((f) => f.caseId === t.caseId)
          const x = deskX(t.caseId)
          const end = dockX(t.vanId)
          const k = failure ? (active.failures.length > 1 && t.caseId === first!.caseId ? 0.18 : 0.79) : 0.25
          const margin = failure ? Math.min(width / 2, 98) : 26
          const left = Math.max(margin, Math.min(width - margin, x + (end - x) * k))
          return (
            <span
              key={t.caseId}
              className={failure ? 'duration fails' : 'duration'}
              style={{ left, top: height * k }}
            >
              {failure && failure.kind !== 'contradicts_sighting'
                ? explainFailure(scene, failure)
                : `${t.seconds} s`}
            </span>
          )
        })}
      </div>
      <div className="lane dock">
        <h3 className="eyebrow">Dock</h3>
        {scene.arrivals.map((a) => (
          <figure key={a.vanId} style={{ left: dockX(a.vanId) }}>
            <span className="frame">
              <img src={photos[`dock:${a.vanId}`]} alt={`Dock camera, plain case at the ${a.label} van`} />
              <time>{formatClock(a.time.value)}</time>
            </span>
            <figcaption>
              {capital(a.label)} van <span>marking not visible</span>
            </figcaption>
          </figure>
        ))}
      </div>
      {compact && (
        <p className="window">
          Allowed trip{' '}
          <b>
            {fastest}–{slowest} s
          </b>
        </p>
      )}
      {other.failures.length > 0 && !active.failures.length && (
        <p className="other-failure">
          {capital(caseLabel(scene, other.failures[0]!.caseId))} · {explainFailure(scene, other.failures[0]!)}
        </p>
      )}
    </div>
  )
}

/** A separate row per case keeps all labels readable even for simultaneous arrivals. */
function TripList({ scene, active }: { scene: Scene; active: Possibility }) {
  return (
    <ul className="trip-list">
      {active.trips.map((t) => {
        const d = scene.departures.find((x) => x.caseId === t.caseId)!
        const a = scene.arrivals.find((x) => x.vanId === t.vanId)!
        return (
          <li key={t.caseId}>
            <span>
              {d.label}
              <time>{formatClock(d.time.value)}</time>
            </span>
            <div className={active.failures.some((f) => f.caseId === t.caseId) ? 'connector fails' : 'connector'}>
              <svg aria-hidden="true" width="100%" height="20">
                <line x1="0" y1="10" x2="100%" y2="10" pathLength="100" />
              </svg>
              <b>{t.seconds} s</b>
            </div>
            <span>
              {a.label} van<time>{formatClock(a.time.value)}</time>
            </span>
            {active.failures
              .filter((f) => f.caseId === t.caseId)
              .map((f) => (
                <strong key={f.kind} className="fails">
                  {explainFailure(scene, f)}
                </strong>
              ))}
          </li>
        )
      })}
    </ul>
  )
}
