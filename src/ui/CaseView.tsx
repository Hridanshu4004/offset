import { useState, type ReactNode } from 'react'
import type { WhatIf } from '../engine/nextCheck'
import type { Solution } from '../engine/types'
import { Corridor } from './Corridor'
import { Findings } from './Findings'
import { VerdictBar } from './VerdictBar'
import { Working } from './Working'

const panels = { why: 'Why?', checks: 'What should we check?', certainty: 'How sure are we?' }

interface Props {
  start: Solution
  solution: Solution
  offset: number
  onOffset: (n: number) => void
  whatIf: WhatIf | null
  onUndo: () => void
  onTry: (whatIf: WhatIf) => void
  photos?: Record<string, string>
  origin?: string
  onReview?: () => void
  children?: ReactNode
}

export function CaseView({
  start,
  solution,
  offset,
  onOffset,
  whatIf,
  onUndo,
  onTry,
  photos = {},
  origin,
  onReview,
  children,
}: Props) {
  const [panel, open] = useState<keyof typeof panels | null>(null)
  const close = () => open(null)
  const tryOut = (value: WhatIf) => {
    close()
    onTry(value)
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.verdict .primary')?.focus())
  }
  return (
    <div className="case-view">
      <div className="stage">
        <div className="decision">
          <VerdictBar solution={solution} whatIf={whatIf} onUndo={onUndo} onCheck={() => open('checks')} />
          {children}
        </div>
        <Corridor start={start} solution={solution} photos={photos} offset={offset} onOffset={onOffset} />
      </div>
      <nav className="more" aria-label="Case details">
        {(Object.keys(panels) as (keyof typeof panels)[]).map((key) => (
          <button key={key} aria-label={panels[key]} aria-haspopup="dialog" onClick={() => open(key)}>
            {panels[key]}
          </button>
        ))}
        {onReview && (
          <button aria-label="What the AI read" aria-haspopup="dialog" onClick={onReview}>
            What the AI read
          </button>
        )}
      </nav>
      {origin && <p className="origin">{origin}</p>}
      {panel === 'why' && <Working start={start} solution={solution} photos={photos} onClose={close} />}
      {panel && panel !== 'why' && (
        <Findings
          solution={solution}
          title={panels[panel]}
          checks={panel === 'checks'}
          onClose={close}
          onTry={whatIf ? null : tryOut}
        />
      )}
    </div>
  )
}
