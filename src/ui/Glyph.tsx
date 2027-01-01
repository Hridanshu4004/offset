/** The marking itself, as an SVG group centred on (x, y). Unknown markings show their first letter. */
export function GlyphMark({ label, x, y, r }: { label: string; x: number; y: number; r: number }) {
  const star = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5 - Math.PI / 2
    const k = i % 2 ? 0.44 : 1.08
    return `${Math.cos(a) * r * k},${Math.sin(a) * r * k}`
  }).join(' ')
  const w = r * 0.5
  return (
    <g className="glyph" transform={`translate(${x} ${y})`}>
      {label === 'circle' ? (
        <circle r={r * 0.9} />
      ) : label === 'stripes' ? (
        [-1, 0, 1].map((i) => <rect key={i} x={i * r * 0.75 - w / 2} y={-r * 0.9} width={w} height={r * 1.8} />)
      ) : label === 'triangle' ? (
        <polygon points={`0,${-r} ${r},${r * 0.8} ${-r},${r * 0.8}`} />
      ) : label === 'star' ? (
        <polygon points={star} />
      ) : (
        <text textAnchor="middle" dy="0.35em" fontSize={r * 2}>
          {label.charAt(0).toUpperCase()}
        </text>
      )}
    </g>
  )
}

export function Glyph({ label, size = 16 }: { label: string; size?: number }) {
  return (
    <svg className="glyph-icon" width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true">
      <GlyphMark label={label} x={0} y={0} r={8} />
    </svg>
  )
}
