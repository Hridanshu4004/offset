import { caseLabel, explainFailure, vanName } from '../engine/explain'
import { formatClock } from '../engine/time'
import type { Possibility, Scene, Solution } from '../engine/types'
import { Glyph, GlyphMark } from './Glyph'
import { useGlide, useWidth } from './hooks'

const DESK = 36
const DOCK = 112
const ROW = 15
/** Room at each end so the first and last clock labels are never cut off. */
const INSET = 30

/** Five cases make 120 routes, far too many to draw. */
const MAX_DRAWN = 4

/** Does every case reach the dock in the order it left the desk? */
function keepsOrder(scene: Scene, p: Possibility): boolean {
  const reached = [...scene.departures]
    .sort((a, b) => a.time.value - b.time.value)
    .map((d) => {
      const { vanId } = p.route.pairs.find((x) => x.caseId === d.caseId)!
      return scene.arrivals.find((a) => a.vanId === vanId)!.time.value
    })
  return reached.every((t, i) => i === 0 || reached[i - 1]! <= t)
}

interface Scale {
  x: (deskSeconds: number) => number
  perSecond: number
  width: number
}

function makeScale(scene: Scene, width: number): Scale {
  const left = Math.min(...scene.departures.map((d) => d.time.value))
  const latestWindow = scene.departures.map(
    (d) => d.time.value + (scene.tripByCase?.[d.caseId] ?? scene.trip).value.max,
  )
  const latestArrival = scene.arrivals.map((a) => a.time.value - scene.offset.value.min)
  const right = Math.max(...latestWindow, ...latestArrival)
  const perSecond = (width - 2 * INSET) / (right - left)
  return { x: (t) => INSET + (t - left) * perSecond, perSecond, width }
}

function RouteChart({ scene, p, offset, scale }: { scene: Scene; p: Possibility; offset: number; scale: Scale }) {
  const { x, perSecond, width } = scale
  const rows = scene.departures.length
  const rowY = (i: number) => DOCK + 12 + i * ROW
  const textY = rowY(rows) + 12
  const gaps = (ts: number[]) => {
    const s = [...ts].sort((a, b) => a - b)
    return Math.min(...s.slice(1).map((t, i) => t - s[i]!))
  }
  const short = (ts: number[]) => gaps(ts) * perSecond < 66
  const clock = (t: number, useShort: boolean) => (useShort ? formatClock(t).slice(-3) : formatClock(t))
  const deskShort = short(scene.departures.map((d) => d.time.value))
  const dockShort = short(scene.arrivals.map((a) => a.time.value))

  return (
    <svg width={width} height={textY + 20} aria-hidden="true" className="chart">
      <line className="lane" x1={0} x2={width} y1={DESK} y2={DESK} />
      <line className="lane dock" x1={0} x2={width} y1={DOCK} y2={DOCK} />
      <text className="lane-name" x={width} y={DESK - 8} textAnchor="end">
        Desk clock
      </text>
      <text className="lane-name" x={0} y={DOCK - 8}>
        Dock clock
      </text>

      {p.trips.map((t, i) => {
        const left = scene.departures.find((d) => d.caseId === t.caseId)!.time.value
        const arrival = scene.arrivals.find((a) => a.vanId === t.vanId)!.time.value - offset
        const failure = p.failures.find((f) => f.caseId === t.caseId)
        const [x1, x2] = [x(left), x(arrival)]
        const point = (k: number) => ({ x: x1 + (x2 - x1) * k, y: DESK + (DOCK - DESK) * k })
        const seg = (a: number, b: number) => {
          const [s, e] = [point(a), point(b)]
          return <line className="trip" x1={s.x} y1={s.y} x2={e.x} y2={e.y} />
        }
        const gap = point(0.5)
        // With more cases or a narrow screen, alternate the heights so labels do not overlap.
        const ok = point((rows > 2 || width < 500) && i % 2 ? 0.56 : 0.3)
        // The reason sits in the case's own row, outside its window, clear of every line.
        const tooSlow = failure?.kind === 'too_slow'
        const glyphX = failure && !tooSlow ? x(left + t.limits.max) + 12 : x(left + t.limits.min) - 12
        return (
          <g key={t.caseId} className={failure ? 'bad' : 'good'}>
            <rect
              className="window"
              x={x(left + t.limits.min)}
              width={(t.limits.max - t.limits.min) * perSecond}
              y={rowY(i)}
              height={ROW - 4}
            />
            <line className="drop" x1={x2} x2={x2} y1={DOCK} y2={rowY(i) + ROW / 2 - 2} />
            {failure ? (
              <>
                {seg(0, 0.38)}
                {seg(0.62, 1)}
                <path className="cross" d={`M${gap.x - 5} ${gap.y - 5}l10 10m0 -10l-10 10`} />
                <text
                  className="trip-label"
                  x={x2 + (tooSlow ? 9 : -9)}
                  y={rowY(i) + 9.5}
                  textAnchor={tooSlow ? 'start' : 'end'}
                >
                  {failure.kind === 'contradicts_sighting'
                    ? `${caseLabel(scene, failure.seenCaseId)} seen here`
                    : explainFailure(scene, failure)}
                </text>
              </>
            ) : (
              <>
                {seg(0, 1)}
                <rect className="pill" x={ok.x - 19} y={ok.y - 9} width={38} height={18} />
                <text className="trip-label" x={ok.x} y={ok.y + 4.5} textAnchor="middle">
                  {t.seconds} s
                </text>
              </>
            )}
            <GlyphMark label={caseLabel(scene, t.caseId)} x={glyphX} y={rowY(i) + 5.5} r={5} />
            {failure ? (
              <path className="cross" d={`M${x2 - 4} ${rowY(i) + 1.5}l8 8m0 -8l-8 8`} />
            ) : (
              <circle className="hit" cx={x2} cy={rowY(i) + 5.5} r={4} />
            )}
          </g>
        )
      })}

      {scene.departures.map((d) => (
        <g key={d.caseId}>
          <circle className="node" cx={x(d.time.value)} cy={DESK} r={12} />
          <GlyphMark label={d.label} x={x(d.time.value)} y={DESK} r={6} />
          <text className="time" x={x(d.time.value)} y={DESK - 19} textAnchor="middle">
            {clock(d.time.value, deskShort)}
          </text>
        </g>
      ))}
      {scene.arrivals.map((a) => (
        <g key={a.vanId} transform={`translate(${x(a.time.value - offset)} 0)`}>
          <rect className="node dock" x={-6} y={DOCK - 6} width={12} height={12} />
          <text className="time" y={textY} textAnchor="middle">
            {clock(a.time.value, dockShort)}
          </text>
          <text className="van" y={textY + 15} textAnchor="middle">
            {a.label}
          </text>
        </g>
      ))}
    </svg>
  )
}

interface Props {
  start: Solution
  solution: Solution
  offset: number
  onOffset: (n: number) => void
}

export function Corridor({ start, solution, offset, onOffset }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const glide = useGlide(offset)
  const { scene } = start
  const allowed = solution.scene.offset.value
  const isAllowed = (o: number) => o >= allowed.min && o <= allowed.max
  const { min, max } = scene.offset.value
  const all = Array.from({ length: max - min + 1 }, (_, i) => min + i)
  const ticks = all.length > 9 ? [min, max] : all

  const here = start.possibilities.filter((p) => p.offset === offset)
  const crowded = here.length > MAX_DRAWN
  const shown = here
    .map((p) => ({ p, kept: Number(keepsOrder(scene, p)) }))
    .sort((a, b) => (crowded ? Number(b.p.possible) - Number(a.p.possible) : 0) || b.kept - a.kept)
    .slice(0, MAX_DRAWN)
    .map((x) => x.p)
  const fits = here.filter((p) => p.possible).length
  const summary =
    (fits === here.length ? 'every route fits' : `${fits} of ${here.length} routes fit`) +
    (isAllowed(offset) ? '' : '. The clock check rules this offset out')
  const scale = width > 0 ? makeScale(scene, width) : null

  return (
    <section className="corridor" aria-labelledby="corridor-h">
      <div className="slider">
        <label htmlFor="offset" id="corridor-h">
          If the dock clock is ahead by <output htmlFor="offset">{offset} s</output>
        </label>
        <div className="track">
          <input
            id="offset"
            type="range"
            min={min}
            max={max}
            step={1}
            value={offset}
            aria-valuetext={`${offset} seconds: ${summary}`}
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
        <p>{summary.charAt(0).toUpperCase() + summary.slice(1)}.</p>
      </div>

      <div ref={ref}>
        {shown.map((p) => {
          const left = solution.routes.find((r) => r.route.id === p.route.id)!.possibleOffsets
          return (
            <article key={p.route.id} className={p.possible ? 'route' : 'route impossible'}>
              <h3>
                {p.route.pairs.map((x) => (
                  <span key={x.caseId}>
                    <Glyph label={caseLabel(scene, x.caseId)} /> {caseLabel(scene, x.caseId)} to{' '}
                    {vanName(scene, x.vanId)}
                  </span>
                ))}
                <small>{keepsOrder(scene, p) ? 'order kept' : here.length === 2 ? 'one overtakes' : 'order changed'}</small>
                <strong>{p.possible ? 'Fits' : 'Impossible'}</strong>
              </h3>
              {scale && <RouteChart scene={scene} p={p} offset={glide} scale={scale} />}
              <p className="sr">
                {p.trips
                  .map((t) => {
                    const f = p.failures.find((x) => x.caseId === t.caseId)
                    return `${caseLabel(scene, t.caseId)} trip: ${f ? explainFailure(scene, f) : `${t.seconds} s, allowed`}.`
                  })
                  .join(' ')}
                {left.length ? ` Still fits at offset ${left.join(', ')}.` : ' Ruled out by the evidence so far.'}
              </p>
            </article>
          )
        })}
      </div>
      {crowded && (
        <p className="key">
          {shown.length} of {here.length} routes are drawn, those that fit first.
          {fits > shown.length && ` ${fits - shown.length} more that fit are not drawn.`} The verdict uses them all.
        </p>
      )}
      <p className="key">
        <span className="key-window" aria-hidden="true" /> When each case could reach the dock:{' '}
        {scene.trip.value.min} to {scene.trip.value.max} s after it left the desk.
      </p>
    </section>
  )
}
