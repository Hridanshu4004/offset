import { useState, type CSSProperties } from 'react'
import { caseLabel, explainFailure, vanName } from '../engine/explain'
import { caseInVan } from '../engine/solve'
import { formatClock } from '../engine/time'
import type { Possibility, Scene, Solution } from '../engine/types'
import { Glyph } from './Glyph'
import { useGlide, useWidth } from './hooks'
import { TripDetail } from './TripDetail'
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
  const [inspecting, inspect] = useState<string | null>(null)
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
  const lead = allowed.min === allowed.max ? `${allowed.min} s` : `${allowed.min}–${allowed.max} s`
  const hint =
    solution.scene.offset.basis === 'assumed'
      ? `What-if clock setting · ${lead}`
      : `Preview only · Evidence allows ${lead}`
  const openTrip = onOffset ? inspect : undefined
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
          <Picture
            scene={scene}
            photos={photos}
            width={width}
            glide={glide}
            onInspect={openTrip}
            active={active}
            stories={here}
          />
        ) : (
          <TripList onInspect={inspect} scene={scene} active={active} />
        )}
      </div>
      {onOffset ? (
        <div className="slider">
          <div>
            <label htmlFor="offset">
              If the dock clock is ahead by <output htmlFor="offset">{offset} s</output>
            </label>
            <p>{isAllowed(offset) ? hint : summary}</p>
          </div>
          <div className="track">
            <input
              id="offset"
              style={{ '--progress': `${(100 * (offset - min)) / Math.max(1, max - min)}%` } as CSSProperties}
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
                <span key={t} className={isAllowed(t) ? '' : 'out'} data-selected={t === offset}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <p className="tour-clock">Dock clock shown {offset} s ahead</p>
      )}
      {inspecting !== null && onOffset && (
        <TripDetail
          start={start}
          solution={solution}
          active={active}
          caseId={inspecting}
          photos={photos}
          onClose={() => inspect(null)}
          onPreview={(n) => {
            select({ solution, id: active.route.id })
            onOffset(n)
            inspect(null)
          }}
        />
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
  onInspect: ((caseId: string) => void) | undefined
}

function CameraLabel({ place }: { place: string }) {
  return (
    <h3 className="eyebrow">
      <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true">
        <rect x="1.5" y="4.5" width="23" height="14" rx="3" />
        <path d="M8 4l2-3h6l2 3M4 8h3" />
        <circle cx="13" cy="11.5" r="4.2" />
      </svg>
      {place} camera
    </h3>
  )
}

function Picture({ scene, photos, width, glide, active, stories, onInspect }: PictureProps) {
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
  const tripIndex = (id: string) => active.trips.findIndex((t) => t.caseId === id)
  const frame = (key: string, caseId: string, alt: string, clock: number) => {
    const content = (
      <>
        <img src={photos[key]} alt={alt} />
        <time>{formatClock(clock)}</time>
      </>
    )
    return onInspect ? (
      <button
        data-trip={tripIndex(caseId)}
        className="frame"
        aria-label={`${alt} at ${formatClock(clock)}. Inspect trip`}
        aria-haspopup="dialog"
        onClick={() => onInspect(caseId)}
      >
        {content}
        <svg aria-hidden="true" viewBox="0 0 20 20">
          <circle cx="8" cy="8" r="5" />
          <path d="M12 12l5 5M5 8h6M8 5v6" />
        </svg>
      </button>
    ) : (
      <span className="frame">{content}</span>
    )
  }
  // Vertical tangents leave each camera cleanly. Position the time tags on the same curve.
  const fraction = (t: number) => t * t * (3 - 2 * t)
  const line = (p: Possibility) =>
    p.trips.map((t) => {
      const x = deskX(t.caseId)
      const end = dockX(t.vanId)
      const bad = p.failures.some((f) => f.caseId === t.caseId)
      return (
        <g
          key={t.caseId}
          data-trip={active === p ? tripIndex(t.caseId) : undefined}
          className={bad ? 'broken' : ''}
        >
          <path
            className="trip-line"
            d={`M${x} 0 C${x} ${height / 3} ${end} ${(height * 2) / 3} ${end} ${height}`}
            pathLength={100}
          />
          {bad && (
            <path
              className="cross"
              transform={`translate(${x + (end - x) * fraction(0.34)} ${height * 0.34})`}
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
        <CameraLabel place="Desk" />
        {scene.departures.map((d) => (
          <figure key={d.caseId} style={{ left: deskX(d.caseId) }}>
            <figcaption>
              <Glyph label={d.label} /> {capital(d.label)}
              {d.contents && <span> · {d.contents}</span>}
            </figcaption>
            {frame(`desk:${d.caseId}`, d.caseId, `Desk camera, ${d.label} case`, d.time.value)}
          </figure>
        ))}
      </div>
      <div className="paths" style={{ height }}>
        <svg width={width} height={height} aria-hidden="true">
          <g className="alternate">{line(other)}</g>
          <g key={active.route.id} className="current">
            {line(active)}
          </g>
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
          const margin = failure ? Math.min(width / 2, 98) : 34
          const left = Math.max(margin, Math.min(width - margin, x + (end - x) * fraction(k)))
          const text =
            failure && failure.kind !== 'contradicts_sighting' ? explainFailure(scene, failure) : `${t.seconds} s`
          const badge = (
            <span className={failure ? 'duration fails' : 'duration'}>
              {!failure && <Glyph label={caseLabel(scene, t.caseId)} size={14} />}
              {text}
            </span>
          )
          const style = { left, top: height * k }
          return onInspect ? (
            <button
              data-trip={tripIndex(t.caseId)}
              className="trip-time"
              style={style}
              key={t.caseId}
              aria-haspopup="dialog"
              aria-label={`Inspect ${caseLabel(scene, t.caseId)} to ${vanName(scene, t.vanId)}, ${text}`}
              onClick={() => onInspect(t.caseId)}
            >
              {badge}
            </button>
          ) : (
            <span key={t.caseId} className="trip-time" style={style}>
              {badge}
            </span>
          )
        })}
      </div>
      <div className="lane dock">
        <CameraLabel place="Dock" />
        {scene.arrivals.map((a) => (
          <figure key={a.vanId} style={{ left: dockX(a.vanId) }}>
            {frame(
              `dock:${a.vanId}`,
              caseInVan(active, a.vanId),
              `Dock camera, ${a.label} van, marking not visible`,
              a.time.value,
            )}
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
function TripList({
  scene,
  active,
  onInspect,
}: {
  scene: Scene
  active: Possibility
  onInspect: (id: string) => void
}) {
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
              <button
                aria-haspopup="dialog"
                aria-label={`Inspect ${d.label} to ${a.label} van, ${t.seconds} s`}
                onClick={() => onInspect(t.caseId)}
              >
                <b>{t.seconds} s</b>
              </button>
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
